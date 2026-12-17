// Reveal grid contract (reveal-grid spec: Tile Grid Geometry, Erase/Light
// modes, Object Latch, Completion Criteria, Finger Radius, Incremental/
// Whole-Stroke Fold; design.md §1). Node environment, no DOM — every
// scenario here is a synthetic fixture; nothing authors a `reveal` field
// yet (that lands in Phase 4).
import { describe, expect, it } from 'vitest'
import type { Point } from '../letters/types'
import { coverageScore } from './coverage'
import {
  completionGrowthFraction,
  EMPTY_REVEAL,
  growthFraction,
  isLightAnimating,
  LIGHT_COMPLETE_GROWTH_MS,
  LIGHT_FOUND_GROWTH_MS,
  NIGHT_HINT_DELAY_MS,
  NIGHT_HINT_MAX_FACTOR,
  NIGHT_HINT_MIN_FACTOR,
  REVEAL_EPSILON,
  clearedTiles,
  debugClearedTiles,
  lightOpacity,
  lightSources,
  nearestUnfoundObject,
  nightHintDistanceFactor,
  nightHintFor,
  nightHintIndex,
  revealScore,
  revealTick,
  revealTiles,
  shouldFinishLightMidStroke,
  TORCH_FADE_MS,
  type RevealGrid,
  type RevealState,
} from './revealGrid'
import type { RevealConfig } from './types'

/** Sample a parametric curve into a stroke of `n + 1` points. */
function sample(fn: (t: number) => Point, n: number): Point[] {
  const out: Point[] = []
  for (let i = 0; i <= n; i++) out.push(fn(i / n))
  return out
}

const ERASE: Extract<RevealConfig, { mode: 'erase' }> = { mode: 'erase', cols: 10, rows: 6, radius: 110 }

describe('clearedTiles — index convention', () => {
  it('matches coverageScore\'s own cell index for the same row/col (row * cols + col)', () => {
    const grid: RevealGrid = { cols: 12, rows: 8, width: 1000, radius: 0 }
    // A point squarely inside column 5, row 3 of a 12x8 grid over 1000x600.
    const point: Point = { x: 5.5 * (1000 / 12), y: 3.5 * (600 / 8) }
    const visited = clearedTiles([[point]], grid)
    expect(visited.size).toBe(1)
    expect([...visited][0]).toBe(3 * 12 + 5)
  })

  it('grid dimensions come from the level, not a shared constant — differing cols/rows differ in tile count', () => {
    const point: Point = { x: 500, y: 300 }
    const small = clearedTiles([[point]], { cols: 4, rows: 4, width: 1000, radius: 0 })
    const large = clearedTiles([[point]], { cols: 20, rows: 12, width: 1000, radius: 0 })
    expect(small.size).toBe(1)
    expect(large.size).toBe(1)
    expect([...small][0]).not.toBe([...large][0])
  })

  it('the containing tile always clears (radius 0 degrades to point-in-cell)', () => {
    const grid: RevealGrid = { cols: 10, rows: 6, width: 1000, radius: 0 }
    const centre: Point = { x: 50, y: 50 } // tile (0,0) centre, tile is 100x100
    const visited = clearedTiles([[centre]], grid)
    expect(visited.has(0)).toBe(true)
    expect(visited.size).toBe(1)
  })

  it('a sample outside its own cell still clears a neighbour within radius, and NOT one radius + ε away', () => {
    // 10x6 grid over 1000x600: tile 100x100. Tile A = (0,0), centre (50,50).
    const gridRadius50: RevealGrid = { cols: 10, rows: 6, width: 1000, radius: 50 }
    // Exactly `radius` away from A's centre (50, 100) -> boundary inclusive.
    const atRadius: Point = { x: 50, y: 100 }
    const clearsA = clearedTiles([[atRadius]], gridRadius50)
    expect(clearsA.has(0)).toBe(true) // tile A cleared even though the point sits in tile (0,1)

    // One unit further -> radius + ε from A's centre, must NOT clear A.
    const beyondRadius: Point = { x: 50, y: 101 }
    const missesA = clearedTiles([[beyondRadius]], gridRadius50)
    expect(missesA.has(0)).toBe(false)
    // The point's own containing tile still clears either way.
    expect(missesA.has(10)).toBe(true) // tile (0,1), index row(1)*cols(10)+col(0)
  })

  it('radius: 0 reproduces coverageScore\'s visited set exactly, fixture-driven', () => {
    const strokes: Point[][] = [
      sample((t) => ({ x: 500 + 430 * Math.sin(6 * Math.PI * t), y: 300 + 260 * Math.sin(4 * Math.PI * t + 0.7) }), 400),
      [{ x: 20, y: 20 }, { x: 60, y: 60 }],
    ]
    const grid: RevealGrid = { cols: 12, rows: 8, width: 1000, radius: 0 }
    const visited = clearedTiles(strokes, grid)
    const score = Math.round((100 * visited.size) / (12 * 8))
    expect(score).toBe(coverageScore(strokes, 1000))
  })
})

describe('revealTick — incremental fold', () => {
  it('incremental ≡ whole-stroke for window sizes 1..200 over a 200-point stroke', () => {
    const stroke = sample(
      (t) => ({ x: 500 + 400 * Math.sin(5 * 2 * Math.PI * t), y: 300 + 250 * Math.cos(3 * 2 * Math.PI * t) }),
      200,
    )
    const wholeGrid: RevealGrid = { cols: ERASE.cols, rows: ERASE.rows, width: 1000, radius: ERASE.radius }
    const whole = clearedTiles([stroke], wholeGrid)

    for (let windowSize = 1; windowSize <= 200; windowSize++) {
      let state = EMPTY_REVEAL
      for (let i = windowSize; i <= stroke.length; i += windowSize) {
        state = revealTick(state, stroke.slice(0, i), true, ERASE, 1000, 0)
      }
      // Fold the tail, if the stroke length is not a multiple of windowSize.
      state = revealTick(state, stroke, true, ERASE, 1000, 0)
      expect(state.cleared.size, `window ${windowSize}`).toBe(whole.size)
      for (const idx of whole) expect(state.cleared.has(idx), `window ${windowSize} tile ${idx}`).toBe(true)
    }
  })

  it('no segment crosses a pen lift', () => {
    const before = revealTick(EMPTY_REVEAL, [{ x: 10, y: 10 }, { x: 990, y: 590 }], true, ERASE, 1000, 0)
    const lifted = revealTick(before, [], false, ERASE, 1000, 0)
    // A fresh stroke starting far away must not join across the lift.
    const after = revealTick(lifted, [{ x: 500, y: 300 }], true, ERASE, 1000, 0)
    const wholeAsOneStroke = clearedTiles(
      [[{ x: 10, y: 10 }, { x: 990, y: 590 }], [{ x: 500, y: 300 }]],
      { cols: ERASE.cols, rows: ERASE.rows, width: 1000, radius: ERASE.radius },
    )
    expect(after.cleared.size).toBe(wholeAsOneStroke.size)
    expect(lifted.point).toBeNull()
    expect(lifted.seen).toBe(0)
  })

  it('returns the SAME reference when nothing flips', () => {
    const config: Extract<RevealConfig, { mode: 'erase' }> = { mode: 'erase', cols: 10, rows: 6, radius: 5 }
    const state = revealTick(EMPTY_REVEAL, [{ x: 50, y: 50 }], true, config, 1000, 0)
    // A second sample landing in the SAME already-cleared tile changes nothing.
    const again = revealTick(state, [{ x: 50, y: 50 }, { x: 52, y: 52 }], true, config, 1000, 0)
    expect(again).toBe(state)
  })

  it('!drawing is idempotent once already reset', () => {
    const reset = revealTick(EMPTY_REVEAL, [], false, ERASE, 1000, 0)
    expect(reset).toBe(EMPTY_REVEAL)
  })

  describe('light mode', () => {
    const light: Extract<RevealConfig, { mode: 'light' }> = {
      mode: 'light',
      cols: 10,
      rows: 6,
      radius: 100,
      objects: [
        { art: { href: '/art/x.png', w: 1, h: 1 }, size: 50, x: 200, y: 200 },
        { art: { href: '/art/y.png', w: 1, h: 1 }, size: 50, x: 800, y: 400 },
      ],
    }

    it('REVEAL_EPSILON suppresses an idle re-render with no latch change', () => {
      const state = revealTick(EMPTY_REVEAL, [{ x: 500, y: 300 }], true, light, 1000, 0)
      const idle = revealTick(
        state,
        [{ x: 500, y: 300 }, { x: 500 + REVEAL_EPSILON / 2, y: 300 }],
        true,
        light,
        1000,
        0,
      )
      expect(idle).toBe(state)
    })

    it('a move beyond REVEAL_EPSILON updates the point', () => {
      const state = revealTick(EMPTY_REVEAL, [{ x: 500, y: 300 }], true, light, 1000, 0)
      const moved = revealTick(
        state,
        [{ x: 500, y: 300 }, { x: 500 + REVEAL_EPSILON * 5, y: 300 }],
        true,
        light,
        1000,
        0,
      )
      expect(moved).not.toBe(state)
      expect(moved.point).toEqual({ x: 500 + REVEAL_EPSILON * 5, y: 300 })
    })

    it('an object stays lit after the light moves away — latch ≡ whole-stroke revealScore', () => {
      let state = revealTick(EMPTY_REVEAL, [{ x: 200, y: 200 }], true, light, 1000, 0)
      expect(state.lit.has(0)).toBe(true)
      state = revealTick(state, [{ x: 200, y: 200 }, { x: 900, y: 590 }], true, light, 1000, 0)
      expect(state.lit.has(0)).toBe(true) // still found
      expect(state.lit.has(1)).toBe(false) // never approached

      const finalStrokes = [[{ x: 200, y: 200 }, { x: 900, y: 590 }]]
      expect(revealScore(finalStrokes, { reveal: light }, 1000)).toBe(50)
    })

    it('the light branch requires every object for completion (100 only when all are latched)', () => {
      const strokes = [[{ x: 200, y: 200 }, { x: 800, y: 400 }]]
      expect(revealScore(strokes, { reveal: light }, 1000)).toBe(100)
    })

    // T9 (`odd/tasks/prewriting-stage-completion.md`): `revealTiles`'s
    // `light` branch no longer tiles the grid — see the `revealTiles`
    // describe block below for the source-square contract this superseded.
    it('no active point and nothing found yields an empty tile list — no holes before anything is found', () => {
      const tiles = revealTiles(light, EMPTY_REVEAL, 1000)
      expect(tiles).toEqual([])
    })
  })
})

describe('lightOpacity', () => {
  it('is exactly five values, 0 at centre, 1 at and beyond the rim, monotone', () => {
    const radius = 100
    const samples = [0, 25, 50, 75, 100, 150].map((d) => lightOpacity(d, radius))
    expect(new Set([0, 0.25, 0.5, 0.75, 1])).toEqual(new Set([...new Set(samples)]))
    expect(samples[0]).toBe(0)
    expect(samples[4]).toBe(1)
    expect(samples[5]).toBe(1)
    for (let i = 1; i < samples.length; i++) expect(samples[i]).toBeGreaterThanOrEqual(samples[i - 1])
  })
})

describe('revealScore', () => {
  it('erase: the cleared fraction at the level\'s own grid', () => {
    const full: Point[] = []
    for (let row = 0; row < ERASE.rows; row++) {
      for (let col = 0; col < ERASE.cols; col++) {
        full.push({ x: col * (1000 / ERASE.cols) + 5, y: row * (600 / ERASE.rows) + 5 })
      }
    }
    expect(revealScore([full], { reveal: ERASE }, 1000)).toBe(100)
    expect(revealScore([[]], { reveal: ERASE }, 1000)).toBe(0)
  })

  it('no reveal field delegates to coverageScore at its own defaults — f1-libre stays bit-identical', () => {
    const strokes = [sample((t) => ({ x: 500 + 400 * Math.sin(4 * 2 * Math.PI * t), y: 300 }), 300)]
    expect(revealScore(strokes, {}, 1000)).toBe(coverageScore(strokes, 1000))
  })
})

describe('debugClearedTiles', () => {
  it('pre-clears the top round(fraction * rows) tile rows', () => {
    const config: Extract<RevealConfig, { mode: 'erase' }> = { mode: 'erase', cols: 10, rows: 10, radius: 50 }
    const cleared = debugClearedTiles(config, 0.3)
    expect(cleared.size).toBe(3 * 10)
    for (let col = 0; col < 10; col++) {
      expect(cleared.has(0 * 10 + col)).toBe(true)
      expect(cleared.has(2 * 10 + col)).toBe(true)
      expect(cleared.has(3 * 10 + col)).toBe(false)
    }
  })

  it('clamps fraction to [0, 1]', () => {
    const config: Extract<RevealConfig, { mode: 'erase' }> = { mode: 'erase', cols: 4, rows: 4, radius: 10 }
    expect(debugClearedTiles(config, -1).size).toBe(0)
    expect(debugClearedTiles(config, 2).size).toBe(16)
  })
})

describe('revealTiles', () => {
  it('an erase grid with nothing cleared renders every tile at opacity 1', () => {
    const tiles = revealTiles(ERASE, EMPTY_REVEAL, 1000)
    expect(tiles.length).toBe(ERASE.cols * ERASE.rows)
    for (const t of tiles) expect(t.opacity).toBe(1)
  })

  it('a cleared tile is absent from the list', () => {
    const state = revealTick(EMPTY_REVEAL, [{ x: 50, y: 50 }], true, ERASE, 1000, 0)
    const tiles = revealTiles(ERASE, state, 1000)
    expect(tiles.length).toBe(ERASE.cols * ERASE.rows - state.cleared.size)
  })

  // T2 item 3 ("when the child discovers an object, it stays lit — the
  // darkness is permanently removed in a radius around the found object,
  // instead of the light only following the finger") + T9 (round, not
  // tile-stepped, `odd/tasks/prewriting-stage-completion.md`): `light`
  // mode's `revealTiles` no longer tiles a grid at all — each entry is now
  // one active source's own bounding SQUARE (`x/y` top-left corner,
  // `w === h === 2 * radius`), which `canvas/RevealLayer.tsx` alone turns
  // into round darkness. This describe block is the data-layer half of that
  // contract; `canvas/RevealLayer.test.tsx`'s "round flashlight veil (T9)"
  // block covers the geometry `RevealLayer` derives from it.
  describe('light mode — source bounding squares (T9)', () => {
    const light: Extract<RevealConfig, { mode: 'light' }> = {
      mode: 'light',
      cols: 10,
      rows: 6,
      radius: 100,
      objects: [
        { art: { href: '/art/x.png', w: 1, h: 1 }, size: 50, x: 200, y: 200 },
        { art: { href: '/art/y.png', w: 1, h: 1 }, size: 50, x: 800, y: 400 },
      ],
    }

    it('before anything is found, the finger lifting re-covers everything — no active sources, no squares', () => {
      // (500, 300) is outside `radius` of both objects — nothing latches.
      const untouched = revealTick(EMPTY_REVEAL, [{ x: 500, y: 300 }], true, light, 1000, 0)
      expect(untouched.lit.size).toBe(0)
      const released = revealTick(untouched, [], false, light, 1000, 0)
      expect(lightSources(light, released)).toEqual([])
      expect(revealTiles(light, released, 1000)).toEqual([])
    })

    it('once object 0 is found, its own bounding square stays after the torch lifts', () => {
      let state = revealTick(EMPTY_REVEAL, [{ x: 200, y: 200 }], true, light, 1000, 0)
      expect(state.lit.has(0)).toBe(true)
      state = revealTick(state, [], false, light, 1000, 0) // finger lifts — torch off
      expect(state.point).toBeNull()

      expect(lightSources(light, state)).toEqual([{ cx: 200, cy: 200, radius: 100 }])
      const tiles = revealTiles(light, state, 1000)
      expect(tiles).toEqual([{ x: 100, y: 100, w: 200, h: 200, opacity: 1 }])
    })

    it("the found object's own square carries the SAME radius it was found with", () => {
      let state = revealTick(EMPTY_REVEAL, [{ x: 800, y: 400 }], true, light, 1000, 0)
      state = revealTick(state, [], false, light, 1000, 0)
      expect(state.lit.has(1)).toBe(true)

      const [source] = lightSources(light, state)
      expect(source).toEqual({ cx: 800, cy: 400, radius: light.radius })
      const [tile] = revealTiles(light, state, 1000)
      expect(tile).toEqual({ x: 700, y: 300, w: 200, h: 200, opacity: 1 })
    })

    it('a live torch point contributes its own square alongside every already-found object', () => {
      let state = revealTick(EMPTY_REVEAL, [{ x: 200, y: 200 }], true, light, 1000, 0) // finds object 0
      state = revealTick(state, [], false, light, 1000, 0) // lift
      state = revealTick(state, [{ x: 500, y: 300 }], true, light, 1000, 0) // torch elsewhere, holding

      expect(lightSources(light, state)).toEqual([
        { cx: 200, cy: 200, radius: 100 }, // found object 0, latched
        { cx: 500, cy: 300, radius: 100 }, // live torch point
      ])
    })
  })
})

// T10 (`odd/tasks/prewriting-stage-completion.md`, "add animations to the
// darkness"): a found object's own glow grows from 0 over
// `LIGHT_FOUND_GROWTH_MS`, and the scene-wide completion wash grows over
// `LIGHT_COMPLETE_GROWTH_MS` once every object is found — both eased off
// this same `growthFraction`.
describe('growthFraction — the T10 grow-in easing', () => {
  it('is monotonically non-decreasing in elapsedMs, strictly increasing until it saturates', () => {
    let prev = growthFraction(0, 400, false)
    expect(prev).toBe(0)
    for (let elapsed = 1; elapsed <= 500; elapsed += 1) {
      const next = growthFraction(elapsed, 400, false)
      expect(next).toBeGreaterThanOrEqual(prev)
      if (elapsed < 400) expect(next).toBeGreaterThan(prev)
      prev = next
    }
  })

  it('reaches exactly 1 once elapsed time meets the duration, and clamps there', () => {
    expect(growthFraction(400, 400, false)).toBe(1)
    expect(growthFraction(4000, 400, false)).toBe(1)
  })

  it('never goes negative for a negative elapsed (e.g. a clock read slightly before the stamp)', () => {
    expect(growthFraction(-50, 400, false)).toBe(0)
  })

  it('reducedMotion snaps straight to 1 regardless of elapsed time', () => {
    expect(growthFraction(0, 400, true)).toBe(1)
    expect(growthFraction(-50, 400, true)).toBe(1)
  })

  it('a non-positive duration is treated as already finished', () => {
    expect(growthFraction(0, 0, false)).toBe(1)
    expect(growthFraction(100, -1, false)).toBe(1)
  })
})

describe('lightSources/revealTiles — T10 found-object grow-in', () => {
  const light: Extract<RevealConfig, { mode: 'light' }> = {
    mode: 'light',
    cols: 10,
    rows: 6,
    radius: 100,
    objects: [{ art: { href: '/art/x.png', w: 1, h: 1 }, size: 50, x: 200, y: 200 }],
  }

  it('a just-found object starts at radius 0 and grows toward the full radius over LIGHT_FOUND_GROWTH_MS', () => {
    const foundAt = 1000
    // Built directly rather than driven through a press/lift sequence
    // (T19: a lift no longer drops the live torch outright — it leaves a
    // fading ghost, `torchGhost`/`torchOffAt` — so simulating a real
    // press-then-lift here would let that ghost's own OWN full-brightness
    // instant at the moment of lift contaminate this test, which isolates
    // the found object's grow-in alone: no live point, no ghost).
    const state: RevealState = { ...EMPTY_REVEAL, lit: new Set([0]), litAt: new Map([[0, foundAt]]) }
    expect(state.litAt.get(0)).toBe(foundAt)

    // The instant it is found, its radius has not grown at all yet — a
    // zero-radius source contributes nothing, so it is simply absent.
    expect(lightSources(light, state, foundAt, false)).toEqual([])

    const midGrow = lightSources(light, state, foundAt + LIGHT_FOUND_GROWTH_MS / 2, false)
    expect(midGrow).toHaveLength(1)
    expect(midGrow[0].radius).toBeGreaterThan(0)
    expect(midGrow[0].radius).toBeLessThan(light.radius)

    const doneGrowing = lightSources(light, state, foundAt + LIGHT_FOUND_GROWTH_MS, false)
    expect(doneGrowing).toEqual([{ cx: 200, cy: 200, radius: light.radius }])
  })

  it('defaults (no nowMs passed) to the full radius immediately — every pre-T10 caller stays byte-identical', () => {
    let state = revealTick(EMPTY_REVEAL, [{ x: 200, y: 200 }], true, light, 1000, 0)
    state = revealTick(state, [], false, light, 1000, 0)
    expect(lightSources(light, state)).toEqual([{ cx: 200, cy: 200, radius: light.radius }])
    expect(revealTiles(light, state, 1000)).toEqual([{ x: 100, y: 100, w: 200, h: 200, opacity: 1 }])
  })

  it('reducedMotion skips the grow-in and shows the found object at full radius right away', () => {
    const foundAt = 1000
    let state = revealTick(EMPTY_REVEAL, [{ x: 200, y: 200 }], true, light, 1000, foundAt)
    state = revealTick(state, [], false, light, 1000, foundAt)
    expect(lightSources(light, state, foundAt, true)).toEqual([{ cx: 200, cy: 200, radius: light.radius }])
  })
})

describe('isLightAnimating / completionGrowthFraction — the T10 completion wash', () => {
  const light: Extract<RevealConfig, { mode: 'light' }> = {
    mode: 'light',
    cols: 10,
    rows: 6,
    radius: 100,
    objects: [
      { art: { href: '/art/x.png', w: 1, h: 1 }, size: 50, x: 200, y: 200 },
      { art: { href: '/art/y.png', w: 1, h: 1 }, size: 50, x: 800, y: 400 },
    ],
  }

  it('completeAt latches the instant the last object is found, never before', () => {
    let state = revealTick(EMPTY_REVEAL, [{ x: 200, y: 200 }], true, light, 1000, 1000)
    expect(state.completeAt).toBeNull()
    state = revealTick(state, [], false, light, 1000, 1200)
    state = revealTick(state, [{ x: 800, y: 400 }], true, light, 1000, 1500)
    expect(state.completeAt).toBe(1500)
  })

  it('completionGrowthFraction is 0 before completion, regardless of the clock', () => {
    const state = revealTick(EMPTY_REVEAL, [{ x: 200, y: 200 }], true, light, 1000, 1000)
    expect(completionGrowthFraction(state, 999999, false)).toBe(0)
  })

  it('completionGrowthFraction grows from 0 to 1 over LIGHT_COMPLETE_GROWTH_MS after completeAt', () => {
    let state = revealTick(EMPTY_REVEAL, [{ x: 200, y: 200 }], true, light, 1000, 1000)
    state = revealTick(state, [], false, light, 1000, 1200)
    state = revealTick(state, [{ x: 800, y: 400 }], true, light, 1000, 1500)
    expect(state.completeAt).toBe(1500)

    expect(completionGrowthFraction(state, 1500, false)).toBe(0)
    expect(completionGrowthFraction(state, 1500 + LIGHT_COMPLETE_GROWTH_MS / 2, false)).toBeGreaterThan(0)
    expect(completionGrowthFraction(state, 1500 + LIGHT_COMPLETE_GROWTH_MS / 2, false)).toBeLessThan(1)
    expect(completionGrowthFraction(state, 1500 + LIGHT_COMPLETE_GROWTH_MS, false)).toBe(1)
  })

  it('isLightAnimating is true while a found object is still growing in, false once settled', () => {
    const state = revealTick(EMPTY_REVEAL, [{ x: 200, y: 200 }], true, light, 1000, 1000)
    expect(isLightAnimating(state, 1000)).toBe(true)
    expect(isLightAnimating(state, 1000 + LIGHT_FOUND_GROWTH_MS - 1)).toBe(true)
    expect(isLightAnimating(state, 1000 + LIGHT_FOUND_GROWTH_MS)).toBe(false)
  })

  it('isLightAnimating is true while the completion wash is still growing, false once settled', () => {
    let state = revealTick(EMPTY_REVEAL, [{ x: 200, y: 200 }], true, light, 1000, 1000)
    state = revealTick(state, [], false, light, 1000, 1200)
    state = revealTick(state, [{ x: 800, y: 400 }], true, light, 1000, 1500)
    // Well past both objects' own individual grow-ins, but still inside the
    // completion wash's own window.
    const midCompletion = 1500 + LIGHT_COMPLETE_GROWTH_MS / 2
    expect(isLightAnimating(state, midCompletion)).toBe(true)
    expect(isLightAnimating(state, 1500 + LIGHT_COMPLETE_GROWTH_MS)).toBe(false)
  })

  it('isLightAnimating is false at rest — nothing found, no finger down', () => {
    expect(isLightAnimating(EMPTY_REVEAL, 123456)).toBe(false)
  })
})

// T19 (`odd/tasks/prewriting-stage-completion.md`, "when you press, the
// torch light should appear progressively, like the objects do, so it isn't
// so sudden, both turning it on and off"): the LIVE torch now grows in on
// press and fades out on lift, over `TORCH_FADE_MS` each way — additive to
// `point`'s own existing "null means finger up" contract (every test above
// that reads `.point` straight off a release is unaffected, since `point`
// itself still goes `null` immediately; only `torchGhost`/`torchOffAt` are
// new).
describe('lightSources — T19 live torch grow-in and fade-out', () => {
  const light: Extract<RevealConfig, { mode: 'light' }> = {
    mode: 'light',
    cols: 10,
    rows: 6,
    radius: 100,
    objects: [],
  }

  it('a fresh press starts the live torch at radius 0 and grows it to full over TORCH_FADE_MS', () => {
    const pressAt = 1000
    const state = revealTick(EMPTY_REVEAL, [{ x: 500, y: 300 }], true, light, 1000, pressAt)
    expect(state.torchOnAt).toBe(pressAt)
    expect(state.point).toEqual({ x: 500, y: 300 })

    expect(lightSources(light, state, pressAt, false)).toEqual([]) // radius 0 at the instant of touch-down
    const mid = lightSources(light, state, pressAt + TORCH_FADE_MS / 2, false)
    expect(mid).toHaveLength(1)
    expect(mid[0].radius).toBeGreaterThan(0)
    expect(mid[0].radius).toBeLessThan(light.radius)
    expect(lightSources(light, state, pressAt + TORCH_FADE_MS, false)).toEqual([
      { cx: 500, cy: 300, radius: light.radius },
    ])
  })

  it('continuing to drag does NOT restart the grow-in — only the first sample of a press stamps torchOnAt', () => {
    const pressAt = 1000
    let state = revealTick(EMPTY_REVEAL, [{ x: 500, y: 300 }], true, light, 1000, pressAt)
    state = revealTick(state, [{ x: 500, y: 300 }, { x: 520, y: 300 }], true, light, 1000, pressAt + TORCH_FADE_MS)
    expect(state.torchOnAt).toBe(pressAt) // unchanged by the second sample
    expect(lightSources(light, state, pressAt + TORCH_FADE_MS, false)).toEqual([
      { cx: 520, cy: 300, radius: light.radius },
    ])
  })

  it('lifting fades the torch OUT from its last position over TORCH_FADE_MS, then it is gone', () => {
    const pressAt = 1000
    let state = revealTick(EMPTY_REVEAL, [{ x: 500, y: 300 }], true, light, 1000, pressAt)
    // Grown fully in before lifting, so the fade-out is the only thing left
    // to observe.
    const liftAt = pressAt + TORCH_FADE_MS
    state = revealTick(state, [], false, light, 1000, liftAt)
    expect(state.point).toBeNull() // unchanged contract: null the instant of lift
    expect(state.torchGhost).toEqual({ x: 500, y: 300 })
    expect(state.torchOffAt).toBe(liftAt)

    expect(lightSources(light, state, liftAt, false)).toEqual([{ cx: 500, cy: 300, radius: light.radius }])
    const mid = lightSources(light, state, liftAt + TORCH_FADE_MS / 2, false)
    expect(mid).toHaveLength(1)
    expect(mid[0].radius).toBeGreaterThan(0)
    expect(mid[0].radius).toBeLessThan(light.radius)
    expect(lightSources(light, state, liftAt + TORCH_FADE_MS, false)).toEqual([])
  })

  it('the ghost is cleared for good once its own fade finishes — a later idle tick settles the state', () => {
    const pressAt = 1000
    let state = revealTick(EMPTY_REVEAL, [{ x: 500, y: 300 }], true, light, 1000, pressAt)
    state = revealTick(state, [], false, light, 1000, pressAt)
    expect(state.torchGhost).not.toBeNull()
    state = revealTick(state, [], false, light, 1000, pressAt + TORCH_FADE_MS)
    expect(state.torchGhost).toBeNull()
    expect(state.torchOffAt).toBeNull()
  })

  it('a fresh press before the ghost finishes fading drops the ghost and starts a brand new grow-in', () => {
    const pressAt = 1000
    let state = revealTick(EMPTY_REVEAL, [{ x: 500, y: 300 }], true, light, 1000, pressAt)
    state = revealTick(state, [], false, light, 1000, pressAt) // lift — ghost starts fading
    const secondPressAt = pressAt + 50 // well before the ghost's own fade finishes
    state = revealTick(state, [{ x: 700, y: 400 }], true, light, 1000, secondPressAt)
    expect(state.torchGhost).toBeNull()
    expect(state.torchOffAt).toBeNull()
    expect(state.torchOnAt).toBe(secondPressAt)
    expect(lightSources(light, state, secondPressAt, false)).toEqual([]) // fresh grow-in, radius 0
  })

  it('reducedMotion shows the live torch at full radius immediately on press, and gone immediately on lift', () => {
    const pressAt = 1000
    let state = revealTick(EMPTY_REVEAL, [{ x: 500, y: 300 }], true, light, 1000, pressAt)
    expect(lightSources(light, state, pressAt, true)).toEqual([{ cx: 500, cy: 300, radius: light.radius }])
    state = revealTick(state, [], false, light, 1000, pressAt)
    expect(lightSources(light, state, pressAt, true)).toEqual([]) // no lingering ghost under reduced motion
  })

  it('isLightAnimating is true during the live torch grow-in and the post-lift fade-out', () => {
    const pressAt = 1000
    let state = revealTick(EMPTY_REVEAL, [{ x: 500, y: 300 }], true, light, 1000, pressAt)
    expect(isLightAnimating(state, pressAt)).toBe(true)
    expect(isLightAnimating(state, pressAt + TORCH_FADE_MS)).toBe(false)
    state = revealTick(state, [], false, light, 1000, pressAt + TORCH_FADE_MS)
    expect(isLightAnimating(state, pressAt + TORCH_FADE_MS)).toBe(true)
    expect(isLightAnimating(state, pressAt + 2 * TORCH_FADE_MS)).toBe(false)
  })
})

// T33 (`odd/tasks/prewriting-stage-completion.md`, "help a stuck child"): the
// night's own second-level hint.
describe('nightHintIndex', () => {
  it('is -1 before NIGHT_HINT_DELAY_MS has passed', () => {
    expect(nightHintIndex(0)).toBe(-1)
    expect(nightHintIndex(NIGHT_HINT_DELAY_MS - 1)).toBe(-1)
  })

  it('becomes 0 exactly at the delay, and stays 0 through the whole first window', () => {
    expect(nightHintIndex(NIGHT_HINT_DELAY_MS)).toBe(0)
    expect(nightHintIndex(NIGHT_HINT_DELAY_MS * 2 - 1)).toBe(0)
  })

  it('increases by one every further NIGHT_HINT_DELAY_MS', () => {
    expect(nightHintIndex(NIGHT_HINT_DELAY_MS * 2)).toBe(1)
    expect(nightHintIndex(NIGHT_HINT_DELAY_MS * 5)).toBe(4)
  })

  it('clamps a negative elapsed to "no hint yet" rather than going positive', () => {
    expect(nightHintIndex(-1000)).toBe(-1)
  })
})

describe('nightHintDistanceFactor', () => {
  it('starts at NIGHT_HINT_MAX_FACTOR for the first hint', () => {
    expect(nightHintDistanceFactor(0)).toBe(NIGHT_HINT_MAX_FACTOR)
  })

  it('is non-increasing as hints repeat', () => {
    let prev = nightHintDistanceFactor(0)
    for (let i = 1; i <= 10; i++) {
      const next = nightHintDistanceFactor(i)
      expect(next).toBeLessThanOrEqual(prev)
      prev = next
    }
  })

  it('never reaches 0 or below, no matter how many hints have played — the object\'s exact spot is never handed out', () => {
    for (let i = 0; i <= 50; i++) {
      expect(nightHintDistanceFactor(i)).toBeGreaterThanOrEqual(NIGHT_HINT_MIN_FACTOR)
      expect(nightHintDistanceFactor(i)).toBeGreaterThan(0)
    }
  })

  it('floors at NIGHT_HINT_MIN_FACTOR once enough hints have played', () => {
    expect(nightHintDistanceFactor(100)).toBe(NIGHT_HINT_MIN_FACTOR)
  })
})

describe('nearestUnfoundObject', () => {
  const twoObjects: Extract<RevealConfig, { mode: 'light' }> = {
    mode: 'light',
    cols: 15,
    rows: 9,
    radius: 100,
    objects: [
      { art: { href: '/art/a.png', w: 1, h: 1 }, size: 50, x: 100, y: 100 },
      { art: { href: '/art/b.png', w: 1, h: 1 }, size: 50, x: 800, y: 500 },
    ],
  }

  it('picks the closer of two unfound objects', () => {
    const near = nearestUnfoundObject(twoObjects, EMPTY_REVEAL, { x: 120, y: 110 })
    expect(near?.index).toBe(0)
    const far = nearestUnfoundObject(twoObjects, EMPTY_REVEAL, { x: 780, y: 480 })
    expect(far?.index).toBe(1)
  })

  it('skips an already-found object', () => {
    const state: RevealState = { ...EMPTY_REVEAL, lit: new Set([0]) }
    const nearest = nearestUnfoundObject(twoObjects, state, { x: 120, y: 110 })
    expect(nearest?.index).toBe(1) // object 0 is closer but already found
  })

  it('is null once every object is found', () => {
    const state: RevealState = { ...EMPTY_REVEAL, lit: new Set([0, 1]) }
    expect(nearestUnfoundObject(twoObjects, state, { x: 0, y: 0 })).toBeNull()
  })

  it('is null with no objects at all', () => {
    const empty: Extract<RevealConfig, { mode: 'light' }> = { mode: 'light', cols: 1, rows: 1, radius: 10, objects: [] }
    expect(nearestUnfoundObject(empty, EMPTY_REVEAL, { x: 0, y: 0 })).toBeNull()
  })
})

describe('nightHintFor', () => {
  // Well clear of every edge (margin 60, on a 1000x600 sheet) at every
  // factor `nightHintDistanceFactor` ever returns (max 1.5 x radius 100 =
  // 150 in any direction from (500, 300)) — so the exact-distance/monotone
  // formulas below are checked on the UNCLAMPED case; the clamp itself is a
  // separate, dedicated suite below (`nightHintFor — edge clamping`).
  const single: Extract<RevealConfig, { mode: 'light' }> = {
    mode: 'light',
    cols: 15,
    rows: 9,
    radius: 100,
    objects: [{ art: { href: '/art/leaf.png', w: 1, h: 1 }, size: 64, x: 500, y: 300 }],
  }
  const from = { x: 700, y: 300 }

  it('is null before the delay has elapsed', () => {
    expect(nightHintFor(single, EMPTY_REVEAL, NIGHT_HINT_DELAY_MS - 1, from)).toBeNull()
  })

  it('is null once every object is already found', () => {
    const state: RevealState = { ...EMPTY_REVEAL, lit: new Set([0]) }
    expect(nightHintFor(single, state, NIGHT_HINT_DELAY_MS, from)).toBeNull()
  })

  it('places the sparkle at NIGHT_HINT_MAX_FACTOR × radius from the true object on the first hint', () => {
    const hint = nightHintFor(single, EMPTY_REVEAL, NIGHT_HINT_DELAY_MS, from)
    expect(hint).not.toBeNull()
    expect(hint!.objectIndex).toBe(0)
    const obj = single.objects[0]
    const dist = Math.hypot(hint!.x - obj.x, hint!.y - obj.y)
    expect(dist).toBeCloseTo(NIGHT_HINT_MAX_FACTOR * single.radius, 5)
  })

  it('never lands exactly on the object\'s own spot, on any hint occurrence', () => {
    for (let occurrence = 0; occurrence <= 8; occurrence++) {
      const elapsed = NIGHT_HINT_DELAY_MS * (occurrence + 1)
      const hint = nightHintFor(single, EMPTY_REVEAL, elapsed, from)
      const obj = single.objects[0]
      const dist = Math.hypot(hint!.x - obj.x, hint!.y - obj.y)
      expect(dist).toBeGreaterThan(0)
    }
  })

  it('gets closer (or at least no farther) on each later hint occurrence', () => {
    const obj = single.objects[0]
    let prevDist = Infinity
    for (let occurrence = 0; occurrence <= 6; occurrence++) {
      const elapsed = NIGHT_HINT_DELAY_MS * (occurrence + 1)
      const hint = nightHintFor(single, EMPTY_REVEAL, elapsed, from)!
      const dist = Math.hypot(hint.x - obj.x, hint.y - obj.y)
      expect(dist).toBeLessThanOrEqual(prevDist + 1e-6)
      prevDist = dist
    }
  })

  it('is deterministic for the same (object, occurrence) pair — no re-render jitter', () => {
    const a = nightHintFor(single, EMPTY_REVEAL, NIGHT_HINT_DELAY_MS, from)
    const b = nightHintFor(single, EMPTY_REVEAL, NIGHT_HINT_DELAY_MS + 500, from) // same occurrence, later poll
    expect(a).toEqual(b)
  })

  it('targets the nearest unfound object to the given reference point', () => {
    const two: Extract<RevealConfig, { mode: 'light' }> = {
      mode: 'light',
      cols: 15,
      rows: 9,
      radius: 100,
      objects: [
        { art: { href: '/art/a.png', w: 1, h: 1 }, size: 50, x: 100, y: 100 },
        { art: { href: '/art/b.png', w: 1, h: 1 }, size: 50, x: 800, y: 500 },
      ],
    }
    const hint = nightHintFor(two, EMPTY_REVEAL, NIGHT_HINT_DELAY_MS, { x: 780, y: 480 })
    expect(hint?.objectIndex).toBe(1)
  })
})

// Browser QA (`capturas/2026-09-27-tanda4/night-hint-1-after-15s-searching.png`)
// caught an unclamped sparkle rendering above the sheet's own top edge —
// visually under the floating header chrome — for night1's REAL object
// position/radius (near a corner, at the family's widest radius). This
// suite pins that exact regression.
describe('nightHintFor — edge clamping', () => {
  // night1's own real reveal config (`levels/catalog.ts`): a corner-ish
  // object at the family's widest radius, the combination the browser QA
  // screenshot actually caught escaping the sheet.
  const nearCorner: Extract<RevealConfig, { mode: 'light' }> = {
    mode: 'light',
    cols: 15,
    rows: 9,
    radius: 200,
    objects: [{ art: { href: '/art/leaf.png', w: 1, h: 1 }, size: 64, x: 180, y: 460 }],
  }
  const from = { x: 500, y: 300 }
  const width = 1000

  it('never places the sparkle above, below, left of, or right of the sheet, across every hint occurrence', () => {
    for (let occurrence = 0; occurrence <= 10; occurrence++) {
      const elapsed = NIGHT_HINT_DELAY_MS * (occurrence + 1)
      const hint = nightHintFor(nearCorner, EMPTY_REVEAL, elapsed, from, width)!
      expect(hint.x).toBeGreaterThanOrEqual(0)
      expect(hint.x).toBeLessThanOrEqual(width)
      expect(hint.y).toBeGreaterThanOrEqual(0)
      expect(hint.y).toBeLessThanOrEqual(600) // SHEET_HEIGHT
    }
  })

  it('keeps a real margin from every edge, not just a bare non-negative clamp', () => {
    const hint = nightHintFor(nearCorner, EMPTY_REVEAL, NIGHT_HINT_DELAY_MS, from, width)!
    expect(hint.x).toBeGreaterThanOrEqual(60)
    expect(hint.y).toBeGreaterThanOrEqual(60)
  })

  it('defaults to a 1000-wide sheet when no width is given — every pre-existing caller stays clamp-safe too', () => {
    const hint = nightHintFor(nearCorner, EMPTY_REVEAL, NIGHT_HINT_DELAY_MS, from)!
    expect(hint.x).toBeLessThanOrEqual(1000)
  })

  it('an interior object at a small radius is never actually clamped — the fix is edge-only', () => {
    const interior: Extract<RevealConfig, { mode: 'light' }> = {
      mode: 'light',
      cols: 15,
      rows: 9,
      radius: 50,
      objects: [{ art: { href: '/art/leaf.png', w: 1, h: 1 }, size: 64, x: 500, y: 300 }],
    }
    const hint = nightHintFor(interior, EMPTY_REVEAL, NIGHT_HINT_DELAY_MS, from, width)!
    const dist = Math.hypot(hint.x - 500, hint.y - 300)
    expect(dist).toBeCloseTo(NIGHT_HINT_MAX_FACTOR * 50, 5)
  })
})

describe('shouldFinishLightMidStroke — a light level ends the moment everything is found', () => {
  const light: RevealConfig = {
    mode: 'light',
    cols: 10,
    rows: 6,
    radius: 80,
    objects: [
      { art: { href: '/a.png', w: 10, h: 10 }, size: 40, x: 200, y: 200 },
      { art: { href: '/b.png', w: 10, h: 10 }, size: 40, x: 800, y: 400 },
    ],
  }
  const withLit = (...lit: number[]): RevealState => ({ ...EMPTY_REVEAL, lit: new Set(lit) })

  it('waits while something is still hidden', () => {
    expect(shouldFinishLightMidStroke(light, withLit(), false)).toBe(false)
    expect(shouldFinishLightMidStroke(light, withLit(0), false)).toBe(false)
  })

  it('finishes as soon as the last object is lit, without a release', () => {
    expect(shouldFinishLightMidStroke(light, withLit(0, 1), false)).toBe(true)
  })

  it('fires once: ignored when the level already finished (rest of the stroke)', () => {
    expect(shouldFinishLightMidStroke(light, withLit(0, 1), true)).toBe(false)
  })

  it('never applies to erase levels or levels without a reveal', () => {
    const erase: RevealConfig = { mode: 'erase', cols: 4, rows: 3, radius: 40 }
    expect(shouldFinishLightMidStroke(erase, withLit(0, 1), false)).toBe(false)
    expect(shouldFinishLightMidStroke(undefined, withLit(0, 1), false)).toBe(false)
  })
})
