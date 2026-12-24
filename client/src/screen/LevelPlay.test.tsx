// LevelPlay SSR tests. Node environment, no DOM: `renderToString` on the
// HTML string (same convention `canvas/TraceCanvas.test.tsx` and
// `canvas/multiStroke.test.ts` already use for this repo — the latter's own
// header comment records the constraint this file inherits: state
// dispatches after a completed `renderToString` call are no-ops on the
// server, because there is no live tree left to re-render as a string. That
// is why the trail-completion filing contract (design unit 6, spec:
// detective-mode "Trail Completion Lamp and Rail Filing") is proven two
// ways below: as a pure, exported decision (`shouldFileClue`) asserted
// directly, and as a wiring check that the REAL `onFrame`/`onRelease`
// handlers `LevelPlay` builds run to completion and call through to
// `onAttempt` correctly — not as a re-rendered "after" screenshot, which
// this harness cannot produce.
import { SOCKET_HOLLOW } from '../detective/PaperSocket'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { TracePoint } from '../canvas/useTraceInput'
import type { LevelConfig } from '../levels/types'
import { EMPTY_RECORD, type LevelAttempt, type LevelRecord } from '../game/types'

// `TraceCanvas` is replaced with a prop-capturing stub (same SSR-probe idea
// `canvas/multiStroke.test.ts` uses for a hook): LevelPlay's OWN chrome is
// what this file tests, and capturing the real `onFrame`/`onRelease`
// closures LevelPlay builds lets the wiring tests below invoke them
// directly, with no DOM and no pointer simulation. `vi.mock` calls are
// hoisted above every import by vitest's transform, so this is safe even
// though it reads as though it runs after the imports below.
const traceCanvasProbe: { current: Record<string, unknown> | null } = { current: null }
// Spread the real module and override only the default export. Replacing the
// whole module instead breaks on every named export `LevelPlay` ever adds --
// it already broke once, on `INK_COLOR`, with an error that points at the mock
// rather than at the import that needed it.
vi.mock('../canvas/TraceCanvas', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../canvas/TraceCanvas')>()),
  default: (props: Record<string, unknown>) => {
    traceCanvasProbe.current = props
    return null
  },
}))

// A night-shaped backdrop for ONE synthetic level id, so `inkColor`'s
// resolution against `backdrop?.ink` (design.md §2.4) is testable before
// Phase 5 wires `PENDING_ENTRANCE_BACKDROP` into the real `ADVENTURE_BACKDROP`
// registry (`zoo/backdrops.ts`'s own docblock; `apply-progress.md`). Every
// other level id resolves through the REAL `backdropFor`, unchanged.
vi.mock('../zoo/backdrops', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../zoo/backdrops')>()
  return {
    ...actual,
    backdropFor: (levelId: string) =>
      levelId === 'night-fixture'
        ? {
            art: actual.ADVENTURE_BACKDROP.duck!.art,
            quiet: '#394459',
            brightest: '#526084',
            corridorRows: { top: 51, bottom: 973 },
            tile: actual.NIGHT_VEIL,
            ink: actual.TORCH_CHALK,
            inkDim: actual.TORCH_CHALK_DIM,
          }
        : actual.backdropFor(levelId),
  }
})

// docs/25 §7 1.2: the wall-contact reset cue's two side effects
// (`playSfx('wrong')`, `speak(RESTART_MESSAGE)`) are plain function calls
// inside `restartRun`, not React state — unlike `idleCue`/`idleNudgeActive`
// (props on the mocked `TraceCanvas` above, only observable on the NEXT
// render this SSR harness cannot produce, this file's own header), a call
// is already a fact by the time `onFrame` returns, so mocking these two and
// asserting on them is how this file proves the wall-contact cue actually
// fires without needing a live re-render.
const { playSfxMock, speakMock } = vi.hoisted(() => ({ playSfxMock: vi.fn(), speakMock: vi.fn() }))
vi.mock('../audio/sfx', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../audio/sfx')>()),
  playSfx: playSfxMock,
}))
vi.mock('../voice/narrator', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../voice/narrator')>()),
  speak: speakMock,
}))

import LevelPlay, {
  segmentOctopusFeet,
  worldInk,
  LAYOUT_CSS,
  SIGN_CROP_HEIGHT,
  SIGN_SIZE,
  allRevealTiles,
  celebrationHold,
  celebrationKindFor,
  drawingBand,
  eraseResultMessage,
  isOffPath,
  lightResultMessage,
  octopusHoldsLens,
  OCTOPUS_SIZE,
  releasedRevealState,
  resultSpeechLine,
  RESTART_SPOKEN_LINES,
  restartSpokenLine,
  seedCameraFor,
  shouldFileClue,
  shouldSpeakAgain,
  shouldTickClue,
  CLUE_MARK_SIZE,
  torchView,
  TORCH_MARKER_GLOW,
} from './LevelPlay'
import { approvedLineFor, forgetSessionLines } from '../zoo/tracedLine'
import { obstacleAt } from '../levels/obstacles'
import {
  CARRIER_LENS_ART,
  CLUE_ART,
  clueArtAt,
  OCTOPUS_ART,
  SECTOR_ADVENTURE_ART,
  SECTOR_BACKGROUND_ART,
  SIGN_ART,
  ZOO_ANIMAL_ART,
  ZOO_STAR_ART,
} from '../detective/assets'
import { auditCaptions } from '../detective/captionAudit'
import { INK_COLOR, SHEET_PAPER } from '../canvas/TraceCanvas'
import type { InkRenderPolicy } from '../canvas/ink'
import { SPINE_BACKDROPS, TORCH_CHALK } from '../zoo/backdrops'
import { adventureProgress } from '../zoo/progress'
import { CLUE_DRAINED, PRINT, luma } from '../detective/palette'
import { getLevel } from '../levels/catalog'
import { wave } from '../levels/paths'
import { ANIMAL_MAX_WIDTH } from '../detective/TrailProgressBar'
import { buildLevelTarget } from '../levels/buildLevel'
import { spineAnchors } from '../levels/spines'
import type { RevealConfig } from '../levels/types'
import type { Records } from '../zoo/sectors'

function makeLevel(over: Partial<LevelConfig> = {}): LevelConfig {
  return {
    id: 'test-level',
    phase: 1,
    title: 'Nivel de prueba',
    kind: 'path',
    surface: 'blank',
    maze: false,
    resetOnContact: false,
    carrier: false,
    feedback: { tone: false, haptics: false, rail: false },
    hint: 'Seguí el camino',
    // At least 3 points, or `flattenPathD` rejects the path as degenerate
    // (`letters/svgLetter.ts`: `points.length < 3` returns empty) — the
    // same minimum the level-engine spec's generators are held to.
    paths: ['M100,300 L500,300 L900,300'],
    corridorWidth: 100,
    rules: { mustBeContinuous: false, enforceOrder: false, minFluency: 0, minAccuracy: 0 },
    showGuide: true,
    letters: [],
    ...over,
  }
}

function makeDetectiveLevel(over: Partial<LevelConfig> = {}): LevelConfig {
  // spacing: 200 on this 800-unit straight test path derives to exactly 3
  // marks via `clueCountFor` (`round(800/200) - 1 = 3`), at x = 300, 500, 700
  // — matching every fixture below that was written against a fixed
  // `count: 3` before the arc-length-spacing defect fix.
  return makeLevel({ clue: { kind: 'droplet', spacing: 200 }, ...over })
}

/** A Nivel-3-shaped level: drawn IN the detective world (grass, mud ink, the
 * octopus, the wordless shell) but NOT a case trail — no clue mark, no
 * PISTAS rail entry, no lamp latch. `world.ts`'s `inDetectiveWorld` true,
 * `isCaseTrail` false. This is the split S1 exists to make representable;
 * no shipped level uses it yet (design.md §1, tasks.md 1.7). */
function makeWorldOnlyLevel(over: Partial<LevelConfig> = {}): LevelConfig {
  return makeLevel({ detectiveWorld: true, clue: undefined, ...over })
}

/** A reveal-grid-shaped level (`reveal-grid` capability): `free`/`blank`,
 *  no path, `reveal` set. `id` defaults to a plain string so it resolves
 *  through the REAL `backdropFor` (no backdrop, no ink override) unless the
 *  caller passes `id: 'night-fixture'`, which the mock above resolves to a
 *  night-shaped backdrop. */
function makeRevealLevel(reveal: RevealConfig, over: Partial<LevelConfig> = {}): LevelConfig {
  return makeLevel({ kind: 'free', surface: 'blank', paths: [], reveal, ...over })
}

/** A `Records` map with exactly the given ids filed (one approval each) —
 *  the same shape `adventureProgress` (`zoo/progress.ts`) reads through
 *  `isFiled`, for the T6 adventure-progress-bar tests below. */
function filedRecords(ids: readonly string[]): Records {
  const out: Record<string, LevelRecord> = {}
  for (const id of ids) out[id] = { ...EMPTY_RECORD, attempts: 1, approvals: 1 }
  return out
}

const noop = (): void => undefined

/** Strips the `<style>` block (LAYOUT_CSS — never rendered as page text or
 * read by a screen reader; a browser's `innerText`, unlike a raw
 * `textContent` walk, already excludes it, so this matches what a reader
 * would actually encounter), then every remaining tag and attribute, then
 * collapses whitespace. Mirrors `detective/PistasRail.test.tsx`'s own
 * helper, extended for the one element this screen adds that helper never
 * had to deal with. */
function textOf(html: string): string {
  return html
    .replace(/<style>[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

describe('LevelPlay chrome branch (design.md Orchestrator Correction C1)', () => {
  it('a non-detective level keeps every existing chrome text unchanged (regression guard for the branch)', () => {
    const level = makeLevel()
    const html = renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(html).toContain('‹ Volver')
    // React SSR interleaves `<!-- -->` hydration-boundary comments between
    // adjacent interpolated text nodes, so "Fase 1 · Nivel de prueba" is
    // never one contiguous substring — assert the title's own tag content
    // via the stripped-text helper instead.
    expect(textOf(html)).toContain('Fase 1 · Nivel de prueba')
    expect(html).toContain('Seguí el camino')
    expect(html).toContain('Borrar')
    expect(html).toContain('Siguiente')
    // The rail never appears on a level with no `clue` config.
    expect(html).not.toContain('<aside')
  })

  it('a detective-trail level renders no title, hint, coach copy, or rotate prompt, and control buttons carry no text label', () => {
    const level = makeDetectiveLevel()
    const html = renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    // No title.
    expect(html).not.toContain('Fase 1 ·')
    expect(html).not.toContain(level.title)
    // No hint sentence.
    expect(html).not.toContain(level.hint)
    // No rotate prompt (also text, also suppressed).
    expect(html).not.toContain('Girá el dispositivo')
    // No coach/pillar copy — the whole result section is gone.
    expect(html).not.toContain('De la patita naranja a la meta')
    expect(html).not.toContain('Precisión')
    expect(html).not.toContain('Sentido')
    expect(html).not.toContain('Fluidez')
    // Control buttons carry no VISIBLE text — replaced by ink glyphs. Asserted
    // against stripped text rather than raw HTML on purpose: each button keeps
    // an `aria-label` so a screen reader still hears a named control, and
    // aria-label is not visible text. A raw-HTML check here would fail on that
    // label and push whoever hits it toward deleting the accessible name.
    const visible = textOf(html)
    expect(visible).not.toContain('‹ Volver')
    expect(visible).not.toContain('Borrar')
    expect(visible).not.toContain('Siguiente')
    // T6 (adventure-flow-and-map-guidance) drops "PISTAS" itself — D19: an
    // abstract word a pre-reader cannot read. `makeDetectiveLevel`'s
    // synthetic id belongs to no `ADVENTURES` row, so no `progress` bar
    // renders here either (no `progress` prop is even passed): nothing on
    // this screen carries a caption at all any more. A real adventure
    // level's own bar and its caption licence are asserted separately in
    // the "LevelPlay adventure progress bar" describe block below.
    const audit = auditCaptions(html)
    expect(audit.captioned).toEqual([])
    expect(audit.uncaptioned).toEqual([])
    expect(audit.imagelessContainers).toEqual([])
  })

  it('a detective-trail level with no adventure of its own (and therefore no progress bar) shows no visible word at all', () => {
    const level = makeDetectiveLevel()
    const html = renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(textOf(html)).toBe('')
    const audit = auditCaptions(html)
    expect(audit.uncaptioned).toEqual([])
    expect(audit.imagelessContainers).toEqual([])
  })

  it('a world-only level (Nivel 3 shape: inDetectiveWorld true, isCaseTrail false) suppresses the same chrome as a case trail, but mounts no PISTAS rail (design.md §1, S1 split)', () => {
    const level = makeWorldOnlyLevel()
    const html = renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    // No title, hint, or rotate prompt — same suppression as a case trail,
    // driven by `inDetectiveWorld`, not `isCaseTrail`.
    expect(html).not.toContain('Fase 1 ·')
    expect(html).not.toContain(level.hint)
    expect(html).not.toContain('Girá el dispositivo')
    // No coach/pillar copy — the result block is gone too.
    expect(html).not.toContain('Precisión')
    // But no case chrome: no PISTAS rail, because this level carries no clue.
    expect(html).not.toContain('<aside')
    expect(textOf(html)).not.toContain('PISTAS')
  })

  /* Row C shipped the ordinary worded shell here, and reading the captures
   * settled it the other way: `capturas/pasoC/` showed "Fase 1 · La ladera
   * angosta", the written hint and the worded buttons on screens whose
   * neighbouring duck adventure has none of it, and the child this is for
   * cannot read either screen.
   *
   * The words were never a decision about these levels. They fell out of one:
   * `CHANNEL_STONE` forced the eight out of the detective world (`MUD_INK`
   * fails the luma law on stone), and `inWorld` happened to gate BOTH the mud
   * ink and the chrome. Splitting them is what `drawnPlace` is for — it
   * already gates the octopus, the vertex art and the goal colour for exactly
   * this reason. The mechanics gates (the lens, `MUD_INK`, the PISTAS rail,
   * the scattered ground) stay on `inWorld` and are untouched.
   *
   * `backdrop ⇒ drawnPlace`, so this asserts the full duck-shaped suppression.
   */
  it('sheep-hill1 (row C, drawn on a backdrop) suppresses the same chrome as a duck trail — shown, not written', () => {
    const level = getLevel('sheep-hill1')
    const html = renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(textOf(html)).not.toContain(`Fase 1 · ${level.title}`)
    expect(html).not.toContain(level.hint)
    expect(html).not.toContain('Girá el dispositivo')
    expect(html).not.toContain('Precisión')
    // The buttons lose their words too — icons, like the duck trails.
    expect(textOf(html)).not.toContain('Borrar')
    expect(textOf(html)).not.toContain('Siguiente')
    expect(html).not.toContain('<aside') // no PISTAS rail either — no clue
  })

  it('llama-peak1 suppresses the same chrome, so both mountain adventures read alike', () => {
    const level = getLevel('llama-peak1')
    const html = renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(textOf(html)).not.toContain(`Fase 1 · ${level.title}`)
    expect(html).not.toContain(level.hint)
    expect(textOf(html)).not.toContain('Siguiente')
  })

  it('a phase-2+ (non-detective) level is unaffected even when it CAN show its guide-request button', () => {
    // Regression guard from the opposite direction: this branch must not
    // accidentally suppress chrome on an ordinary level whose config simply
    // happens to omit `clue`.
    const level = makeLevel({ phase: 3, surface: 'ruled' })
    const html = renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(textOf(html)).toContain('Fase 3 · Nivel de prueba')
    expect(html).toContain(level.hint)
  })
})

describe('LevelPlay hands the magnifying glass to TraceCanvas', () => {
  // T29 (`odd/tasks/prewriting-stage-completion.md`, tablet playtest: "in the
  // duckling levels I no longer move the magnifying glass but something
  // weird"). `makeDetectiveLevel()`'s own default carries `carrier: false`
  // (every OTHER test using it wants a plain, carrier-less fixture), so —
  // like every real detective trail in `catalog.ts` ("Every trail sets
  // `carrier: true`: that carrier IS the magnifying glass") — this test now
  // asks for one explicitly, the same way `bee1`'s own carrier art test does.
  it('passes the glass art, drawn in ink, on a detective trail that asks for a carrier', () => {
    renderToString(
      <LevelPlay
        level={makeDetectiveLevel({ carrier: true })}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    const art = traceCanvasProbe.current?.carrierArt as
      | { href: string; w: number; h: number }
      | undefined
    expect(art, 'no carrierArt reached the canvas: the glass would not render').toBeTruthy()
    expect(art?.href).toBe(CARRIER_LENS_ART.href)
    // The glass belongs to the world, not to the reward: it takes no palette
    // colour of its own, because colour in this mode only ever means a clue
    // was earned. The art keeps its authored ink contour instead.
    expect(art).toEqual(CARRIER_LENS_ART)
  })

  // T29: the gate used to be `inDetectiveWorld` alone (this test's own OLD
  // title), independent of `level.carrier` — which is exactly what let
  // `duck-trail3`/`duck-trail4` (and `dolphin1..4`/`f2-agua3`/`f2-agua4`,
  // `carrier: true` but none of them `inDetectiveWorld` since T21/T26 traded
  // their `clue` for `collect`) silently draw the OTHER `TraceCanvas.tsx`
  // fallback (a plain rect+circle blob) instead of the lupa. The gate is now
  // `level.carrier` alone, decoupled from world membership entirely — a
  // world-only level with `carrier: true` still gets the lupa (proving world
  // membership plays no part any more, not even to help), but so does any
  // OTHER level that merely asks for a carrier.
  it('passes the glass art on a world-only level with its own carrier too (gated on level.carrier, not world membership)', () => {
    renderToString(
      <LevelPlay
        level={makeWorldOnlyLevel({ carrier: true })}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    const art = traceCanvasProbe.current?.carrierArt as
      | { href: string; w: number; h: number }
      | undefined
    expect(art).toEqual(CARRIER_LENS_ART)
  })

  it('passes no glass art on an ordinary level (carrier: false)', () => {
    renderToString(
      <LevelPlay
        level={makeLevel()}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    expect(traceCanvasProbe.current?.carrierArt).toBeUndefined()
  })
})

// T38 (`odd/tasks/prewriting-stage-completion.md`, the author's tablet play-
// test): the octopus already holds the glass in his own art, so at rest the
// loose glass must not ALSO stand beside him; only while the finger is down
// is he drawn empty-handed with the glass on the fingertip. The rest/drawing
// flip itself lives in `TraceCanvas`'s `heldCarrierView` (tested there);
// this suite pins which levels hand the canvas the empty-handed art.
describe('LevelPlay: the octopus holds the magnifying glass at rest (T38)', () => {
  it('octopusHoldsLens is true exactly when the carrier is the default glass', () => {
    expect(octopusHoldsLens({ carrier: true })).toBe(true)
    expect(octopusHoldsLens({ carrier: false })).toBe(false)
    expect(octopusHoldsLens({ carrier: true, carrierArt: { art: SECTOR_ADVENTURE_ART.bee, size: 76 } })).toBe(false)
  })

  it('hands TraceCanvas the empty-handed octopus on a world level whose carrier is the glass', () => {
    renderToString(
      <LevelPlay level={makeWorldOnlyLevel({ carrier: true })} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const probe = traceCanvasProbe.current
    const standing = probe?.startArt as { href: string; at?: unknown; size: number } | undefined
    const emptyHanded = probe?.startArtEmptyHanded as { href: string; at?: unknown; size: number } | undefined
    expect(standing?.href).toBe(OCTOPUS_ART.href)
    // A real picture that is NOT the one holding the glass (today the home
    // octopus as a stand-in, `docs/20` B18 until the matching pose ships).
    expect(emptyHanded?.href).toMatch(/^\/art\/.+\.png$/)
    expect(emptyHanded?.href).not.toBe(OCTOPUS_ART.href)
    // Same spot, same size: only the picture changes on touch.
    expect(emptyHanded?.size).toBe(standing?.size)
    expect(emptyHanded?.at).toEqual(standing?.at)
  })

  it('hands no empty-handed art when the carrier is something else (the bee)', () => {
    renderToString(
      <LevelPlay
        level={makeWorldOnlyLevel({ carrier: true, carrierArt: { art: SECTOR_ADVENTURE_ART.bee, size: 76 } })}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    expect(traceCanvasProbe.current?.startArtEmptyHanded).toBeUndefined()
  })

  it('hands no empty-handed art on an ordinary level with no octopus', () => {
    renderToString(
      <LevelPlay level={makeLevel({ carrier: true })} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(traceCanvasProbe.current?.startArt).toBeUndefined()
    expect(traceCanvasProbe.current?.startArtEmptyHanded).toBeUndefined()
  })
})

// [the carrier repair, §7.2] The regression a carrier:true + kind:'free'
// level renders no carrier at all today — `startMarker` used to read
// `target.polyline[0]`, always `undefined` on a routeless level, so the
// carrier's own gate (`level.carrier && startMarker`) never opened. Written
// FIRST per design.md §7.2 and confirmed RED on the pre-fix tree (`target
// .polyline[0]` with no fallback).
function makeWaypointCarrierLevel(start: { x: number; y: number }): LevelConfig {
  return makeLevel({
    kind: 'free',
    surface: 'blank',
    paths: [],
    carrier: true,
    carrierArt: { art: SECTOR_ADVENTURE_ART.bee, size: 76 },
    waypoints: {
      start,
      stops: [{ x: 500, y: 265, radius: 110 }],
      stopArt: { dormant: SECTOR_ADVENTURE_ART.flowerDormant, lit: SECTOR_ADVENTURE_ART.flower },
      stopSize: 64,
      goal: { x: 750, y: 385, radius: 96 },
      goalArt: SECTOR_ADVENTURE_ART.honeycomb,
      goalSize: 96,
    },
  })
}

describe('LevelPlay carrier-presence regression (§7.2: carrier:true + kind:"free" with an authored start renders a carrier)', () => {
  it('reaches TraceCanvas with a defined carrier at the authored waypoints.start, and its own carrierArt', () => {
    const start = { x: 250, y: 400 }
    renderToString(
      <LevelPlay
        level={makeWaypointCarrierLevel(start)}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    expect(
      traceCanvasProbe.current?.carrier,
      'no carrier reached the canvas: a carrier:true + kind:"free" level rendered no carrier at all',
    ).toEqual(start)
    const art = traceCanvasProbe.current?.carrierArt as { href: string } | undefined
    expect(art?.href).toBe(SECTOR_ADVENTURE_ART.bee.href)
  })

  it('falls back to the hard-wired lens when the level declares no carrierArt of its own (byte-identical default)', () => {
    const start = { x: 250, y: 400 }
    renderToString(
      <LevelPlay
        level={makeLevel({
          kind: 'free',
          surface: 'blank',
          paths: [],
          carrier: true,
          waypoints: {
            start,
            stops: [{ x: 500, y: 265, radius: 110 }],
            stopArt: { dormant: SECTOR_ADVENTURE_ART.flowerDormant, lit: SECTOR_ADVENTURE_ART.flower },
            stopSize: 64,
            goal: { x: 750, y: 385, radius: 96 },
            goalArt: SECTOR_ADVENTURE_ART.honeycomb,
            goalSize: 96,
          },
        })}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    expect(traceCanvasProbe.current?.carrier).toEqual(start)
    // T29: this level is not `inWorld` (no `clue`, no `detectiveWorld`) — the
    // shipped default USED TO read `undefined` here, on the theory that the
    // hard-wired lens was only ever for the detective world. That theory is
    // exactly what let `duck-trail3`/`duck-trail4` regress (see
    // `LevelPlay.tsx`'s own `carrierArt` comment): the gate is now
    // `level.carrier` alone, so a `carrier: true` level gets the lupa
    // regardless of world membership, matching this test's own title.
    expect(traceCanvasProbe.current?.carrierArt).toEqual(CARRIER_LENS_ART)
  })

  it('bee1 (the real catalog level) renders the bee at its authored start, with its own carrierArt and no CARRIER_LENS_ART', () => {
    const bee1 = getLevel('bee1')
    renderToString(
      <LevelPlay level={bee1} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(traceCanvasProbe.current?.carrier).toEqual(bee1.waypoints!.start)
    const art = traceCanvasProbe.current?.carrierArt as { href: string } | undefined
    expect(art?.href).toBe(SECTOR_ADVENTURE_ART.bee.href)
    expect(art?.href).not.toBe(CARRIER_LENS_ART.href)
    // The waypoint layer's render projection reaches the canvas too.
    const waypoints = traceCanvasProbe.current?.waypoints as { art: unknown[] } | undefined
    expect(waypoints?.art).toHaveLength(bee1.waypoints!.stops.length + 1)
  })
})

describe('LevelPlay backdrop (duck-undulations-and-sector-backdrop design.md §3.4)', () => {
  it('duck-trail2 gets the lagoon backdrop, zero scattered ground, and the quiet colour as the page background', () => {
    const html = renderToString(
      <LevelPlay
        level={getLevel('duck-trail2')}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    expect(traceCanvasProbe.current?.ground, 'duck-trail2 must retire its scattered ground').toBeUndefined()
    const backdrop = traceCanvasProbe.current?.backdrop as { href: string; quiet: string } | undefined
    expect(backdrop?.href).toBe(SECTOR_BACKGROUND_ART.lagoon.href)
    expect(backdrop?.quiet).toBe('#80a2b9')
    expect(html).toContain('#80a2b9')
  })

  // T50: the registry's corridor treatments reach the canvas. T9 of the paper
  // world: the marker edge is a PNG's answer to a busy picture, so a paper scene
  // replaces it with the strip's own shadow (`scene.test.ts` holds the law it
  // answered), and the night dim still reaches a hedgehog level.
  it('hands the canvas the paper scene instead of the marker edge, and passes the dim through', () => {
    const shown = (id: string) => {
      renderToString(
        <LevelPlay level={getLevel(id)} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      return traceCanvasProbe.current?.backdrop as Record<string, unknown> | undefined
    }
    expect(shown('duck-trail2')).not.toHaveProperty('edge')
    expect(shown('duck-trail2')?.scene).toBeDefined()
    expect(shown('duck-trail2')).not.toHaveProperty('dim')
    expect(shown('hedgehog1')?.dim).toEqual({ color: '#12161f', opacity: 0.3 })
    expect(shown('hedgehog1')).not.toHaveProperty('edge')
    const turtle = shown('turtle1')
    expect(turtle).not.toHaveProperty('edge')
    expect(turtle).not.toHaveProperty('dim')
  })

  it('shows the round button art, not the pill, for the back button on a drawn place (T50, docs/23 D36)', () => {
    const html = renderToString(
      <LevelPlay level={getLevel('duck-trail2')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(html).toMatch(/class="cv-btn cv-btn-back cv-btn-art"[^>]*aria-label="Volver"/)
    expect(html).toContain('data-art="/art/ui-button-back.png"')
    expect(LAYOUT_CSS).toMatch(/\.cv-btn\.cv-btn-art \{[^}]*border: none;[^}]*background: transparent;[^}]*\}/)
  })

  it("f2-agua2 now gets the lagoon backdrop and retires its scattered ground — the medusa levels joined the fish adventure (promised-animals P2)", () => {
    renderToString(
      <LevelPlay
        level={getLevel('f2-agua2')}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    expect(traceCanvasProbe.current?.ground, 'f2-agua2 must retire its scattered ground').toBeUndefined()
    const backdrop = traceCanvasProbe.current?.backdrop as { href: string; quiet: string } | undefined
    expect(backdrop?.href).toBe(SECTOR_BACKGROUND_ART.lagoon.href)
    expect(backdrop?.quiet).toBe('#80a2b9')
  })

  // Regression pair, named explicitly (design.md §3.2's `drawnPlace`):
  // `backdrop ⇒ inWorld` held for every level that shipped before this
  // change, so `drawnPlace` must evaluate the same as `inWorld`/`backdrop`
  // did separately for both — nothing about their rendering may move.
  it('duck-trail2 renders byte-identical to before this change (drawnPlace === inWorld for it)', () => {
    renderToString(
      <LevelPlay
        level={getLevel('duck-trail2')}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    expect(traceCanvasProbe.current?.inkOnly).toBe(true)
    expect(traceCanvasProbe.current?.directionArrow).toBeUndefined()
    const startArt = traceCanvasProbe.current?.startArt as { href: string } | undefined
    expect(startArt?.href).toBe(OCTOPUS_ART.href)
  })

  it("f2-agua2 renders byte-identical to before this change (drawnPlace === inWorld for it, no backdrop)", () => {
    renderToString(
      <LevelPlay
        level={getLevel('f2-agua2')}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    expect(traceCanvasProbe.current?.inkOnly).toBe(true)
    expect(traceCanvasProbe.current?.directionArrow).toBeUndefined()
    const startArt = traceCanvasProbe.current?.startArt as { href: string } | undefined
    expect(startArt?.href).toBe(OCTOPUS_ART.href)
  })
})

describe('LevelPlay — sheep-hill3 stands the octopus without a direction arrow (design.md §3.2, row C)', () => {
  it('drawnPlace is true from the backdrop alone (this level is not inDetectiveWorld)', () => {
    renderToString(
      <LevelPlay
        level={getLevel('sheep-hill3')}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    const startArt = traceCanvasProbe.current?.startArt as { href: string } | undefined
    expect(startArt?.href).toBe(OCTOPUS_ART.href)
    expect(traceCanvasProbe.current?.directionArrow).toBeUndefined()
    expect(traceCanvasProbe.current?.inkOnly).toBe(true)
    // A backdrop retires the scattered ground entirely — zero GROUND_GRASS/
    // GROUND_MUD marks, not merely an empty array.
    expect(traceCanvasProbe.current?.ground).toBeUndefined()
  })

  it('passes vertexArt with 4 points before any attempt: 3 apexes plus the final item (T17 follow-up: sheep-hill3 authors `collect`, not `vertexArt` — the collect-driven layer stands a sheep at every un-collected item, peaks AND the route\'s end alike)', () => {
    renderToString(
      <LevelPlay
        level={getLevel('sheep-hill3')}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    const vertexArt = traceCanvasProbe.current?.vertexArt as
      | { href: string; at: readonly { x: number; y: number }[] }
      | undefined
    expect(vertexArt).toBeDefined()
    expect(vertexArt!.at).toHaveLength(4)
    expect(vertexArt!.href).toBe('/art/sector-sheep.png')
    // No departing layer at all before anything has been collected.
    expect(traceCanvasProbe.current?.vertexArtDeparting).toBeUndefined()
  })
})

describe('LevelPlay icon controls keep an accessible name (C1 removes visible text, not names)', () => {
  it('names every icon-only control on a detective trail', () => {
    const html = renderToString(
      <LevelPlay
        level={makeDetectiveLevel({ demo: true })}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    // The child sees glyphs; a screen reader still hears a named control.
    // aria-label is not visible text, so stripping the labels would have been
    // an accessibility regression, not compliance with the brief.
    //
    // T7 (prewriting-stage-completion): "Borrar"/"Siguiente" are gone from a
    // drawn place — the repeat button was removed outright (a fresh touch
    // after a failed attempt clears the sheet itself, see `LevelPlay.tsx`'s
    // `clearOnFailedRetryRef`) and "Siguiente" is now an automatic advance
    // (the `celebrating` effect calling the same `onNext`), not a button —
    // so there is no control left to name for either word.
    for (const name of ['Volver', 'Ver de nuevo']) {
      expect(html, `icon control missing its accessible name: ${name}`).toContain(
        `aria-label="${name}"`,
      )
    }
    // And neither is on screen as text, nor as a leftover accessible name.
    expect(textOf(html)).not.toContain('Borrar')
    expect(textOf(html)).not.toContain('Siguiente')
    expect(html).not.toContain('aria-label="Borrar"')
    expect(html).not.toContain('aria-label="Siguiente"')
  })

  it('names every icon-only control on a world-only level too, with no PISTAS-related label leaking in', () => {
    const html = renderToString(
      <LevelPlay
        level={makeWorldOnlyLevel({ demo: true })}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    // T7: same repeat/auto-advance removal as the detective-trail case above.
    for (const name of ['Volver', 'Ver de nuevo']) {
      expect(html, `icon control missing its accessible name: ${name}`).toContain(
        `aria-label="${name}"`,
      )
    }
    expect(textOf(html)).not.toContain('Borrar')
    expect(textOf(html)).not.toContain('Siguiente')
    expect(html).not.toContain('aria-label="Borrar"')
    expect(html).not.toContain('aria-label="Siguiente"')
  })

  it('leaves a non-detective level naming its controls by their visible text', () => {
    const html = renderToString(
      <LevelPlay
        level={makeLevel({ demo: true })}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    // A redundant aria-label on a text button would double-announce it.
    expect(html).not.toContain('aria-label="Borrar"')
    expect(textOf(html)).toContain('Borrar')
  })
})

// The old PISTAS rail presence describe block is replaced by this one
// (adventure-flow-and-map-guidance T6, docs/18 §4.3-§4.4): the rail's ROLE
// inside LevelPlay is now `detective/TrailProgressBar.tsx`, driven by the
// `progress` prop (`zoo/progress.ts`'s `adventureProgress`) rather than by
// `isCase` alone. `detective/PistasRail.tsx` itself is untouched and keeps
// its own test file for the hen's unrelated deduction-screen case summary.
describe('LevelPlay adventure progress bar (adventure-flow-and-map-guidance T6)', () => {
  it('renders no bar for an ordinary level, a world-only level, or a case level with no ADVENTURES row of its own (no `progress` prop reaches any of them)', () => {
    for (const level of [makeLevel(), makeWorldOnlyLevel(), makeDetectiveLevel()]) {
      const html = renderToString(
        <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      // LAYOUT_CSS's own <style> tag always carries the .pistas-bar SELECTOR
      // (it is a static string), so the negative check has to read the body
      // only — the same trap the sign/pill tests above already avoid.
      const body = html.replace(/<style>[\s\S]*?<\/style>/, '')
      expect(body, level.id).not.toContain('pistas-bar')
    }
  })

  it('renders no bar even for a real adventure level when the caller passes no progress (every pre-T6 caller keeps working)', () => {
    const html = renderToString(
      <LevelPlay level={getLevel('duck-trail1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const body = html.replace(/<style>[\s\S]*?<\/style>/, '')
    expect(body).not.toContain('pistas-bar')
  })

  it('a mid-adventure duck trail shows earned clue art for a filed level and drained for the current one, in play order', () => {
    // [T21] `duck-trail1`/`duck-trail2` are now the case's own two RULING
    // clues (`puddle`/`duckFeather` since T43); `duck-trail3`/`duck-trail4` were
    // repurposed to `collect` (the duck family) and carry no clue any more,
    // so their sockets show nothing (empty, unfiled, no clue — the same
    // contract the turtle/star test below covers generically).
    const progress = adventureProgress('duck-trail2', filedRecords(['duck-trail1']))!
    const html = renderToString(
      <LevelPlay
        level={getLevel('duck-trail2')}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
        progress={progress}
      />,
    )
    expect(html).toContain('class="pistas-bar"')
    expect(html).toContain(CLUE_ART.puddle.art.earned.href) // duck-trail1, filed
    expect(html).not.toContain(CLUE_ART.puddle.art.drained.href)
    expect(html).toContain(CLUE_ART.duckFeather.art.drained.href) // duck-trail2, current, unfiled
    expect(html).not.toContain(CLUE_ART.duckFeather.art.earned.href)
  })

  it('marks the level actually being played as current, and gives the bar one accessible name counting filed slots', () => {
    const progress = adventureProgress('duck-trail2', filedRecords(['duck-trail1']))!
    const html = renderToString(
      <LevelPlay
        level={getLevel('duck-trail2')}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
        progress={progress}
      />,
    )
    expect(html).toContain('pistas-slot-shell-current')
    // [T21] Not "...hacia el pato...": the duck adventure is deduction-gated
    // (`zoo/adventures.ts`), so `adventureProgress` withholds `animal` for
    // it and `accessibleTrailName` drops the "hacia X" clause entirely — the
    // accessible name is exactly as much a spoiler surface as the picture.
    // T40: six duck levels now (four pistas, two collect).
    expect(html).toContain('aria-label="Camino: 1 de 6"')
  })

  it('shows the animal as a dark silhouette until rescued, then in colour (hedgehog: a real adventure with no deduction gate)', () => {
    // [T21] This used to be the duck; the duck adventure now declares a
    // `deduction` gate (`zoo/adventures.ts`) and `adventureProgress`
    // withholds its `animal` on purpose (`zoo/progress.ts`'s own header),
    // so `TrailProgressBar` never draws an end-cap for it any more — see the
    // dedicated `resolveNextAction`/`Deduction` routing tests instead.
    // [T28] This fixture then moved to turtle, and now moves again: T28
    // (`odd/tasks/prewriting-stage-completion.md`) authors `collect` on
    // every `turtle1..4` level, so `LevelPlay` now renders `CollectBar`
    // (this exact level's own item sockets) instead of `TrailProgressBar`'s
    // adventure-wide animal end-cap in that slot — see the `CollectBar`
    // describe block below for turtle's own current coverage. Hedgehog is a
    // plain, clue-less, collect-less multi-level adventure with no
    // deduction gate on its own row, the same substitution this test has
    // needed twice now.
    const midway = adventureProgress('hedgehog2', filedRecords(['hedgehog1']))!
    const html = renderToString(
      <LevelPlay level={getLevel('hedgehog2')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} progress={midway} />,
    )
    const body = html.replace(/<style>[\s\S]*?<\/style>/, '')
    expect(body).toContain('data-puppet="erizo"')
    expect(body).toContain('class="pistas-animal"')
    expect(body).not.toContain('pistas-animal-rescued')

    const rescued = adventureProgress(
      'hedgehog4',
      filedRecords(['hedgehog1', 'hedgehog2', 'hedgehog3', 'hedgehog4']),
    )!
    const rescuedHtml = renderToString(
      <LevelPlay level={getLevel('hedgehog4')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} progress={rescued} />,
    )
    expect(rescuedHtml.replace(/<style>[\s\S]*?<\/style>/, '')).toContain('class="pistas-animal pistas-animal-rescued"')
  })

  // T34 (odd/tasks/prewriting-stage-completion.md): the snake's own art
  // (`vibora`, aspect ~4.32:1) rendered the end-cap at ~199px wide with the
  // old plain height-only sizing — more than four slots' worth of
  // horizontal space for one icon, breaking the bar's rhythm. `snake`
  // (`zoo/adventures.ts`) is a plain, deduction-less, collect-less
  // multi-level adventure, the same shape hedgehog's own fixture above uses,
  // so `TrailProgressBar` draws its real end-cap here.
  it("caps the snake silhouette's rendered width to the bar's own rhythm, unlike every other shipped animal (T34)", () => {
    const midway = adventureProgress('snake2', filedRecords(['snake1']))!
    const html = renderToString(
      <LevelPlay level={getLevel('snake2')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} progress={midway} />,
    )
    const body = html.replace(/<style>[\s\S]*?<\/style>/, '')
    const img = body.match(/<span class="pistas-animal">\s*<svg[^>]*>/)?.[0] ?? ''
    expect(body).toContain('data-puppet="vibora"')
    const width = Number(img.match(/width:([\d.]+)px/)?.[1] ?? NaN)
    const height = Number(img.match(/height:([\d.]+)px/)?.[1] ?? NaN)
    expect(width).toBeLessThanOrEqual(ANIMAL_MAX_WIDTH + 1e-6)
    // Never distorted: the rendered box keeps the art's own real aspect ratio.
    expect(width / height).toBeCloseTo(ZOO_ANIMAL_ART.vibora.w / ZOO_ANIMAL_ART.vibora.h, 3)
  })

  // T34: the bar used to have no shared background at all — a socket's own
  // translucent white rect and the bare silhouette img both let a busy
  // backdrop show through, especially at 844x390. This asserts the actual
  // ON-BACKDROP contrast (a real luma gap), not just that some CSS property
  // changed — the same discipline RevealLayer.test.tsx's own T34 puddle test
  // uses for its colour claim.
  it('puts the bar on an opaque wooden board, and every mark clears the 55-luma law against the socket it sits in (T34)', () => {
    expect(LAYOUT_CSS).toMatch(/\.pistas-bar\s*\{\s*position:\s*absolute;[^}]*background:\s*#e9c58c;/)
    expect(LAYOUT_CSS).toMatch(/\.pistas-bar\s*\{[^}]*border:\s*3px solid #c98a4a;/)
    // A pending clue (CLUE_DRAINED) in its hollow, and the earned-star gold
    // (TrailProgressBar.tsx's own private STAR_COLOR, mirrored here the same
    // way CollectBar.tsx already mirrors it as EARNED_COLOR) both clear
    // docs/09's own legibility law against what is right behind them.
    const STAR_COLOR = '#e0a92e'
    expect(Math.abs(luma(SOCKET_HOLLOW) - luma(CLUE_DRAINED))).toBeGreaterThanOrEqual(55)
    expect(Math.abs(luma(SHEET_PAPER) - luma(STAR_COLOR))).toBeGreaterThanOrEqual(55)
  })

  it('leaves an animal-less adventure (night) with no end-cap at all', () => {
    const progress = adventureProgress('night2', {})!
    expect(progress.animal).toBeUndefined()
    const html = renderToString(
      <LevelPlay level={getLevel('night2')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} progress={progress} />,
    )
    expect(html.replace(/<style>[\s\S]*?<\/style>/, '')).not.toContain('pistas-animal')
  })

  it('shows a star for a filed level with no clue art yet (hedgehog), and an empty socket while unfiled — never a dim placeholder star', () => {
    // T17 moved this fixture from sheep-hill2/sheep-hill1 to turtle2/turtle1;
    // T28 then moved turtle itself onto `collect` (`CollectBar` instead of
    // `TrailProgressBar` in this exact slot — see the `CollectBar` describe
    // block below for turtle's own coverage). Hedgehog is a plain,
    // clue-less, collect-less multi-level adventure untouched by either
    // task, so it is what this test's own ORIGINAL intent (the
    // star/empty-socket contract on `TrailProgressBar` itself) actually
    // needs.
    const progress = adventureProgress('hedgehog2', filedRecords(['hedgehog1']))!
    const html = renderToString(
      <LevelPlay level={getLevel('hedgehog2')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} progress={progress} />,
    )
    // hedgehog1 (filed, no clue) earns exactly one star image; hedgehog2
    // (current, unfiled, no clue) gets no image in its own socket at all.
    expect(html.split(ZOO_STAR_ART.href).length - 1).toBe(1)
  })

  it('keeps the flight/store-pop/spark animations reusable from the old rail, with a reduced-motion fallback', () => {
    expect(LAYOUT_CSS).toContain('@media (prefers-reduced-motion: reduce)')
    expect(LAYOUT_CSS).toContain('.pistas-flight { display: none; }')
    expect(LAYOUT_CSS).toContain('pistas-fly-home')
    expect(LAYOUT_CSS).toContain('pistas-store-pop')
    expect(LAYOUT_CSS).toContain('pistas-slot-spark')
  })

  it('centres the bar absolutely inside .cv-head, costing that row no height, and hides nothing extra in narrow portrait (the bar is tiny, unlike the old full-width word)', () => {
    // T6 (orchestrator brief, restating T3/T5's own lesson): a bar in its own
    // row cost .cv-sheet ~84px of height. This one is absolutely positioned
    // and centred, the same technique the enclosure sign (T5) already uses.
    expect(LAYOUT_CSS).toMatch(/\.pistas-bar\s*\{\s*position:\s*absolute;/)
    expect(LAYOUT_CSS).toContain('.cv-top > .cv-head-wide { flex: 1 1 auto; }')
  })
})

describe('shouldFileClue (spec: detective-mode "Trail Completion Lamp and Rail Filing")', () => {
  it('files when the level is a detective trail and the run REACHED THE END (scenario "Finishing a trail lights the lamp and files the clue")', () => {
    expect(shouldFileClue(true, true)).toBe(true)
  })

  it('refuses to file when the run did not reach the end, whatever the marks did (scenario "Filing is refused mid-trace")', () => {
    // The signature still deliberately carries no `lit`/marks argument at
    // all: every mark earned is not, and never was, part of this decision.
    // What changed is the OTHER input — it used to be `evaluateLevel`'s
    // three-pillar `approved` and is now arc progress along the route.
    expect(shouldFileClue(true, false)).toBe(false)
  })

  it('never files on a level with no clue trail, even having reached the end', () => {
    expect(shouldFileClue(false, true)).toBe(false)
  })

  it('takes exactly two arguments, neither of them a clue state — filing can never be decided by the rewards it hands out', () => {
    // The arity IS the guarantee here (same reasoning as `reachedTrailEnd`'s
    // own test in `detective/clues.test.ts`): there is no third parameter a
    // future caller could quietly start passing `clueState` into.
    expect(shouldFileClue.length).toBe(2)
  })
})

describe('LevelPlay onFrame/onRelease wiring (integration, SSR probe)', () => {
  it('onRelease evaluates the real attempt and calls onAttempt through (proves the filing branch executes in the real closure)', () => {
    const level = makeDetectiveLevel()
    const onAttempt = vi.fn<(a: LevelAttempt) => void>()
    renderToString(
      <LevelPlay
        level={level}
        record={EMPTY_RECORD}
        onAttempt={onAttempt}
        onNext={noop}
        onBack={noop}
      />,
    )
    const props = traceCanvasProbe.current
    expect(props).not.toBeNull()
    const onRelease = props?.onRelease as (
      points: TracePoint[],
      pointerType: string,
      all: TracePoint[][],
    ) => void
    expect(typeof onRelease).toBe('function')

    // Rules on `makeLevel` set minAccuracy/minFluency to 0, so ANY stroke
    // with at least two points is approved by construction — the point of
    // this test is that the wiring RUNS, not the scoring itself (which
    // `evaluateLevel`'s own suite already covers).
    const stroke: TracePoint[] = [
      { x: 100, y: 300 },
      { x: 500, y: 300 },
      { x: 900, y: 300 },
    ]
    onRelease(stroke, 'touch', [stroke])

    expect(onAttempt).toHaveBeenCalledTimes(1)
    expect(onAttempt.mock.calls[0][0].approved).toBe(true)
  })

  it('onFrame runs the clue-tick branch without throwing for a detective trail', () => {
    const level = makeDetectiveLevel()
    renderToString(
      <LevelPlay
        level={level}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    const props = traceCanvasProbe.current
    const onFrame = props?.onFrame as (
      points: TracePoint[],
      drawing: boolean,
      timeMs: number,
    ) => void
    expect(typeof onFrame).toBe('function')

    // First sample past the ~30 Hz throttle (`OFF_PATH_PERIOD_MS = 33`),
    // near the middle clue mark on the straight test path.
    expect(() => onFrame([{ x: 500, y: 300 }], true, 200)).not.toThrow()
    // Finger up: the frame handler's early-return branch.
    expect(() => onFrame([], false, 300)).not.toThrow()
  })

  it.each(['duck-trail2', 'night2', 'f2-agua2'] as const)(
    "%s: multiCorridorTick's wiring runs on-corridor and off-corridor samples without throwing (single-route wall feedback byte-identical, corridorTrack.test.ts proves the numbers)",
    (id) => {
      const level = getLevel(id)
      const target = buildLevelTarget(level)
      renderToString(
        <LevelPlay
          level={level}
          record={EMPTY_RECORD}
          onAttempt={noop}
          onNext={noop}
          onBack={noop}
        />,
      )
      const onFrame = traceCanvasProbe.current?.onFrame as (
        points: TracePoint[],
        drawing: boolean,
        timeMs: number,
      ) => void
      expect(typeof onFrame).toBe('function')

      // `night2` is a reveal (`kind: 'free'`) level with no route at all —
      // its own `onFrame` branch returns before ever reaching
      // `multiCorridorTick`, which is exactly the "unaffected" case this
      // test proves alongside the two route-bearing levels.
      const mid = target.polyline[Math.floor(target.polyline.length / 2)] ?? { x: 500, y: 300 }
      // A sample ON the route, well past the ~30 Hz throttle.
      expect(() => onFrame([mid], true, 200)).not.toThrow()
      // A sample far off it — the same corridor half-width times 10, always
      // outside any shipped level's corridor.
      const half = (target.corridorWidth || 60) / 2
      expect(() =>
        onFrame([{ x: mid.x + half * 10, y: mid.y + half * 10 }], true, 400),
      ).not.toThrow()
    },
  )

  it('an arrange-bearing level with isArranged false suppresses ink and blocks completion on release (object-arrange spec)', () => {
    const onAttempt = vi.fn<(a: LevelAttempt) => void>()
    const level = makeLevel({
      arrange: { from: [{ x: 150, y: 500 }], snapRadius: 50 },
      artCorridor: [
        {
          art: SECTOR_ADVENTURE_ART.snakeMedium,
          spine: 'snakeMedium',
          span: 200,
          at: { x: 500, y: 300 },
        },
      ],
    })
    renderToString(
      <LevelPlay
        level={level}
        record={EMPTY_RECORD}
        onAttempt={onAttempt}
        onNext={noop}
        onBack={noop}
      />,
    )
    const props = traceCanvasProbe.current
    // Nothing is placed yet — the arrange phase is open from the first
    // render, and TraceCanvas is told to suppress ink.
    expect(props?.inkHidden).toBe(true)

    const onRelease = props?.onRelease as (
      points: TracePoint[],
      pointerType: string,
      all: TracePoint[][],
    ) => void
    const stroke: TracePoint[] = [
      { x: 100, y: 300 },
      { x: 900, y: 300 },
    ]
    onRelease(stroke, 'touch', [stroke])
    expect(onAttempt).not.toHaveBeenCalled()
  })

  it('an arrange-bearing level with isArranged already true (zero pieces) resumes tracing and scoring exactly as a no-arrange level', () => {
    const onAttempt = vi.fn<(a: LevelAttempt) => void>()
    const level = makeLevel({
      arrange: { from: [], snapRadius: 50 },
      artCorridor: [],
      rules: { mustBeContinuous: false, enforceOrder: false, minFluency: 0, minAccuracy: 0 },
    })
    renderToString(
      <LevelPlay
        level={level}
        record={EMPTY_RECORD}
        onAttempt={onAttempt}
        onNext={noop}
        onBack={noop}
      />,
    )
    const props = traceCanvasProbe.current
    // Vacuously arranged (no pieces to place): the gate never opens.
    expect(props?.inkHidden).toBe(false)

    const onRelease = props?.onRelease as (
      points: TracePoint[],
      pointerType: string,
      all: TracePoint[][],
    ) => void
    const stroke: TracePoint[] = [
      { x: 100, y: 300 },
      { x: 900, y: 300 },
    ]
    onRelease(stroke, 'touch', [stroke])
    expect(onAttempt).toHaveBeenCalledTimes(1)
    expect(onAttempt.mock.calls[0][0].approved).toBe(true)
  })

  describe('T20 (docs/19 §3.1): the snake colour-follows-the-finger mechanic', () => {
    type SnakePiece = { href: string; colourHref?: string; progress?: number; next?: boolean }

    function renderSnake(id: 'snake1' | 'snake2' | 'snake3' | 'snake4') {
      renderToString(
        <LevelPlay
          level={getLevel(id)}
          record={EMPTY_RECORD}
          onAttempt={noop}
          onNext={noop}
          onBack={noop}
        />,
      )
    }

    function pieces(): readonly SnakePiece[] {
      return traceCanvasProbe.current?.artCorridor as readonly SnakePiece[]
    }

    it('starts every piece grey (href is the grey art) with a colourHref and zero progress, and marks only the first (smallest) as next', () => {
      renderSnake('snake1')
      const p = pieces()
      expect(p.length).toBe(3)
      for (const piece of p) {
        expect(piece.href).toMatch(/-grey\.png$/)
        expect(piece.colourHref).toBeDefined()
        expect(piece.colourHref).not.toMatch(/-grey\.png$/)
        expect(piece.progress).toBe(0)
      }
      expect(p[0].next).toBe(true)
      expect(p[1].next).toBe(false)
      expect(p[2].next).toBe(false)
    })

    it('a non-snake level (no greyArt on any piece) never gets colourHref/progress/next at all — plain pieces, byte-identical to before this task', () => {
      // snake2..4 used to `arrange` their pieces; this task drops that, but
      // the render contract for a plain (non-snake) art-corridor level is
      // proven directly against a synthetic fixture with no `greyArt`.
      const level = makeLevel({
        artCorridor: [
          { art: SECTOR_ADVENTURE_ART.snakeMedium, spine: 'snakeMedium', span: 200, at: { x: 500, y: 300 } },
        ],
        paths: ['M300,300 L700,300'],
      })
      renderToString(
        <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      const p = pieces()
      expect(p.length).toBe(1)
      expect(p[0].href).toBe(SECTOR_ADVENTURE_ART.snakeMedium.href)
      expect(p[0].colourHref).toBeUndefined()
      expect(p[0].progress).toBeUndefined()
      expect(p[0].next).toBeUndefined()
    })

    // This repo's SSR-only harness cannot drive a live finger or observe a
    // post-`renderToString` state update (state dispatches after a
    // completed `renderToString` call are no-ops on the server — see e.g.
    // the collect-along-the-path describe block's own header comment below).
    // The actual reveal/fade MATH is exhaustively covered directly against
    // the pure module in `screen/snakeColour.test.ts` (advance, freeze on
    // done, fade-and-restart on leaving, `nextWakingIndex`); this test only
    // proves `onFrame` is really WIRED to call it, the same "runs without
    // throwing" contract the `multiCorridorTick` wiring test above already
    // uses for the identical harness limitation.
    it('onFrame is wired to the colour tick: on-corridor and off-corridor samples both run without throwing, on every snake level', () => {
      for (const id of ['snake1', 'snake2', 'snake3', 'snake4'] as const) {
        renderSnake(id)
        const level = getLevel(id)
        const target = buildLevelTarget(level)
        const onFrame = traceCanvasProbe.current?.onFrame as (
          points: TracePoint[],
          drawing: boolean,
          timeMs: number,
        ) => void
        const mid = target.routes[0].polyline[Math.floor(target.routes[0].polyline.length / 2)]
        expect(() => onFrame([mid], true, 1000), id).not.toThrow()
        expect(() => onFrame([{ x: mid.x + 1000, y: mid.y + 1000 }], true, 1100), id).not.toThrow()
        // Finger up: the fade-while-lifted branch.
        expect(() => onFrame([], false, 1200), id).not.toThrow()
      }
    })

    // `?debug=vibora:<k>` (`canvas/devMode.ts`) is what makes "a piece is
    // already fully coloured, and the pulse moved to the next one" a single-
    // render observation, the same reason `?debug=juntado:<k>`/`espinas:<k>`
    // exist for their own mechanics.
    function renderSnakeWithSearch(id: 'snake1' | 'snake2' | 'snake3' | 'snake4', search: string) {
      vi.stubGlobal('window', { location: { search } })
      try {
        renderToString(
          <LevelPlay
            level={getLevel(id)}
            record={EMPTY_RECORD}
            onAttempt={noop}
            onNext={noop}
            onBack={noop}
          />,
        )
        return pieces()
      } finally {
        vi.unstubAllGlobals()
      }
    }

    it('`?debug=vibora:1` shows the smallest snake already fully coloured and moves the "next" pulse to the medium one — the rest stay grey and untouched', () => {
      const before = renderSnakeWithSearch('snake1', '')
      expect(before[0].next).toBe(true)

      const seeded = renderSnakeWithSearch('snake1', '?debug=vibora:1')
      // `progress: 1` fully windows the colour image over the grey base
      // (`canvas/ArtCorridorLayer.tsx`'s reveal width equals the whole box)
      // — `href` itself stays the grey image always; it is `colourHref` at
      // full width that makes a done piece READ as fully coloured.
      expect(seeded[0].progress).toBe(1)
      expect(seeded[0].href).toMatch(/-grey\.png$/)
      expect(seeded[0].colourHref).not.toMatch(/-grey\.png$/)
      expect(seeded[0].next).toBe(false)
      expect(seeded[1].progress).toBe(0)
      expect(seeded[1].next).toBe(true)
      expect(seeded[2].progress).toBe(0)
      expect(seeded[2].next).toBe(false)
    })

    it('`?debug=vibora:3` (every piece) leaves nothing marked "next" — the whole snake family is restored', () => {
      const seeded = renderSnakeWithSearch('snake4', '?debug=vibora:3')
      for (const p of seeded) {
        expect(p.progress).toBe(1)
        expect(p.next).toBe(false)
      }
    })
  })

  it('passes a `clues` prop with the trail\'s marks to TraceCanvas, absent on an ordinary level', () => {
    const detective = makeDetectiveLevel()
    renderToString(
      <LevelPlay
        level={detective}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    const detectiveClues = traceCanvasProbe.current?.clues as { marks: unknown[] } | undefined
    expect(detectiveClues?.marks.length).toBe(3)

    renderToString(
      <LevelPlay
        level={makeLevel()}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    expect(traceCanvasProbe.current?.clues).toBeUndefined()

    // A world-only level (no clue) also gets no `clues` prop — the field
    // reads `clueDef` directly and is untouched by the world/case split.
    renderToString(
      <LevelPlay
        level={makeWorldOnlyLevel()}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    expect(traceCanvasProbe.current?.clues).toBeUndefined()
  })

  // T40 (`odd/tasks/prewriting-stage-completion.md`: "quiero que haya una
  // [pista] por nivel"). Every duck pistas level draws ONE clue picture along
  // its whole trail — T29's alternating second kind is gone.
  it.each([
    ['duck-trail1', 'puddle'],
    ['duck-trail5', 'seeds'],
    ['duck-trail2', 'duckFeather'],
    ['duck-trail6', 'webfoot'],
  ] as const)('%s draws only %s marks, drained before any attempt', (id, kind) => {
    renderToString(
      <LevelPlay level={getLevel(id)} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const clues = traceCanvasProbe.current?.clues as
      | { marks: readonly { href: string }[] }
      | undefined
    expect(clues?.marks.length).toBeGreaterThan(1)
    // [T48] One kind, drawn in its three variations in sequence (`docs/23`
    // §7.1): mark `i` is variation `i mod 3`, drained.
    expect(clues!.marks.map((m) => m.href)).toEqual(clues!.marks.map((_, i) => clueArtAt(kind, i).drained.href))
    expect(new Set(clues!.marks.map((m) => m.href)).size).toBe(Math.min(3, clues!.marks.length))
  })

  // T48 follow-up: the scales and the wool read as specks at the shared
  // mark size, so their kinds draw bigger — and still fit their corridor.
  it.each([
    ['f2-agua2', 'scale'],
    ['sheep-lana', 'wool'],
  ] as const)('%s draws its %s marks at the kind\'s own size, inside the corridor', (id, kind) => {
    const level = getLevel(id)
    renderToString(<LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />)
    const clues = traceCanvasProbe.current?.clues as { marks: readonly { size: number }[] } | undefined
    expect(clues?.marks.length).toBeGreaterThan(0)
    for (const mark of clues!.marks) {
      expect(mark.size).toBeCloseTo(CLUE_MARK_SIZE * CLUE_ART[kind].markScale!, 6)
      expect(mark.size).toBeLessThan(level.corridorWidth)
    }
  })

  it('passes `ground` only on a detective trail, and memoises one field per route', () => {
    type Layer = { marks: unknown[]; art: unknown[] }
    const render = (level: LevelConfig): unknown => {
      renderToString(
        <LevelPlay
          level={level}
          record={EMPTY_RECORD}
          onAttempt={noop}
          onNext={noop}
          onBack={noop}
        />,
      )
      return traceCanvasProbe.current?.ground
    }

    const ground = render(makeDetectiveLevel()) as { grass: Layer; mud: Layer } | undefined
    expect(ground?.grass.marks.length).toBeGreaterThan(20)
    expect(ground?.mud.marks.length).toBeGreaterThan(3)
    expect(ground?.grass.art.length).toBe(12)
    expect(ground?.mud.art.length).toBe(8)

    // Deterministic: the same trail scatters the same field every time, so the
    // ground never crawls between renders.
    expect(render(makeDetectiveLevel())).toEqual(ground)

    // An ordinary level -- and the six phase-1 mazes that are not trails --
    // render exactly the surface they always did.
    expect(render(makeLevel())).toBeUndefined()

    // A world-only level also gets the ground — `inDetectiveWorld`, not
    // `isCaseTrail`, is the ground's real gate (design.md §1).
    const worldGround = render(makeWorldOnlyLevel()) as { grass: Layer; mud: Layer } | undefined
    expect(worldGround?.grass.marks.length).toBeGreaterThan(20)
    expect(worldGround?.mud.marks.length).toBeGreaterThan(3)
  })
})

describe('LevelPlay collect-along-the-path wiring (T17, docs/19 §2.2/§3.4)', () => {
  it('sheep-hill1 shows CollectBar (not TrailProgressBar) with every item un-collected before any attempt, and no pillar/coach section at all', () => {
    const level = getLevel('sheep-hill1')
    const html = renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    // sheep-hill1 has 2 peaks + 1 end item = 3 sockets, all empty.
    expect(html.split('data-filed="true"').length - 1).toBe(0)
    expect(html.split('data-filed="false"').length - 1).toBe(3)
    // No "Resultado del intento" pillar/coach section at all (T17: a
    // collect level's pass/fail is not decided by those pillars, so
    // showing them — or a possible fail state — would contradict `docs/01`
    // "no failure feedback").
    expect(html).not.toContain('aria-label="Resultado del intento"')
  })

  // Render test (orchestrator follow-up): this repo's SSR-only harness
  // cannot drive a live finger or observe a post-`renderToString` state
  // update (state dispatches after a completed `renderToString` call are
  // no-ops on the server — this file's own header), so `?debug=juntado:<k>`
  // (`canvas/devMode.ts`'s `collectDebugCount`, the SAME screenshot-seeding
  // convention `?debug=espinas:<k>`/`?debug=estela:<k>` already use) is what
  // makes "item 0's picture is absent from the path" observable from a
  // single render, exactly like those two flags already do for their own
  // mechanics.
  function renderWithSearch(levelId: string, search: string) {
    vi.stubGlobal('window', { location: { search } })
    try {
      renderToString(
        <LevelPlay level={getLevel(levelId)} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      return traceCanvasProbe.current
    } finally {
      vi.unstubAllGlobals()
    }
  }

  it.each(['sheep-hill1', 'llama-peak1'] as const)(
    "%s: after collecting item 0, its picture is absent from the path while every other item's picture is still standing — orchestrator follow-up: a sheep must not keep standing on a peak whose item was just collected",
    (id) => {
      const before = renderWithSearch(id, '')?.vertexArt as
        | { href: string; at: readonly { x: number; y: number }[] }
        | undefined
      const totalItems = before!.at.length
      const firstItem = before!.at[0]

      const after = renderWithSearch(id, '?debug=juntado:1')
      const steady = after?.vertexArt as { href: string; at: readonly { x: number; y: number }[] } | undefined

      // Item 0's own picture is ABSENT from the path...
      expect(steady?.at, id).toHaveLength(totalItems - 1)
      expect(steady?.at.some((p) => p.x === firstItem.x && p.y === firstItem.y), id).toBe(false)
      // ...while every OTHER item is still present, untouched.
      expect(steady?.at, id).toEqual(before!.at.slice(1))
    },
  )

  // The departing/hop layer is populated only by a LIVE collection event
  // during `onFrame` (see the onFrame wiring below) — `?debug=juntado:<k>`
  // deliberately seeds the STEADY fold alone, the same way `?debug=
  // espinas:<k>` marks anchors "filled" without replaying their own pop
  // animation. So this level covers "absent from the path"; the onFrame
  // wiring tests below cover "collection is detected and overrides
  // approval" — between the two, nothing here needs a live timer.
  it.each(['sheep-hill1', 'llama-peak1'] as const)(
    '%s: collecting EVERY item leaves no steady picture standing at all',
    (id) => {
      const total = (renderWithSearch(id, '')?.vertexArt as { at: readonly unknown[] } | undefined)!.at.length
      const after = renderWithSearch(id, `?debug=juntado:${total}`)
      expect(after?.vertexArt, id).toBeUndefined()
    },
  )

  it("collecting only PART of the route still refuses approval on release, even with a full, accurate stroke: collection gates passing, not evaluateLevel's own pillars", () => {
    const level = getLevel('sheep-hill1')
    const target = buildLevelTarget(level)
    const onAttempt = vi.fn<(a: LevelAttempt) => void>()
    renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={onAttempt} onNext={noop} onBack={noop} />,
    )
    const props = traceCanvasProbe.current
    const onFrame = props?.onFrame as (points: TracePoint[], drawing: boolean, timeMs: number) => void
    const onRelease = props?.onRelease as (
      points: TracePoint[],
      pointerType: string,
      all: TracePoint[][],
    ) => void
    // One sample near the START of the route only — collects at most the
    // first item, never the last (the end-of-route item).
    onFrame([target.polyline[1]], true, 200)
    // A full, accurate stroke tracing the WHOLE route — `evaluateLevel`
    // itself would approve this by construction (a maze corridor at 0
    // minFluency), which is exactly why this is the decoupling proof.
    const stroke: TracePoint[] = target.polyline.map((p) => ({ x: p.x, y: p.y }))
    onRelease(stroke, 'touch', [stroke])
    expect(onAttempt).toHaveBeenCalledTimes(1)
    const result = onAttempt.mock.calls[0][0]
    expect(result.approved).toBe(false)
    expect(result.failedPillar).toBeNull()
  })

  it('collecting every item (the finger reaching the very end of the route) approves on release, regardless of the stroke passed to onRelease', () => {
    const level = getLevel('sheep-hill1')
    const target = buildLevelTarget(level)
    const onAttempt = vi.fn<(a: LevelAttempt) => void>()
    renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={onAttempt} onNext={noop} onBack={noop} />,
    )
    const props = traceCanvasProbe.current
    const onFrame = props?.onFrame as (points: TracePoint[], drawing: boolean, timeMs: number) => void
    const onRelease = props?.onRelease as (
      points: TracePoint[],
      pointerType: string,
      all: TracePoint[][],
    ) => void
    // Walk the whole route, in order, well past the ~30Hz throttle each
    // time — the same convention the pre-existing wiring tests above use.
    let t = 200
    for (const p of target.polyline) {
      onFrame([p], true, t)
      t += 200
    }
    const stroke: TracePoint[] = [{ x: 0, y: 0 }] // deliberately trivial/inaccurate
    onRelease(stroke, 'touch', [stroke])
    expect(onAttempt).toHaveBeenCalledTimes(1)
    expect(onAttempt.mock.calls[0][0].approved).toBe(true)
  })

  it('resetOnContact (a wall touch) does not wipe already-collected items: restartRun runs through onFrame without throwing after a partial collection', () => {
    const level = getLevel('sheep-hill1')
    const target = buildLevelTarget(level)
    renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const onFrame = traceCanvasProbe.current?.onFrame as (
      points: TracePoint[],
      drawing: boolean,
      timeMs: number,
    ) => void
    // Reach the first item on-route, then jump far off the corridor —
    // `resetOnContact` needs several consecutive off-path samples
    // (`contactTick`'s own debounce) to actually fire; this only proves the
    // whole path (tick, then a wall contact, then more ticks) runs without
    // throwing, which is what a `CollectState` wiped mid-tick by a naive
    // reset would risk regressing into.
    onFrame([target.polyline[1]], true, 200)
    const half = (target.corridorWidth || 60) / 2
    for (let i = 0; i < 6; i++) {
      expect(() =>
        onFrame([{ x: target.polyline[1].x + half * 10, y: target.polyline[1].y + half * 10 }], true, 400 + i * 200),
      ).not.toThrow()
    }
    expect(() => onFrame([target.polyline[1]], true, 2000)).not.toThrow()
  })

  describe('the approved line is kept for the closing finale', () => {
    const release = (id: string) => {
      const level = getLevel(id)
      const target = buildLevelTarget(level)
      renderToString(<LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />)
      const onRelease = traceCanvasProbe.current?.onRelease as (p: TracePoint[], t: string, all: TracePoint[][]) => void
      const stroke = target.polyline.map((p, i) => ({ x: p.x, y: p.y, t: i * 16 })) as TracePoint[]
      onRelease(stroke, 'touch', [stroke])
    }

    it('a passed level leaves its real points, simplified and bounded', () => {
      forgetSessionLines()
      release('duck-trail5')
      const line = approvedLineFor('duck', null)
      expect(line?.levelId).toBe('duck-trail5')
      expect(line?.strokes[0].length).toBeGreaterThan(5)
      forgetSessionLines()
    })

    it('an attempt that is not approved keeps nothing', () => {
      forgetSessionLines()
      const level = getLevel('duck-trail5')
      renderToString(<LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />)
      const onRelease = traceCanvasProbe.current?.onRelease as (p: TracePoint[], t: string, all: TracePoint[][]) => void
      const dab = [{ x: 500, y: 40, t: 0 }, { x: 502, y: 41, t: 16 }] as TracePoint[]
      onRelease(dab, 'touch', [dab])
      expect(approvedLineFor('duck', null)).toBeNull()
    })

    it('an adventure with no finale keeps nothing', () => {
      forgetSessionLines()
      release('glass1')
      expect(approvedLineFor('peces', null)).toBeNull()
    })
  })

  // docs/25 P2-1 ("el reinicio es mudo"), docs/01 §5: a wall contact is heard as a
  // kind sentence, with no failure sound at all. Reuses the off-path sequence the
  // test just above already proves triggers `restartRun`.
  it('a wall contact speaks a kind line and plays no failure sound', () => {
    playSfxMock.mockClear()
    speakMock.mockClear()
    const level = getLevel('sheep-hill1')
    expect(level.resetOnContact).toBe(true)
    const target = buildLevelTarget(level)
    renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const onFrame = traceCanvasProbe.current?.onFrame as (
      points: TracePoint[],
      drawing: boolean,
      timeMs: number,
    ) => void
    onFrame([target.polyline[1]], true, 200)
    const half = (target.corridorWidth || 60) / 2
    for (let i = 0; i < 6; i++) {
      onFrame([{ x: target.polyline[1].x + half * 10, y: target.polyline[1].y + half * 10 }], true, 400 + i * 200)
    }
    expect(playSfxMock).not.toHaveBeenCalledWith('wrong')
    expect(RESTART_SPOKEN_LINES).toContain(speakMock.mock.calls.at(-1)?.[0])
  })

  it('a hazard restart gets the same kind answer as a wall, on a forgiving level too', () => {
    playSfxMock.mockClear()
    speakMock.mockClear()
    const level = getLevel('monkey3')
    expect(level.resetOnContact).toBe(false)
    const target = buildLevelTarget(level)
    renderToString(<LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />)
    const onFrame = traceCanvasProbe.current?.onFrame as (p: TracePoint[], drawing: boolean, t: number) => void
    for (let t = 0; t < 3000; t += 100) {
      const at = obstacleAt(level.obstacles![0], target, t)
      onFrame([{ x: at.x, y: at.y } as TracePoint], true, t)
    }
    expect(playSfxMock).not.toHaveBeenCalledWith('wrong')
    expect(RESTART_SPOKEN_LINES).toContain(speakMock.mock.calls.at(-1)?.[0])
  })

  it('a child bouncing around hears different words, never the same sentence over and over', () => {
    expect(new Set(RESTART_SPOKEN_LINES.map((_, i) => restartSpokenLine(i))).size).toBe(RESTART_SPOKEN_LINES.length)
    expect(restartSpokenLine(RESTART_SPOKEN_LINES.length)).toBe(restartSpokenLine(0))
  })

  it('rendering a resetOnContact: false level says nothing by itself', () => {
    playSfxMock.mockClear()
    speakMock.mockClear()
    const level = getLevel('turtle1')
    expect(level.resetOnContact).toBe(false)
    renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(playSfxMock).not.toHaveBeenCalledWith('wrong')
    for (const line of RESTART_SPOKEN_LINES) expect(speakMock).not.toHaveBeenCalledWith(line)
  })

  // T41: a hazard restarts the run even where the walls are forgiving
  // (turtles, monkeys) and on a routeless sheet (the bee), so the surface
  // must be handed the restart signal there too — and the hazard picture.
  it('T41: hands the hazards and the restart signal to the surface on every hazard level', () => {
    for (const id of ['duck-trail3', 'sheep-hill3', 'llama-peak3', 'bee3', 'turtle3', 'monkey3']) {
      const level = getLevel(id)
      renderToString(<LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />)
      const hazards = traceCanvasProbe.current?.hazards as { radii: number[]; art?: { href: string } } | undefined
      expect(hazards?.radii, id).toHaveLength(level.obstacles?.length ?? -1)
      expect(hazards?.art?.href, id).toBe(level.hazardArt?.href)
      expect(typeof traceCanvasProbe.current?.resetSignal, id).toBe('number')
    }
    // [T48] `monkey3`'s two leaves are two different leaves (`docs/23` D21).
    renderToString(
      <LevelPlay level={getLevel('monkey3')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const monkeyHazards = traceCanvasProbe.current?.hazards as { arts?: readonly { href: string }[] } | undefined
    expect(monkeyHazards?.arts?.map((a) => a.href)).toEqual([
      SECTOR_ADVENTURE_ART.leaf.href,
      SECTOR_ADVENTURE_ART.leaf2.href,
    ])
    // A forgiving level with no hazard still never restarts.
    renderToString(
      <LevelPlay level={getLevel('turtle2')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(traceCanvasProbe.current?.resetSignal).toBeUndefined()
  })

  // T29 (`odd/tasks/prewriting-stage-completion.md`, tablet playtest: "if I
  // pass quickly through the last sheep and lose by leaving the line, it
  // counts as grabbed but not as passing the level, so I have to do it again
  // with no sheep left"). Root cause: approval used to be decided ONLY at
  // `onRelease`, but a wall-contact reset (`restartRun`, fired from THIS SAME
  // `onFrame`) bumps `resetSignal`, which `TraceCanvas.tsx`'s reset effect
  // answers with `abortStroke()` (`canvas/useTraceInput.ts`) — and that
  // function's own doc comment says plainly: "both buffers are emptied and
  // `onEnd` does NOT fire". So the very run that had just finished collecting
  // could be discarded with NO `onRelease` ever called for it, and `onAttempt`
  // never ran. The fix decides approval the INSTANT the last item is
  // collected, in `onFrame` itself (`LevelPlay.tsx`'s `collectApprovedRef`),
  // and stops `resetOnContact` from resetting a level that is already done.
  it('T29: collecting the last item and then leaving the line long enough to normally trigger a wall-contact reset still approves the level immediately — no `onRelease` needed, and no later contradicting call', () => {
    const level = getLevel('sheep-hill1')
    const target = buildLevelTarget(level)
    const onAttempt = vi.fn<(a: LevelAttempt) => void>()
    renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={onAttempt} onNext={noop} onBack={noop} />,
    )
    const onFrame = traceCanvasProbe.current?.onFrame as (
      points: TracePoint[],
      drawing: boolean,
      timeMs: number,
    ) => void
    const onRelease = traceCanvasProbe.current?.onRelease as (
      points: TracePoint[],
      pointerType: string,
      all: TracePoint[][],
    ) => void
    // Walk the whole route, in order — the LAST sample crosses the route's
    // own end tolerance and collects the final item.
    let t = 200
    for (const p of target.polyline) {
      onFrame([p], true, t)
      t += 200
    }
    // Approved already, straight out of `onFrame` — no release happened yet.
    expect(onAttempt).toHaveBeenCalledTimes(1)
    expect(onAttempt.mock.calls[0][0].approved).toBe(true)
    // Now leave the line, far off the corridor, for several consecutive
    // samples — comfortably past `contactTick`'s own 2-sample debounce, so a
    // wall-contact reset would normally fire here (`sheep-hill1` sets
    // `resetOnContact: true`). The SAME/NEXT-sample scenario the playtest
    // describes: the last item was JUST collected, and now the finger is
    // off the line.
    const half = (target.corridorWidth || 60) / 2
    const last = target.polyline[target.polyline.length - 1]
    for (let i = 0; i < 6; i++) {
      onFrame([{ x: last.x + half * 10, y: last.y + half * 10 }], true, t)
      t += 200
    }
    // No reset ever un-approves a finished collect level: still exactly the
    // one call, from before the finger ever left the line.
    expect(onAttempt).toHaveBeenCalledTimes(1)
    // Whatever happens next — including an eventual release with a trivial,
    // unrelated stroke — must not report a second, contradicting attempt for
    // the same approval (`zoo/progress.ts` counts approvals/streaks per call).
    onRelease([{ x: 0, y: 0 }], 'touch', [[{ x: 0, y: 0 }]])
    expect(onAttempt).toHaveBeenCalledTimes(1)
  })
})

// The turtles' own collect wiring (T28, `odd/tasks/prewriting-stage-
// completion.md`; `docs/19` §3, recipe B: "cada vuelta hace asomar una
// tortuga"). The generic mechanics (collection gates approval, an already-
// collected item's picture disappears from the path, `resetOnContact`
// resilience) are already proven above against sheep-hill/llama-peak, and
// `levels/collect.test.ts`'s own invariant suite proves the per-loop
// derivation against all four shipped routes directly — this block only
// checks the LevelPlay-level wiring turtle adds nothing new to reach.
describe('LevelPlay collect-along-the-path wiring — turtles (T28, docs/19 §3, recipe B)', () => {
  it('turtle1 shows CollectBar with its single loop item un-collected before any attempt, and no pillar/coach section at all', () => {
    const html = renderToString(
      <LevelPlay level={getLevel('turtle1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    // A single ring: exactly 1 socket, empty — completing the one loop both
    // makes the turtle peek out and finishes the level.
    expect(html.split('data-filed="true"').length - 1).toBe(0)
    expect(html.split('data-filed="false"').length - 1).toBe(1)
    expect(html).not.toContain('aria-label="Resultado del intento"')
  })

  it('turtle3 shows exactly 3 sockets — one per authored ring', () => {
    const html = renderToString(
      <LevelPlay level={getLevel('turtle3')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(html.split('data-filed=').length - 1).toBe(3)
  })

  it('completing every loop (the finger reaching the very end of the route) approves turtle4 on release, regardless of the stroke passed to onRelease', () => {
    const level = getLevel('turtle4')
    const target = buildLevelTarget(level)
    const onAttempt = vi.fn<(a: LevelAttempt) => void>()
    renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={onAttempt} onNext={noop} onBack={noop} />,
    )
    const props = traceCanvasProbe.current
    const onFrame = props?.onFrame as (points: TracePoint[], drawing: boolean, timeMs: number) => void
    const onRelease = props?.onRelease as (
      points: TracePoint[],
      pointerType: string,
      all: TracePoint[][],
    ) => void
    let t = 200
    for (const p of target.polyline) {
      onFrame([p], true, t)
      t += 200
    }
    const stroke: TracePoint[] = [{ x: 0, y: 0 }] // deliberately trivial/inaccurate
    onRelease(stroke, 'touch', [stroke])
    expect(onAttempt).toHaveBeenCalledTimes(1)
    expect(onAttempt.mock.calls[0][0].approved).toBe(true)
  })
})

describe('shouldTickClue (defect fix: clue collection gated on inside/outside)', () => {
  it('ticks when there are marks to collect and the fingertip is inside', () => {
    expect(shouldTickClue(true, false)).toBe(true)
  })

  it('does NOT tick while the fingertip is outside the corridor — the exact bug a real screenshot caught (two marks lit on a trace far off the trail)', () => {
    expect(shouldTickClue(true, true)).toBe(false)
  })

  it('never ticks on a level with no clue marks, even if somehow "inside" is true', () => {
    expect(shouldTickClue(false, false)).toBe(false)
  })
})

// [A1] `glass1` is a `kind: 'free'` level with an empty `routes` array —
// `multiCorridorTick` (`corridorTrack.ts:188`) returns `Infinity` for it, and
// the PRE-FIX expression (`corridorSample.distance > target.corridorWidth /
// 2`, with no route-count guard) evaluates `Infinity > 0` — `true` — on the
// very first drawing frame, so the live ink would render in `inkDimColor` for
// the whole attempt. `isOffPath` is the extracted, named decision the fix
// wires in (`LevelPlay.tsx`'s `onFrame`); testing it directly is this file's
// only way to prove the colour it drives, because nothing in this SSR-only
// harness re-renders `TraceCanvas` after a live `onFrame` sample (see this
// file's own header) — `TraceCanvas.tsx`'s `stroke={offPath ? inkDimColor :
// inkColor}` is the untouched, already-shipped mapping from this boolean to
// the colour the design names.
describe('isOffPath (A1: a routeless level has no wall to be outside of)', () => {
  it('confirms the empirical defect: glass1 has an empty routes array, and the un-guarded expression would be true', () => {
    const target = buildLevelTarget(getLevel('glass1'))
    expect(target.routes).toHaveLength(0)
    // The exact pre-fix expression, restated so the RED case is measured, not
    // asserted: `Infinity > corridorWidth / 2` for any non-negative width.
    expect(Infinity > target.corridorWidth / 2).toBe(true)
  })

  it('GREEN: glass1 (kind: free, empty routes) never reports off-path, whatever the sampled distance', () => {
    const target = buildLevelTarget(getLevel('glass1'))
    expect(isOffPath(target.routes.length, Infinity, target.corridorWidth)).toBe(false)
    expect(isOffPath(target.routes.length, 0, target.corridorWidth)).toBe(false)
  })

  it('night2 and every other routeless free level never reports off-path either', () => {
    for (const id of ['night2', 'glass1', 'sand2']) {
      const target = buildLevelTarget(getLevel(id))
      expect(target.routes, id).toHaveLength(0)
      expect(isOffPath(target.routes.length, Infinity, target.corridorWidth), id).toBe(false)
    }
  })

  it('a routed level (duck-trail2) is UNCHANGED: still reports off-path beyond half the corridor width', () => {
    // The one attribute A1 changes is gated on `routeCount === 0` — a routed
    // level's own off-path behaviour is exactly what it was before this fix.
    const target = buildLevelTarget(getLevel('duck-trail2'))
    expect(target.routes.length).toBeGreaterThan(0)
    expect(isOffPath(target.routes.length, target.corridorWidth, target.corridorWidth)).toBe(true)
    expect(isOffPath(target.routes.length, 0, target.corridorWidth)).toBe(false)
  })
})

describe('drawingBand — the pauta clamp only applies where a pauta exists', () => {
  // A short route sitting entirely inside the ruled zone, so the clamp is the
  // only thing deciding the band.
  const ideal: Array<readonly [number, number]> = [
    [100, 290],
    [500, 300],
    [900, 310],
  ]

  it('a RULED surface keeps the clamp: the band always contains the pauta', () => {
    const band = drawingBand(ideal, 110, 'ruled')
    expect(band.y).toBe(140) // PAUTA_TOP 180 - BAND_MARGIN 40
    expect(band.y + band.height).toBe(580) // PAUTA_BOTTOM 540 + BAND_MARGIN 40
  })

  it('defaults to the ruled behaviour when no surface is given', () => {
    expect(drawingBand(ideal, 110)).toEqual(drawingBand(ideal, 110, 'ruled'))
  })

  it('a ruled surface still WIDENS for a route that leaves the pauta', () => {
    const band = drawingBand([[100, 60], [900, 560]], 110, 'ruled')
    expect(band.y).toBeLessThan(140)
    expect(band.y + band.height).toBeGreaterThanOrEqual(580)
  })

  it('a BLANK surface takes the whole sheet: there is no pauta to reserve for', () => {
    // Detective trails and the phase-1/2 mazes are all blank. The clamp used
    // to crop them to ~140..580 to protect four ruled lines that are never
    // drawn, which is 160 units of sheet thrown away -- and on a detective
    // trail that sheet is now the world, not empty margin (docs/09 section 7).
    const band = drawingBand(ideal, 110, 'blank')
    expect(band).toEqual({ y: 0, height: 600 })
  })

  it('a blank surface is the full sheet whatever the route does', () => {
    expect(drawingBand([[10, 20]], 40, 'blank')).toEqual({ y: 0, height: 600 })
    expect(drawingBand([], 40, 'blank')).toEqual({ y: 0, height: 600 })
  })
})

describe('T15 (prewriting-stage-completion, Batch 2.6): celebrationKindFor / celebrationHold — the post-approval hold depends on what the child just finished', () => {
  // The user's own report: "in some levels it's very fast, like the
  // flashlight one: I want to see a bit of what happened. In the ones where
  // something is discovered at the end it should take a bit longer." The
  // live timer this drives (`LevelPlay`'s own `celebrating` effect) needs a
  // real attempt and a real browser clock to observe — this file's own SSR
  // harness cannot drive either (this file's own header comment) — so the
  // DECISION the timer reads is pinned here directly instead, the same split
  // `drawingBand` above already uses.

  it('classifies a routed/waypoint/spine/free-with-no-reveal level as "path"', () => {
    expect(celebrationKindFor(getLevel('duck-trail1'))).toBe('path') // routed maze
    expect(celebrationKindFor(getLevel('turtle1'))).toBe('path') // routed loop
    expect(celebrationKindFor(getLevel('bee1'))).toBe('path') // waypoints, no reveal
    expect(celebrationKindFor(makeLevel())).toBe('path') // plain letter drill
  })

  it('classifies every erase-mode reveal level (glass/sand/mud/leaves) as "reveal-erase"', () => {
    for (const id of ['glass1', 'glass3', 'sand1']) {
      expect(celebrationKindFor(getLevel(id)), id).toBe('reveal-erase')
    }
  })

  it('classifies a light-mode reveal level (the flashlight/night family) as "reveal-light"', () => {
    expect(celebrationKindFor(getLevel('night2'))).toBe('reveal-light')
  })

  it('celebrationHold: a path level keeps the short CELEBRATE_MS hold (~1.8s) with no start delay', () => {
    const hold = celebrationHold(getLevel('duck-trail1'))
    expect(hold).toEqual({ startDelayMs: 0, holdMs: 1800 })
  })

  it('celebrationHold: an erase-reveal level (glass/sand) holds ~4s with no start delay — there is no growth animation to wait out', () => {
    const hold = celebrationHold(getLevel('glass1'))
    expect(hold).toEqual({ startDelayMs: 0, holdMs: 4000 })
  })

  it('celebrationHold: a light-reveal level (night) holds ~4s AFTER the completion-growth animation (LIGHT_COMPLETE_GROWTH_MS, 1.4s) finishes — never during it', () => {
    const hold = celebrationHold(getLevel('night2'))
    expect(hold.startDelayMs).toBe(1400)
    expect(hold.holdMs).toBe(4000)
    // Total time on screen from approval to auto-advance is therefore
    // longer for night than for any other reveal — the animation is never
    // cut off, and the child still gets a full ~4s hold once it settles.
    expect(hold.startDelayMs + hold.holdMs).toBe(5400)
  })

  it('every reveal kind (erase or light) holds strictly longer than every path level', () => {
    const pathHold = celebrationHold(getLevel('duck-trail1'))
    const eraseHold = celebrationHold(getLevel('glass1'))
    const lightHold = celebrationHold(getLevel('night2'))
    expect(eraseHold.startDelayMs + eraseHold.holdMs).toBeGreaterThan(pathHold.startDelayMs + pathHold.holdMs)
    expect(lightHold.startDelayMs + lightHold.holdMs).toBeGreaterThan(pathHold.startDelayMs + pathHold.holdMs)
  })
})

describe('LevelPlay stands the octopus at the start and the lamp at the end', () => {
  const render = (level: LevelConfig): void => {
    renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
  }
  type Art = { href: string; w: number; h: number; size: number } | undefined

  it('sends the octopus as startArt on a detective trail, sized and standing', () => {
    render(makeDetectiveLevel())
    const art = traceCanvasProbe.current?.startArt as Art
    expect(art, 'no startArt reached the canvas: the octopus would not render').toBeTruthy()
    expect(art?.href).toBe(OCTOPUS_ART.href)
    // The canvas needs the intrinsic size to hold aspect, and a target height
    // to render at. The guide's figure is ~60 units; the shipped size was 96,
    // because at 60 a screenshot showed the character reading as a pin rather
    // than as the child's own detective, and [T51] 112 once the hat made 96
    // read small (`levelOctopus.test.tsx` holds the placement rules at it).
    // `GLASS_REST_DX/DY` are derived from this number, so the three move
    // together.
    expect(art?.w).toBe(OCTOPUS_ART.w)
    expect(art?.h).toBe(OCTOPUS_ART.h)
    expect(art?.size).toBe(OCTOPUS_SIZE)
    expect(OCTOPUS_SIZE).toBe(112)
  })

  // T6 (adventure-flow-and-map-guidance) drops the generic case lamp: docs/18
  // §4.3's "the trail's goal shows the item instead of the light bulb when
  // feasible". `makeDetectiveLevel`'s own default clue (droplet) is what a
  // plain case level with no ADVENTURES row of its own (the hen's case
  // included) now shows at the end instead.
  it("sends the level's own clue art as endArt, drained before the trail is finished", () => {
    render(makeDetectiveLevel())
    const art = traceCanvasProbe.current?.endArt as Art
    expect(art?.href).toBe(CLUE_ART.droplet.art.drained.href)
    expect(art?.href).not.toBe(CLUE_ART.droplet.art.earned.href)
    expect(art?.size).toBe(84)
  })

  it('sends neither on an ordinary level, which keeps its green dot and its diamonds', () => {
    render(makeLevel())
    expect(traceCanvasProbe.current?.startArt).toBeUndefined()
    expect(traceCanvasProbe.current?.endArt).toBeUndefined()
  })

  it("sends the level's own goalArt as endArt on a world-only level with no case (design.md §5)", () => {
    const goalArt = { href: '/art/test-goal.png', w: 200, h: 240 }
    render(makeWorldOnlyLevel({ goalArt }))
    const art = traceCanvasProbe.current?.endArt as Art
    expect(art?.href).toBe(goalArt.href)
    expect(art?.w).toBe(goalArt.w)
    expect(art?.h).toBe(goalArt.h)
    // A creature, peer of the octopus's 96 — never the case/adventure marks'
    // shared 84.
    expect(art?.size).toBe(96)
  })

  it("goalArt WINS over the case's own clue art when both are present: a level's own content beats a default it did not ask for", () => {
    const goalArt = { href: '/art/test-goal.png', w: 200, h: 240 }
    render(makeDetectiveLevel({ goalArt }))
    const art = traceCanvasProbe.current?.endArt as Art
    expect(art?.href).toBe(goalArt.href)
    expect(art?.href).not.toBe(CLUE_ART.droplet.art.drained.href)
    expect(art?.href).not.toBe(CLUE_ART.droplet.art.earned.href)
  })

  // The other two T6 endArt branches — both keyed off a REAL ADVENTURES row,
  // never off the synthetic `makeDetectiveLevel` fixture (which belongs to
  // none): the last level of an animal-recovering adventure shows the
  // encounter itself, even when it ALSO carries its own clue — the
  // encounter wins. Every other routed level of a multi-level adventure with
  // no clue of its own (sheep has none yet, per docs/18 §4.4) shows the star
  // instead.
  //
  // [T21] This used to be `duck-trail4`/`pato` — repurposed to
  // `LevelConfig.collect` (the duck family, `docs/19` §2.3), no `clue` any
  // more. [T26] `f2-agua4` inherited the fixture next — now IT is repurposed
  // to `collect` too (the fish family, `docs/19` §3), for the identical
  // reason. No shipped level combines "last level of an animal adventure"
  // with "carries its own clue and no collect" any more (every family that
  // reaches its own last level via a routed trail has since moved to
  // `collect` there) — this test proves the PRIORITY ORDER itself with a
  // synthetic override instead: `id` stays `'f2-agua4'` so `adventureFor`
  // still resolves the real fish row (`LevelPlay`'s `isLastOfAnimalAdventure`
  // matches by level id, not by object identity), but `collect` is stripped
  // and a `clue` reinstated on the object actually passed to `render` — the
  // exact combination the real catalog no longer authors.
  it('shows the animal (the encounter) on the LAST level of an animal-recovering adventure, even when it also has a clue', () => {
    const level = { ...getLevel('f2-agua4'), collect: undefined, clue: { kind: 'bubble', spacing: 60 } } as const
    render(level)
    const art = traceCanvasProbe.current?.endArt as Art
    expect(art?.href).toBe(ZOO_ANIMAL_ART.pez.href)
    expect(art?.href).not.toBe(CLUE_ART.bubble.art.drained.href)
    expect(art?.size).toBe(84)
  })

  // [T21] `duck-trail4` is now a `collect` level (the duck family gathered
  // along the waves, `docs/19` §2.3): its own `endArt` is `undefined` by
  // design (T17's own priority list above) — the LAST collect item, not a
  // second static picture, is what stands at the route's end, drawn through
  // `vertexArt`/`vertexArtDeparting` instead (the same contract
  // `sheep-hill`/`llama-peak` already prove elsewhere).
  it('duck-trail4 (now a collect level) renders no endArt at all — the last duckling stands there instead', () => {
    render(getLevel('duck-trail4'))
    expect(traceCanvasProbe.current?.endArt).toBeUndefined()
  })

  // T29 (`odd/tasks/prewriting-stage-completion.md`, tablet playtest: "in the
  // duckling levels I no longer move the magnifying glass but something
  // weird"). `duck-trail3`/`duck-trail4` kept `carrier: true` from before T21
  // repurposed them from a clue trail to `collect`, but lost `inDetectiveWorld`
  // in the same move (no `clue` left, and neither ever authored
  // `detectiveWorld: true`) — and `LevelPlay.tsx`'s own `carrierArt` default
  // used to be gated on THAT, not on `level.carrier`, so these two silently
  // fell back to `TraceCanvas.tsx`'s OTHER fallback (a plain rect+circle
  // blob, the "something weird") instead of the lupa every other trail in
  // this sector shows. `dolphin1`/`f2-agua3` are the same defect class
  // (`carrier: true`, `collect`, never `inDetectiveWorld`) on two entirely
  // different families this task's own brief asked to check — proving the
  // fix is the general `carrierArt` rule, not a duck-only patch.
  it.each(['duck-trail1', 'duck-trail5', 'duck-trail2', 'duck-trail6', 'duck-trail3', 'duck-trail4', 'dolphin1', 'f2-agua3'] as const)(
    '%s keeps the lupa as its carrier art (not the plain rect+circle fallback)',
    (id) => {
      render(getLevel(id))
      expect(traceCanvasProbe.current?.carrierArt).toEqual(CARRIER_LENS_ART)
    },
  )

  it('shows the star on every other routed level of a multi-level adventure with no clue of its own and no goalArt (hedgehog)', () => {
    // T17 moved this fixture off sheep-hill1..3: those levels now author
    // their own `goalArt` (docs/19 §3.4 — the route's end shows the same
    // sheep the last collection pops, not the adventure star), which WINS
    // over this exact fallback by design (`endArt`'s own priority list,
    // `LevelPlay.tsx`). It then moved onto turtle1..3; T28 authors `collect`
    // on every `turtle1..4` level (`collectDef` now short-circuits `endArt`
    // to `undefined` before the star fallback is ever reached — see that
    // function's own T17-follow-up comment). Hedgehog is still a plain,
    // clue-less, collect-less, goalArt-less multi-level adventure, so it is
    // what this test's ORIGINAL intent (the star fallback itself) actually
    // needs; see the sheep's own goalArt coverage in the "T17" describe
    // block below, and the turtle's own coverage in the "T28" describe block.
    for (const id of ['hedgehog1', 'hedgehog2', 'hedgehog3'] as const) {
      render(getLevel(id))
      const art = traceCanvasProbe.current?.endArt as Art
      expect(art?.href, id).toBe(ZOO_STAR_ART.href)
    }
  })

  it("T17 follow-up: sheep-hill1..4 and llama-peak1..4 render NO endArt AND NO endMarker at all — the route's end is the LAST collect item, drawn through the collect-driven vertexArt layer so it can hop away and stay gone, never through endArt/goalArt/the default diamond (any of which would pop a second, different picture into the exact spot the item just vacated)", () => {
    for (const id of [
      'sheep-hill1',
      'sheep-hill2',
      'sheep-hill3',
      'sheep-hill4',
      'llama-peak1',
      'llama-peak2',
      'llama-peak3',
      'llama-peak4',
    ] as const) {
      render(getLevel(id))
      expect(traceCanvasProbe.current?.endArt, id).toBeUndefined()
      // Without this, `endMarker && !endArt` (TraceCanvas.tsx) would still
      // draw the plain hollow diamond right where the last item stands.
      expect(traceCanvasProbe.current?.endMarker, id).toBeUndefined()
    }
  })

  // The fish adventure (`promised-animals` P2; [T26] `docs/19` §2.3/§3): the
  // case's own two pistas levels (`f2-guirnalda`/`f2-agua2`) still carry
  // `clue: { kind: 'bubble' }` and no `goalArt`, so `endArt`'s clue branch
  // wins there (drained, since a fresh render never reaches the trail's
  // end). Past the deduction, `f2-agua3`/`f2-agua4` are now `collect` levels
  // (the fish family gathered along the garland's own U's) — their own
  // `endArt` is `undefined` by design, the SAME contract `duck-trail3`/
  // `duck-trail4`/`sheep-hill`/`llama-peak` already prove elsewhere (the last
  // collect item, not a second static picture, stands at the route's end).
  it('shows the drained clue (bubble, then scale) on f2-guirnalda/f2-agua2, and no endArt at all on f2-agua3/f2-agua4 (collect levels)', () => {
    render(getLevel('f2-guirnalda'))
    let art = traceCanvasProbe.current?.endArt as Art
    expect(art?.href).toBe(CLUE_ART.bubble.art.drained.href)
    expect(art?.href).not.toBe(ZOO_ANIMAL_ART.pez.href)
    // [T26] f2-agua2 is not `bubble` — see that level's own comment in
    // `levels/catalog.ts` for why (the case-wide "pairwise distinct earned
    // colours" invariant, `detective/palette.test.ts`). [T43] `scale`.
    render(getLevel('f2-agua2'))
    art = traceCanvasProbe.current?.endArt as Art
    expect(art?.href).toBe(CLUE_ART.scale.art.drained.href)
    expect(art?.href).not.toBe(ZOO_ANIMAL_ART.pez.href)
    for (const id of ['f2-agua3', 'f2-agua4'] as const) {
      render(getLevel(id))
      expect(traceCanvasProbe.current?.endArt, id).toBeUndefined()
    }
  })

  // T20 (`odd/tasks/prewriting-stage-completion.md` §3.1): `snake4` is the
  // arena adventure's LAST level (`zoo/adventures.ts`'s `animal: 'vibora'`),
  // so before this task it hit the SAME `isLastOfAnimalAdventure` branch the
  // duck/fish tests above exercise — the recovered animal's own art
  // (`ZOO_ANIMAL_ART.vibora`, a medium snake) parked at the route's end. Once
  // every snake piece can turn fully coloured on its own, that floating
  // fourth snake reads as clutter rather than "restored" — suppressed for
  // every level this task's own colour mechanic applies to.
  it('renders NO endArt on any of the four snake levels — the colour-follows-the-finger reveal is the reward, not a floating extra snake icon', () => {
    for (const id of ['snake1', 'snake2', 'snake3', 'snake4'] as const) {
      render(getLevel(id))
      expect(traceCanvasProbe.current?.endArt, id).toBeUndefined()
    }
  })

  // T20 follow-up (orchestrator screenshot review): the shipped default
  // hollow diamond (`goalMarkerOf`) used to sit on the big snake's own tail
  // — meaningless on its own (docs/18 D20) and doubly so once the snake's
  // OWN body turning coloured already is the goal.
  it('renders NO endMarker (the default hollow diamond) on any of the four snake levels either', () => {
    for (const id of ['snake1', 'snake2', 'snake3', 'snake4'] as const) {
      render(getLevel(id))
      expect(traceCanvasProbe.current?.endMarker, id).toBeUndefined()
    }
  })

  it('sends the octopus on a world-only level (inDetectiveWorld), but no lamp (endArt stays gated on isCaseTrail alone in S1)', () => {
    render(makeWorldOnlyLevel())
    const art = traceCanvasProbe.current?.startArt as Art
    expect(art?.href).toBe(OCTOPUS_ART.href)
    // No case to arrive at yet — S6's `goalArt` branch is out of this
    // slice's scope, so a world-only level renders no end art at all here.
    expect(traceCanvasProbe.current?.endArt).toBeUndefined()
  })

  it('rests the glass in the octopus\'s raised tentacle, not at the route\'s first point', () => {
    // "Que se vea que la tiene el pulpo, no que la tiene adentro." The rest
    // point is offset up and to the LEFT of the octopus's feet ([T49] the
    // redrawn octopus, `docs/23` D6, raises the glass on the viewer's left);
    // while drawing, the canvas puts the glass on the fingertip and this
    // offset plays no part.
    render(makeDetectiveLevel({ carrier: true }))
    const carrier = traceCanvasProbe.current?.carrier as { x: number; y: number } | undefined
    const startMarker = traceCanvasProbe.current?.startMarker as { x: number; y: number }
    expect(carrier).toBeTruthy()
    expect(carrier?.x).toBeLessThan(startMarker.x) // to the left
    expect(carrier?.y).toBeLessThan(startMarker.y) // and up (y grows down)
    // Bounded against the OCTOPUS'S OWN rendered height rather than a bare
    // number, because that is what the offset actually has to agree with: far
    // enough out of the body to read as held, close enough that it still reads
    // as this character holding it. The art stands on its feet, so the glass
    // belongs above them and within about one body height.
    const size = (traceCanvasProbe.current?.startArt as Art)!.size
    const dx = startMarker.x - carrier!.x // leftward, positive
    const dy = startMarker.y - carrier!.y // upward, positive
    expect(dx).toBeLessThan(size / 2) // within the octopus's own half-width
    expect(dy).toBeGreaterThan(size * 0.4) // clear of the body's centre
    expect(dy).toBeLessThan(size * 1.2) // not floating away above it
  })

  it('rests the carrier exactly on the start point on a non-detective carrier level', () => {
    render(makeLevel({ carrier: true }))
    const carrier = traceCanvasProbe.current?.carrier as { x: number; y: number } | undefined
    const startMarker = traceCanvasProbe.current?.startMarker as { x: number; y: number }
    expect(carrier).toEqual(startMarker)
  })
})

describe('LevelPlay makes the trail line MUD, and only the line', () => {
  it('sends a mud ink colour and a warm dim on a detective trail', () => {
    renderToString(
      <LevelPlay
        level={makeDetectiveLevel()}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    const ink = traceCanvasProbe.current?.inkColor as string
    const dim = traceCanvasProbe.current?.inkDimColor as string
    expect(ink).toBeTruthy()
    expect(ink).not.toBe(INK_COLOR) // it is not ink any more
    expect(dim).toBeTruthy()
    expect(dim).not.toBe('#94a3b8') // and its dim is not the cold grey either

    // Darker than the ground it is drawn on, lighter than the darkest clue
    // mark (`PRINT` is pure black), and warm on both counts — the three
    // constraints the brief set, asserted rather than eyeballed.
    const lum = (hex: string): number => {
      const n = parseInt(hex.slice(1), 16)
      return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
    }
    const GROUND_EARTH = '#d9c3ae'
    expect(lum(ink), 'mud must be darker than the corridor earth').toBeLessThan(lum(GROUND_EARTH))
    expect(lum(ink), 'mud must be lighter than the footprint clue').toBeGreaterThan(lum(PRINT))
    // Warm: red channel above blue, the same way the earth it came from is.
    const warm = (hex: string): boolean => {
      const n = parseInt(hex.slice(1), 16)
      return ((n >> 16) & 255) > (n & 255)
    }
    expect(warm(ink), 'mud must be warm, not a cold grey').toBe(true)
    expect(warm(dim), 'the dim must be the same substance with the light down').toBe(true)
    // The dim is the line fading toward the ground, so it sits between them.
    expect(lum(dim)).toBeGreaterThan(lum(ink))
    expect(lum(dim)).toBeLessThan(lum(GROUND_EARTH))
  })

  it('sends the same mud ink colour on a world-only level (gated on inDetectiveWorld)', () => {
    renderToString(
      <LevelPlay
        level={makeWorldOnlyLevel()}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    const ink = traceCanvasProbe.current?.inkColor as string
    const dim = traceCanvasProbe.current?.inkDimColor as string
    expect(ink).toBeTruthy()
    expect(ink).not.toBe(INK_COLOR)
    expect(dim).toBeTruthy()
  })

  it('sends no ink override on an ordinary level, which keeps writing in ink', () => {
    renderToString(
      <LevelPlay
        level={makeLevel()}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    expect(traceCanvasProbe.current?.inkColor).toBeUndefined()
    expect(traceCanvasProbe.current?.inkDimColor).toBeUndefined()
  })
})

describe('LevelPlay reveal grid wiring (reveal-grid capability, design.md §4.2)', () => {
  const erase: RevealConfig = { mode: 'erase', cols: 10, rows: 6, radius: 110 }
  const light: RevealConfig = {
    mode: 'light',
    cols: 15,
    rows: 9,
    radius: 200,
    objects: [{ art: CARRIER_LENS_ART, size: 96, x: 500, y: 300 }],
  }

  it('sends a reveal prop whose tiles cover the whole grid before any stroke (EMPTY_REVEAL)', () => {
    const level = makeRevealLevel(erase)
    renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const reveal = traceCanvasProbe.current?.reveal as { tiles: unknown[]; fill: string; art?: unknown[] }
    expect(reveal).toBeTruthy()
    expect(reveal.tiles.length).toBe(erase.cols * erase.rows) // nothing cleared yet
    expect(reveal.art).toBeUndefined() // erase mode has no hidden objects
  })

  it('opts only sand1 and sand2 into the typed sand visual policy', () => {
    for (const id of ['sand1', 'sand2'] as const) {
      renderToString(
        <LevelPlay level={getLevel(id)} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      expect((traceCanvasProbe.current?.reveal as { visual?: string }).visual, id).toBe('sand')
    }

    renderToString(
      <LevelPlay level={getLevel('glass1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect((traceCanvasProbe.current?.reveal as { visual?: string }).visual).toBeUndefined()
  })

  it('uses sand-specific attempt wording without changing glass wording', () => {
    expect(eraseResultMessage('sand1', true)).toBe('¡Arena barrida!')
    expect(eraseResultMessage('sand2', false)).toBe('Seguí barriendo la arena.')
    expect(eraseResultMessage('glass1', true)).toBe('¡Vidrio limpio!')
    expect(eraseResultMessage('glass2', false)).toBe('Seguí limpiando el vidrio.')
  })

  // `glass3`/`glass4` are the `monos` adventure: their surface is leaf litter,
  // so policy and wording key off the level, never off the `glass*` ID prefix.
  it('opts only glass3 and glass4 into the typed leaves visual policy', () => {
    for (const id of ['glass3', 'glass4'] as const) {
      renderToString(
        <LevelPlay level={getLevel(id)} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      expect((traceCanvasProbe.current?.reveal as { visual?: string }).visual, id).toBe('leaves')
    }

    for (const id of ['glass1', 'glass2'] as const) {
      renderToString(
        <LevelPlay level={getLevel(id)} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      expect((traceCanvasProbe.current?.reveal as { visual?: string }).visual, id).toBeUndefined()
    }

    for (const id of ['sand1', 'sand2'] as const) {
      renderToString(
        <LevelPlay level={getLevel(id)} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      expect((traceCanvasProbe.current?.reveal as { visual?: string }).visual, id).toBe('sand')
    }
  })

  // T4: `sand3` is `sendero`'s own played level, `sand4` its dropped harder
  // twin (only reachable through the dev `?nivel=` deep link) — both drawn as
  // mud, never as the plain flat-fill tile contract.
  it('opts only sand3 and sand4 into the typed mud visual policy', () => {
    for (const id of ['sand3', 'sand4'] as const) {
      renderToString(
        <LevelPlay level={getLevel(id)} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      expect((traceCanvasProbe.current?.reveal as { visual?: string }).visual, id).toBe('mud')
    }

    for (const id of ['sand1', 'sand2'] as const) {
      renderToString(
        <LevelPlay level={getLevel(id)} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      expect((traceCanvasProbe.current?.reveal as { visual?: string }).visual, id).toBe('sand')
    }
  })

  it('uses leaves attempt wording for glass3/glass4 while glass1/glass2 keep the glass wording', () => {
    expect(eraseResultMessage('glass3', true)).toBe('¡Hojas juntadas!')
    expect(eraseResultMessage('glass3', false)).toBe('Seguí juntando las hojas.')
    expect(eraseResultMessage('glass4', true)).toBe('¡Hojas juntadas!')
    expect(eraseResultMessage('glass4', false)).toBe('Seguí juntando las hojas.')
    expect(eraseResultMessage('glass1', true)).toBe('¡Vidrio limpio!')
    expect(eraseResultMessage('glass2', false)).toBe('Seguí limpiando el vidrio.')
  })

  // D15/T3: the mud path used to fall through to the glass wording below —
  // "¡Vidrio limpio!" for a trail with no glass anywhere on it. `sand3` is
  // `sendero`'s one played level; `sand4` is its harder twin, dropped from
  // every `ADVENTURES` row by T1 (never deleted from the catalog — level ids
  // are persisted keys — but claimed by no adventure any more), so both need
  // covering: one reached through `adventureFor`, the other only through the
  // explicit id fallback. Every other family (glass, sand, leaves) must stay
  // exactly as asserted above — this is the fourth family, not a
  // replacement.
  it('uses mud attempt wording for the sendero adventure (sand3) and its dropped twin (sand4)', () => {
    expect(eraseResultMessage('sand3', true)).toBe('¡Sendero limpio!')
    expect(eraseResultMessage('sand3', false)).toBe('Seguí limpiando el sendero.')
    expect(eraseResultMessage('sand4', true)).toBe('¡Sendero limpio!')
    expect(eraseResultMessage('sand4', false)).toBe('Seguí limpiando el sendero.')
    // sand1/sand2 (the tortugas adventure) must keep the sand wording, never
    // fall into the new mud branch just because they share the sand* prefix.
    expect(eraseResultMessage('sand1', true)).toBe('¡Arena barrida!')
    expect(eraseResultMessage('sand2', true)).toBe('¡Arena barrida!')
  })

  // The leaves slice is copy plus paint: everything the grid scores on is pinned
  // here rather than left to review. `level.reveal`/`rules.minAccuracy` are
  // catalog-level properties, untouched by adventure/sector membership, so
  // both ids keep their own authored numbers regardless of T1.
  it('leaves the glass3/glass4 reveal geometry, rules, and tile count untouched', () => {
    for (const id of ['glass3', 'glass4'] as const) {
      const level = getLevel(id)
      expect(level.reveal, id).toEqual({ mode: 'erase', cols: 15, rows: 9, radius: id === 'glass3' ? 110 : 80 })
      expect(level.rules.minAccuracy, id).toBe(id === 'glass3' ? 76 : 82)
      renderToString(
        <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      const reveal = traceCanvasProbe.current?.reveal as { tiles: unknown[]; fill: string }
      expect(reveal.tiles.length, id).toBe(15 * 9)
      // `fill` comes from the LEAF_LITTER backdrop, resolved through the
      // level's own adventure (`zoo/backdrops.ts`'s `backdropFor`).
      // Adventure-flow-and-map-guidance T1 keeps `glass3` in `monos` (still
      // resolves LEAF_LITTER), but drops `glass4` from every `ADVENTURES`
      // row — it belongs to no adventure at all now, so `backdropFor`
      // resolves `undefined` and the reveal falls back to the ordinary
      // `SHEET_PAPER` fill, the ADVERTISED default for "a level authored
      // without one" (this file's own `reveal` comment above).
      expect(reveal.fill, id).toBe(id === 'glass3' ? '#6e7a4a' : SHEET_PAPER)
    }
  })

  it('sends a reveal prop with the hidden-object art for a light level', () => {
    const level = makeRevealLevel(light)
    renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const reveal = traceCanvasProbe.current?.reveal as { tiles: unknown[]; art?: { revealed?: boolean }[]; light?: unknown }
    // T9 (`fix/flashlight-round-light`, `odd/tasks/prewriting-stage-completion.md`):
    // `revealTiles`'s `light` branch no longer tiles the grid — a fresh
    // `EMPTY_REVEAL` (nothing found, torch off) has zero active sources, so
    // `reveal.tiles` is empty rather than `cols * rows` (`levels/revealGrid.test.ts`
    // covers the source-square contract this superseded).
    expect(reveal.tiles.length).toBe(0)
    expect(reveal.art).toHaveLength(1)
    expect(reveal.art?.[0].revealed).toBe(false)
    expect(reveal.light).toBeNull()
  })


  it('derives released night discovery from the complete release stroke snapshot', () => {
    const twoObjects: RevealConfig = {
      mode: 'light',
      cols: 15,
      rows: 9,
      radius: 170,
      objects: [
        { art: CARRIER_LENS_ART, size: 96, x: 260, y: 180 },
        { art: CARRIER_LENS_ART, size: 96, x: 740, y: 420 },
      ],
    }
    const state = releasedRevealState(twoObjects, [[{ x: 260, y: 180 }, { x: 740, y: 420 }]], 1000)
    expect(state?.lit.size).toBe(2)
    expect(state?.point).toBeNull()
  })

  it('T12: a later release that finds nothing new preserves litAt/completeAt instead of replaying the grow-in (no replay on lift)', () => {
    // Regression for tablet playtest #2: "once I discover something it stays
    // lit, but when I lift my finger it goes dark for a second and the
    // animation plays again". `releasedRevealState` used to restart its
    // re-fold from `EMPTY_REVEAL` on EVERY release and stamp `litAt`/
    // `completeAt` at THAT release's own `now` — so a second release with no
    // new find (the finger lifting somewhere else entirely) still replayed
    // every already-found object's grow-in and the completion wash.
    const twoObjects: RevealConfig = {
      mode: 'light',
      cols: 15,
      rows: 9,
      radius: 170,
      objects: [
        { art: CARRIER_LENS_ART, size: 96, x: 260, y: 180 },
        { art: CARRIER_LENS_ART, size: 96, x: 740, y: 420 },
      ],
    }
    const nowSpy = vi.spyOn(performance, 'now')
    try {
      nowSpy.mockReturnValue(1000)
      const first = releasedRevealState(
        twoObjects,
        [[{ x: 260, y: 180 }, { x: 740, y: 420 }]],
        1000,
      )!
      expect(first.lit.size).toBe(2)
      expect(first.litAt.get(0)).toBe(1000)
      expect(first.litAt.get(1)).toBe(1000)
      expect(first.completeAt).toBe(1000)

      // A LATER release, clock ticked far forward, snapshot grown by one
      // stroke that lands nowhere near either object (a lift elsewhere).
      nowSpy.mockReturnValue(9000)
      const second = releasedRevealState(
        twoObjects,
        [[{ x: 260, y: 180 }, { x: 740, y: 420 }], [{ x: 10, y: 10 }]],
        1000,
        first,
      )!
      expect(second.lit.size).toBe(2)
      // Preserved, NOT restamped to 9000.
      expect(second.litAt.get(0)).toBe(1000)
      expect(second.litAt.get(1)).toBe(1000)
      expect(second.completeAt).toBe(1000)
    } finally {
      nowSpy.mockRestore()
    }
  })

  it('T12: still stamps a NEWLY found object fresh, without disturbing an earlier find\'s own timestamp', () => {
    const twoObjects: RevealConfig = {
      mode: 'light',
      cols: 15,
      rows: 9,
      radius: 170,
      objects: [
        { art: CARRIER_LENS_ART, size: 96, x: 260, y: 180 },
        { art: CARRIER_LENS_ART, size: 96, x: 740, y: 420 },
      ],
    }
    const nowSpy = vi.spyOn(performance, 'now')
    try {
      nowSpy.mockReturnValue(1000)
      // Only the FIRST object is found this release.
      const first = releasedRevealState(twoObjects, [[{ x: 260, y: 180 }]], 1000)!
      expect(first.lit.size).toBe(1)
      expect(first.litAt.get(0)).toBe(1000)
      expect(first.completeAt).toBeNull()

      nowSpy.mockReturnValue(5000)
      const second = releasedRevealState(
        twoObjects,
        [[{ x: 260, y: 180 }], [{ x: 740, y: 420 }]],
        1000,
        first,
      )!
      expect(second.lit.size).toBe(2)
      // The first object's own original find time survives...
      expect(second.litAt.get(0)).toBe(1000)
      // ...while the object found ONLY on this release gets the fresh stamp.
      expect(second.litAt.get(1)).toBe(5000)
      // First time reaching "every object found" — stamped fresh, not null.
      expect(second.completeAt).toBe(5000)
    } finally {
      nowSpy.mockRestore()
    }
  })

  it('keeps one zero-opacity sentinel rect per tile for completed light reveal states', () => {
    const tiles = allRevealTiles(light, 1000)
    expect(tiles).toHaveLength(light.cols * light.rows)
    expect(tiles.every((tile) => tile.opacity === 0)).toBe(true)
  })


  it('sends no reveal prop for a level with no reveal field', () => {
    renderToString(
      <LevelPlay level={makeLevel()} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(traceCanvasProbe.current?.reveal).toBeUndefined()
  })

  // The harness cannot re-render after `renderToString` returns (this file's
  // own header comment), so `onFrame`'s effect on `revealState` is not
  // observable through a second render — only that the wiring RUNS, the
  // same constraint every other `onFrame` wiring test above already accepts.
  it('advances the reveal fold on onFrame without throwing, for both erase and light', () => {
    for (const reveal of [erase, light]) {
      const level = makeRevealLevel(reveal)
      renderToString(
        <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      const onFrame = traceCanvasProbe.current?.onFrame as (
        points: TracePoint[],
        drawing: boolean,
        timeMs: number,
      ) => void
      expect(typeof onFrame).toBe('function')
      expect(() => onFrame([{ x: 500, y: 300 }], true, 200)).not.toThrow()
      expect(() => onFrame([{ x: 500, y: 300 }, { x: 520, y: 320 }], true, 400)).not.toThrow()
      // Finger up: the same branch that resets `seen`/`point` for the reveal
      // fold (design.md §4.2, "the light goes out when the finger lifts").
      expect(() => onFrame([], false, 500)).not.toThrow()
    }
  })

  it('restartRun\'s reveal reset does not throw when a contact resets a reveal-bearing run', () => {
    // Synthetic only: no shipped reveal-grid level sets `resetOnContact`
    // (design.md §5.2's `resetOnContact: false` on all twelve) — this
    // fixture exercises `onFrame`'s `restartRun()` branch, which resets
    // `revealState` to `EMPTY_REVEAL` alongside everything else it resets.
    const level = makeRevealLevel(erase, { resetOnContact: true, corridorWidth: 40 })
    renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const onFrame = traceCanvasProbe.current?.onFrame as (
      points: TracePoint[],
      drawing: boolean,
      timeMs: number,
    ) => void
    // Two throttled samples so `contactTick`'s own debounce has a chance to
    // latch a reset — the exact threshold is `resetOnContact.ts`'s own
    // contract; this only proves the reveal-aware branch runs without error.
    expect(() => {
      onFrame([{ x: 500, y: 300 }], true, 200)
      onFrame([{ x: 500, y: 300 }], true, 400)
      onFrame([{ x: 500, y: 300 }], true, 600)
    }).not.toThrow()
  })



  it('resolves inkPolicy to none for erase reveal levels (T6: the finger only cleans, no ink trail)', () => {
    const level = makeRevealLevel(erase)
    renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(traceCanvasProbe.current?.inkPolicy satisfies unknown).toBe('none' satisfies InkRenderPolicy)
  })

  it('resolves inkPolicy to none for light reveal levels', () => {
    const level = makeRevealLevel(light)
    renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(traceCanvasProbe.current?.inkPolicy satisfies unknown).toBe('none' satisfies InkRenderPolicy)
  })

  it('keeps settled inkPolicy for ordinary mark-making levels', () => {
    renderToString(
      <LevelPlay level={makeLevel()} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(traceCanvasProbe.current?.inkPolicy satisfies unknown).toBe('settled' satisfies InkRenderPolicy)
  })
  it("resolves inkColor to the night backdrop's own TORCH_CHALK", () => {
    const level = makeRevealLevel(
      { mode: 'light', cols: 15, rows: 9, radius: 200, objects: [] },
      { id: 'night-fixture' },
    )
    renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(traceCanvasProbe.current?.inkColor).toBe(TORCH_CHALK)
  })

  it('resolves inkColor to undefined (MUD_INK/INK_COLOR default) for a reveal level with no backdrop ink', () => {
    const level = makeRevealLevel(erase)
    renderToString(
      <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    // `test-level` (this fixture's id) resolves to no adventure/backdrop at
    // all through the REAL `backdropFor`, so `inkColor` is `undefined` —
    // exactly the byte-identical default every non-world level already had.
    expect(traceCanvasProbe.current?.inkColor).toBeUndefined()
  })
})

// Voice narration (docs/18 D1/D24/D26, "Todo se escucha"; adventure-flow-
// and-map-guidance T7). `resultSpeechLine` is the pure half — directly
// testable, unlike the `useEffect` that calls `speak()` with its result on
// a live `attempt`, which needs a real pointer release this harness cannot
// produce (this file's own header: `onFrame`/`onRelease` are not
// observable through `renderToString`).
describe('resultSpeechLine (adventure-flow-and-map-guidance T7; docs/25 §7 1.1)', () => {
  it('is null for an approved attempt with no reveal mode and no coach line (a routed/lettered level)', () => {
    expect(resultSpeechLine('test-level', undefined, true)).toBeNull()
  })

  it('is null for a non-approved attempt with no reveal mode and no coach line passed in', () => {
    expect(resultSpeechLine('test-level', undefined, false)).toBeNull()
  })

  it('speaks the exact erase success text, matching the on-screen .cv-result-pill wording', () => {
    expect(resultSpeechLine('glass1', 'erase', true)).toBe(eraseResultMessage('glass1', true))
    expect(resultSpeechLine('sand1', 'erase', true)).toBe('¡Arena barrida!')
    expect(resultSpeechLine('glass3', 'erase', true)).toBe('¡Hojas juntadas!')
    expect(resultSpeechLine('sand3', 'erase', true)).toBe('¡Sendero limpio!')
  })

  it('speaks the exact light success text, matching the on-screen .cv-result-pill wording', () => {
    expect(resultSpeechLine('night1', 'light', true)).toBe('¡Descubrimiento brillante!')
  })

  // docs/25 §7 1.1 (P2-1): "Seguí limpiando el vidrio." etc. used to be text
  // only — this is the fix, reusing the exact `eraseResultMessage` string a
  // non-approved erase/light attempt already shows on screen.
  it('now also speaks the non-approval erase/glass/sand/mud hint, reusing the exact on-screen text', () => {
    expect(resultSpeechLine('glass1', 'erase', false)).toBe('Seguí limpiando el vidrio.')
    expect(resultSpeechLine('sand1', 'erase', false)).toBe('Seguí barriendo la arena.')
    expect(resultSpeechLine('glass3', 'erase', false)).toBe('Seguí juntando las hojas.')
    expect(resultSpeechLine('sand3', 'erase', false)).toBe('Seguí limpiando el sendero.')
    expect(resultSpeechLine('glass1', 'erase', false)).toBe(eraseResultMessage('glass1', false))
  })

  it('speaks the night "Encontraste N de M" hint only once the caller supplies lit/total', () => {
    expect(resultSpeechLine('night1', 'light', false)).toBeNull()
    expect(resultSpeechLine('night1', 'light', false, { lit: 0, total: 2 })).toBe(
      'Encontraste 0 de 2. Volvé a alumbrar las luces que faltan.',
    )
    expect(resultSpeechLine('night2', 'light', false, { lit: 1, total: 3 })).toBe(
      lightResultMessage(1, 3, false),
    )
  })

  it('speaks a classic (non-drawn-place) level\'s own coach line only when the caller passes one in', () => {
    expect(resultSpeechLine('f3-a', undefined, false)).toBeNull()
    expect(resultSpeechLine('f3-a', undefined, false, { coachLine: 'Quedate adentro del camino, despacito.' })).toBe(
      'Quedate adentro del camino, despacito.',
    )
  })

  it('never speaks a coach line on an approved classic attempt, matching the pre-existing behaviour', () => {
    expect(resultSpeechLine('f3-a', undefined, true, { coachLine: 'should never be reached' })).toBeNull()
  })
})

describe('lightResultMessage (docs/25 §7 1.1)', () => {
  it('is the fixed celebration on approval, independent of the counts', () => {
    expect(lightResultMessage(2, 2, true)).toBe('¡Descubrimiento brillante!')
    expect(lightResultMessage(0, 0, true)).toBe('¡Descubrimiento brillante!')
  })

  it('names the exact counts on a non-approved attempt', () => {
    expect(lightResultMessage(0, 2, false)).toBe('Encontraste 0 de 2. Volvé a alumbrar las luces que faltan.')
    expect(lightResultMessage(1, 3, false)).toBe('Encontraste 1 de 3. Volvé a alumbrar las luces que faltan.')
  })
})

// docs/25 §7 1.1's own anti-spam rule: "speak at most once per release…
// don't repeat the identical line on consecutive releases within a few
// seconds". `shouldSpeakAgain` is the pure gate the narration effect reads;
// directly testable with a plain elapsed-ms number, no fake clock needed.
describe('shouldSpeakAgain (docs/25 §7 1.1 anti-spam rule)', () => {
  it('always speaks a line that differs from the previous one, however recent', () => {
    expect(shouldSpeakAgain('Seguí limpiando el vidrio.', null, 0)).toBe(true)
    expect(shouldSpeakAgain('Seguí limpiando el vidrio.', 'Encontraste 0 de 2…', 1)).toBe(true)
  })

  it('withholds the identical line again before the cooldown has passed', () => {
    expect(shouldSpeakAgain('Seguí limpiando el vidrio.', 'Seguí limpiando el vidrio.', 100)).toBe(false)
    expect(shouldSpeakAgain('Seguí limpiando el vidrio.', 'Seguí limpiando el vidrio.', 3999)).toBe(false)
  })

  it('allows the identical line again once the cooldown has fully passed', () => {
    expect(shouldSpeakAgain('Seguí limpiando el vidrio.', 'Seguí limpiando el vidrio.', 4000)).toBe(true)
    expect(shouldSpeakAgain('Seguí limpiando el vidrio.', 'Seguí limpiando el vidrio.', 9000)).toBe(true)
  })

  it('honours a custom cooldown window', () => {
    expect(shouldSpeakAgain('x', 'x', 999, 1000)).toBe(false)
    expect(shouldSpeakAgain('x', 'x', 1000, 1000)).toBe(true)
  })
})

// SpeakButton wiring for the level's own hint (docs/18 D1/D24/D26; T7). This
// is the fix for D24 (bee: "sin consigna") and D26 (erizo: "sin consigna")
// — both are drawnPlace levels whose written `.cv-hint` is suppressed by
// Orchestrator Correction C1, so the button (and the `useNarration` call
// that speaks it on mount, not observable here) is the ONLY on-screen
// affordance for their instruction today.
describe('LevelPlay hint SpeakButton (adventure-flow-and-map-guidance T7)', () => {
  it('renders a SpeakButton, aria-label="Escuchar", for a drawnPlace level with no written hint (bee)', () => {
    const html = renderToString(
      <LevelPlay level={getLevel('bee1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const body = html.replace(/<style>[\s\S]*?<\/style>/, '')
    expect(body).toContain('aria-label="Escuchar"')
    // D24's own complaint: no written hint at all for this level.
    expect(body).not.toContain('class="cv-hint"')
  })

  it('renders a SpeakButton, aria-label="Escuchar", for a drawnPlace level with no written hint (erizo/hedgehog, D26)', () => {
    const html = renderToString(
      <LevelPlay level={getLevel('hedgehog1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const body = html.replace(/<style>[\s\S]*?<\/style>/, '')
    expect(body).toContain('aria-label="Escuchar"')
    expect(body).not.toContain('class="cv-hint"')
  })

  it('renders a SpeakButton, aria-label="Escuchar", for an ordinary (non-drawnPlace) level too, alongside its written hint', () => {
    const html = renderToString(
      <LevelPlay level={makeLevel()} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const body = html.replace(/<style>[\s\S]*?<\/style>/, '')
    expect(body).toContain('aria-label="Escuchar"')
    expect(body).toContain('class="cv-hint"')
  })

  it('sits inside .cv-head-right, grouped with the title, at the row\'s own right end — never inside .cv-head-wide\'s centred sign/bar slot', () => {
    const html = renderToString(
      <LevelPlay level={getLevel('glass1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const body = html.replace(/<style>[\s\S]*?<\/style>/, '')
    const rightGroupOpen = body.indexOf('class="cv-head-right"')
    const speakOpen = body.indexOf('aria-label="Escuchar"')
    const headClose = body.indexOf('</header>')
    expect(rightGroupOpen).toBeGreaterThanOrEqual(0)
    expect(speakOpen).toBeGreaterThan(rightGroupOpen)
    expect(speakOpen).toBeLessThan(headClose)
  })

  it('LAYOUT_CSS keeps .cv-head-right from adding height to the row (no min-height/padding of its own)', () => {
    expect(LAYOUT_CSS).toMatch(/\.cv-head-right\s*\{[^}]*flex:\s*0 0 auto;/)
  })
})

describe('LevelPlay stable result row and QA hooks (adventure-flow-and-map-guidance T3)', () => {
  // T3 revision (orchestrator QA regression): this file's first fix reserved
  // `.cv-result`'s min-height for the erase/light message from the very
  // first render, which stopped the shrink-on-success defect (D13) but
  // introduced a new one — the reservation itself cost `.cv-sheet` a
  // PERMANENT slice of height instead of only losing it on success
  // (measured 592px -> 522px tall becoming a flat 522px always, at
  // 1280x720). The message is now an absolutely positioned overlay INSIDE
  // `.cv-sheet` (`.cv-result-pill`, gated on `attempt` exactly as it was
  // pre-T3) instead of a row in the flex column, so nothing is reserved at
  // all: before any attempt, no such element exists in the markup.
  it('never renders the erase-level result pill before an attempt exists, so nothing is reserved inside .cv-sheet (D13)', () => {
    const html = renderToString(
      <LevelPlay level={getLevel('glass1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const body = html.replace(/<style>[\s\S]*?<\/style>/, '')
    expect(body).not.toContain('cv-result-pill')
    expect(body).toContain('class="cv-sheet"')
  })

  it('never renders the light-level result pill before an attempt exists either (D13)', () => {
    const html = renderToString(
      <LevelPlay level={getLevel('night1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const body = html.replace(/<style>[\s\S]*?<\/style>/, '')
    expect(body).not.toContain('cv-result-pill')
    expect(body).toContain('class="cv-sheet"')
  })

  it('defines the result pill as an absolutely positioned, non-interactive overlay, and leaves the non-drawnPlace result row untouched', () => {
    expect(LAYOUT_CSS).toMatch(/\.cv-result-pill\s*\{\s*position:\s*absolute;/)
    expect(LAYOUT_CSS).toContain('pointer-events: none;')
    // The ordinary (non-drawnPlace) pillars/coach section is exactly the
    // pre-T3 rule — still a reserved flex row with its own min-height,
    // untouched by this revision.
    expect(LAYOUT_CSS).toContain(
      '.cv-result { flex: 0 0 auto; min-height: 96px; display: flex; flex-direction: column; justify-content: center; color: #22303a; }',
    )
  })

  it('stamps the level id onto the root main element for outside-in QA hooks', () => {
    const glass1Html = renderToString(
      <LevelPlay level={getLevel('glass1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(glass1Html).toContain('data-level-id="glass1"')

    const plainHtml = renderToString(
      <LevelPlay level={makeLevel()} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(plainHtml).toContain(`data-level-id="${makeLevel().id}"`)
  })

  it('never marks the button cv-next-ready with no attempt, and defines the ready styling in LAYOUT_CSS (D21)', () => {
    // `attempt` can only become non-null through a live pointer release
    // (`onRelease`), which this file's own header comment records as
    // unobservable through a second `renderToString` pass — so the DEFAULT,
    // pre-attempt render is what a unit test can prove: disabled, never
    // cv-next-ready. The APPROVED state (cv-next-ready actually visible,
    // solid green, pulsing) is real-browser-only proof, left to the
    // orchestrator's visual QA — the same split the sheet's own stable-box
    // claim above already accepts.
    //
    // T7 (prewriting-stage-completion): a DRAWN PLACE (e.g. `glass1`) no
    // longer renders this button at all — approval now auto-advances
    // through `onNext` instead of waiting for a tap (see `celebrating` in
    // `LevelPlay.tsx`). `.cv-next-ready`/`.cv-btn-off` only survive for a
    // classic (non-drawnPlace) level, which keeps the manual button.
    const html = renderToString(
      <LevelPlay level={makeLevel()} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const body = html.replace(/<style>[\s\S]*?<\/style>/, '')
    expect(body).not.toContain('cv-next-ready')
    expect(body).toContain('cv-btn-off')

    // And a drawn place renders neither class for this button, because it
    // renders no such button at all.
    const drawnHtml = renderToString(
      <LevelPlay level={getLevel('glass1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const drawnBody = drawnHtml.replace(/<style>[\s\S]*?<\/style>/, '')
    expect(drawnBody).not.toContain('cv-next-ready')
    expect(drawnBody).not.toContain('cv-btn-off')

    expect(LAYOUT_CSS).toContain('.cv-next-ready {')
    expect(LAYOUT_CSS).toContain('transform: scale(1.15);')
    expect(LAYOUT_CSS).toContain('animation: cv-next-pulse 1.4s ease-in-out infinite;')
    expect(LAYOUT_CSS).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.cv-next-ready \{ animation: none; \}\s*\}/)
  })
})

describe('LevelPlay T7 (prewriting-stage-completion): full-viewport backdrop, marker-style chrome, auto-advance', () => {
  // T7 REWORK (orchestrator review, "the art is drawn twice"): the separate
  // CSS `.cv-backdrop-fill` layer is gone. The full-viewport picture is now
  // entirely `TraceCanvas`'s own concern (`canvas/TraceCanvas.tsx`'s
  // `expandToAspect`/`expandHeightToAspect`, exercised directly by
  // `TraceCanvas.test.tsx`) — LevelPlay's own job shrinks to handing it the
  // SAME `backdrop` prop it always did, which `traceCanvasProbe` (this
  // file's own header) lets this test read directly instead of guessing at
  // rendered pixels.
  it('hands TraceCanvas the adventure backdrop exactly as before — the full-viewport fill is entirely the canvas\'s own concern now', () => {
    renderToString(
      <LevelPlay
        level={getLevel('duck-trail2')}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    const backdrop = traceCanvasProbe.current?.backdrop as { href: string } | undefined
    expect(backdrop?.href).toBe(SECTOR_BACKGROUND_ART.lagoon.href)
  })

  it('passes no backdrop to TraceCanvas for a classic (non-drawnPlace) level or a world-only one with no adventure backdrop', () => {
    renderToString(
      <LevelPlay level={makeLevel()} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(traceCanvasProbe.current?.backdrop).toBeUndefined()

    renderToString(
      <LevelPlay level={makeWorldOnlyLevel()} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(traceCanvasProbe.current?.backdrop).toBeUndefined()
  })

  it('styles every shared button and the result pill in the marker style — warm paper, thick dark outline, never a generic white pill', () => {
    // `.cv-btn` is the base every remaining chrome button shares (back,
    // demo/play, and — on a classic level only — Borrar/Siguiente), so
    // asserting it once covers all of them without re-asserting per button.
    expect(LAYOUT_CSS).toMatch(/\.cv-btn \{[^}]*border: 3px solid #decca6;[^}]*\}/)
    expect(LAYOUT_CSS).toMatch(new RegExp(`\\.cv-btn \\{[^}]*background: ${SHEET_PAPER};[^}]*\\}`))
    expect(LAYOUT_CSS).not.toMatch(/\.cv-btn \{[^}]*background: #ffffff;/)
    expect(LAYOUT_CSS).toMatch(/\.cv-result-pill \{[^}]*border: 3px solid #decca6;[^}]*\}/)
    expect(LAYOUT_CSS).toMatch(new RegExp(`\\.cv-result-pill \\{[^}]*background: ${SHEET_PAPER};[^}]*\\}`))
  })

  it('drops the repeat ("Borrar") button entirely on a drawn place, keeping it only on a classic level', () => {
    const drawnHtml = renderToString(
      <LevelPlay level={getLevel('glass1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(drawnHtml.replace(/<style>[\s\S]*?<\/style>/, '')).not.toContain('Borrar')

    const classicHtml = renderToString(
      <LevelPlay level={makeLevel()} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(classicHtml).toContain('Borrar')
  })

  it('renders no celebration pill or skip target before any attempt is made, and defines both in LAYOUT_CSS', () => {
    // `celebrating` (`drawnPlace && attempt?.approved`) is false on every
    // fresh mount — the same "default, pre-attempt render" constraint the
    // cv-next-ready test above documents. The approved-and-celebrating
    // render (the check-mark pill, the full-screen skip target actually
    // appearing) is real-browser-only proof, left to the orchestrator's
    // visual QA and the browser trace-to-completion run.
    const html = renderToString(
      <LevelPlay level={getLevel('glass1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const body = html.replace(/<style>[\s\S]*?<\/style>/, '')
    expect(body).not.toContain('cv-result-pill-icon')
    expect(body).not.toContain('cv-celebrate-skip')

    expect(LAYOUT_CSS).toContain('.cv-result-pill-icon {')
    expect(LAYOUT_CSS).toContain('.cv-celebrate-skip {')
    // The skip target sits under the dev-only skip button's own z-index
    // (`GameScreen.tsx`'s `DEV_SKIP_BUTTON`, 9999) so that corner keeps
    // working untouched, and above everything else on this screen.
    expect(LAYOUT_CSS).toMatch(/\.cv-celebrate-skip \{[^}]*z-index: 5;[^}]*\}/)
  })
})

describe('LevelPlay docs/16 wooden zoo signs (finish-mvp-roadmap U14)', () => {
  // Only the three ids adventure-flow-and-map-guidance T1 KEEPS in an
  // `ADVENTURES` row: each still resolves its enclosure's backdrop
  // (`zoo/backdrops.ts`'s `backdropFor`), which is what makes `drawnPlace`
  // true and the surrounding chrome render as icons rather than plain text —
  // the precondition this test's strict zero-uncaptioned audit relies on.
  const signLevels = [
    ['glass1', SIGN_ART.fish.href, 'PECES'],
    ['sand1', SIGN_ART.turtles.href, 'TORTUGAS'],
    ['glass3', SIGN_ART.monkeys.href, 'MONOS'],
  ] as const

  it.each(signLevels)('%s renders its approved framed CaptionedArt inside the head row, beside the back button', (levelId, href, label) => {
    const html = renderToString(
      <LevelPlay level={getLevel(levelId)} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const body = html.replace(/<style>[\s\S]*?<\/style>/, '')

    expect(body).toContain('class="cv-captioned cv-level-zoo-sign"')
    expect(body).toContain(`data-art="${href}"`)
    expect(body).toContain(`<span class="cv-caption">${label}</span>`)
    // T3 revision (orchestrator QA regression): the sign's own dedicated row
    // (T5's first pass) cost .cv-sheet a permanent ~84px of height. It now
    // lives INSIDE .cv-head, right after the back button and still closed
    // out before .cv-sheet ever opens.
    expect(body.indexOf('cv-level-zoo-sign')).toBeGreaterThan(body.indexOf('cv-btn-back'))
    expect(body.indexOf('cv-level-zoo-sign')).toBeLessThan(body.indexOf('</header>'))
    expect(body.indexOf('</header>')).toBeLessThan(body.indexOf('class="cv-sheet"'))

    const audit = auditCaptions(html)
    expect(audit.captioned).toContain(label)
    expect(audit.uncaptioned).toEqual([])
    expect(audit.imagelessContainers).toEqual([])
  })

  // (Previously: `glass2`/`sand2`/`glass4` were asserted alongside the three
  // above, with the SAME strict zero-uncaptioned audit — each still
  // resolved a backdrop before T1. Adventure-flow-and-map-guidance T1 drops
  // all three from every `ADVENTURES` row (`zoo/adventures.ts`), so
  // `backdropFor` now resolves `undefined` for them: `drawnPlace` goes
  // false, and the chrome falls back to the same plain-text buttons and
  // visible hint paragraph every other non-"place" level already uses —
  // `f1-libre`, the hen trails — never held to a zero-uncaptioned claim
  // either. The sign itself still renders correctly — `PROLOGUE_ZOO_SIGNS`
  // keeps these ids as harmless extra keys (docs/16 §9's own script) — so
  // only that narrower claim is asserted for these three now.)
  it.each([
    ['glass2', SIGN_ART.fish.href, 'PECES'],
    ['sand2', SIGN_ART.turtles.href, 'TORTUGAS'],
    ['glass4', SIGN_ART.monkeys.href, 'MONOS'],
  ] as const)('%s still renders its approved framed CaptionedArt, even though T1 dropped it from every adventure', (levelId, href, label) => {
    const html = renderToString(
      <LevelPlay level={getLevel(levelId)} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const body = html.replace(/<style>[\s\S]*?<\/style>/, '')

    expect(body).toContain('class="cv-captioned cv-level-zoo-sign"')
    expect(body).toContain(`data-art="${href}"`)
    expect(body).toContain(`<span class="cv-caption">${label}</span>`)
    expect(body.indexOf('cv-level-zoo-sign')).toBeGreaterThan(body.indexOf('cv-btn-back'))
    expect(body.indexOf('cv-level-zoo-sign')).toBeLessThan(body.indexOf('class="cv-sheet"'))

    const audit = auditCaptions(html)
    expect(audit.captioned).toContain(label)
    expect(audit.imagelessContainers).toEqual([])
  })

  it('does not add a sign to the sendero, night, or ordinary level families', () => {
    for (const level of [getLevel('sand3'), getLevel('night2'), makeLevel()]) {
      const html = renderToString(
        <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      expect(html.replace(/<style>[\s\S]*?<\/style>/, ''), level.id).not.toContain('cv-level-zoo-sign')
    }
  })

  it('centres the sign inside the head row (never its own row) and clips only the duplicated DOM glyphs', () => {
    // T3 revision (orchestrator QA regression): T5's first pass gave the
    // sign its own row above the sheet, which read correctly in the DOM
    // shape but cost .cv-sheet a permanent ~84px of height on every
    // enclosure level (measured 1252x592 -> 1252x438 at 1280x720). It is now
    // absolutely positioned and centred INSIDE .cv-head — the row the back
    // button already occupies — so it costs that row nothing and never
    // reaches .cv-sheet at all.
    expect(LAYOUT_CSS).toContain('.cv-head { position: relative;')
    expect(LAYOUT_CSS).toMatch(/\.cv-level-zoo-sign\s*\{\s*position:\s*absolute;\s*left:\s*50%;\s*top:\s*50%;\s*transform:\s*translate\(-50%,\s*-50%\);/)
    expect(LAYOUT_CSS).toContain('.cv-play-portrait-guided .cv-level-zoo-sign { display: none; }')
    // The sr-only caption clipping is unchanged by the move.
    expect(LAYOUT_CSS).toContain('.cv-level-zoo-sign .cv-caption {')
    expect(LAYOUT_CSS).toContain('clip: rect(0, 0, 0, 0);')
  })

  it('keeps the sign markup in the document under portrait guidance, governed by its own cv-level-zoo-sign hide rule (Back stays visible)', () => {
    vi.stubGlobal('window', {
      location: { search: '' },
      matchMedia: () => ({
        matches: true,
        media: '',
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    })
    try {
      const html = renderToString(
        <LevelPlay level={getLevel('glass1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      expect(html).toContain('cv-play-portrait-guided')
      expect(html).toContain('cv-level-zoo-sign')
      // Back stays in normal flow and visible under portrait guidance
      // (pre-existing contract, unaffected by the sign living in the same
      // header row now).
      expect(html).toContain('cv-btn-back')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('crops the sign to SIGN_CROP_HEIGHT via the outer svg viewBox/height, never the image element underneath', () => {
    const html = renderToString(
      <LevelPlay level={getLevel('glass1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const body = html.replace(/<style>[\s\S]*?<\/style>/, '')
    const svgMatch = body.match(/<svg viewBox="([^"]+)" width="([^"]+)" height="([^"]+)" aria-hidden="true" focusable="false"><svg [^>]*height="(\d+(?:\.\d+)?)"[^>]*data-art="\/art\/sign-fish\.png"/)
    expect(svgMatch, body).toBeTruthy()
    const [, viewBox, , outerHeight, imageHeight] = svgMatch!
    // The outer svg (and its viewBox) is cropped to SIGN_CROP_HEIGHT...
    expect(Number(outerHeight)).toBe(SIGN_CROP_HEIGHT)
    expect(viewBox.trim().split(/\s+/)[3]).toBe(String(SIGN_CROP_HEIGHT))
    // ...while the image underneath still draws at the full, uncropped
    // SIGN_SIZE — it is the outer viewBox that stops covering its bottom
    // slice, never a smaller image.
    expect(Number(imageHeight)).toBe(SIGN_SIZE)
    expect(SIGN_CROP_HEIGHT).toBeLessThan(SIGN_SIZE)
  })
})

// The `?debug=estela:<k>` flag is the ONLY way to see this family's mechanic
// in a still frame — no screenshot can draw a finger path. A4's argument is
// that one number drives every render fact the flag produces, so a capture
// cannot tell two stories at once. `debugCarrier` was written and unit-tested
// for exactly that and then never called: the captures showed the trail
// running to the second flower while the bee sat at the start, which reads as
// "she did not follow" — the opposite of the sentence the family teaches
// (`docs/14` §10, "la abeja lo sigue inmediatamente"). A green test on an
// unreachable function is paso E's own lesson (`docs/13` §4 decision 7), so
// these assertions reach the SCREEN's prop, never the helper.
describe('LevelPlay ?debug=estela:<k> parks the bee on the trail it draws (A4)', () => {
  function renderWithSearch(levelId: string, search: string) {
    vi.stubGlobal('window', { location: { search } })
    try {
      renderToString(
        <LevelPlay
          level={getLevel(levelId)}
          record={EMPTY_RECORD}
          onAttempt={noop}
          onNext={noop}
          onBack={noop}
        />,
      )
      return traceCanvasProbe.current
    } finally {
      vi.unstubAllGlobals()
    }
  }

  it('puts the bee on the LAST point of the trail the same k draws, for every k', () => {
    const bee4 = getLevel('bee4')
    const stops = bee4.waypoints!.stops
    for (let k = 0; k <= stops.length + 1; k++) {
      const probe = renderWithSearch('bee4', `?debug=estela:${k}`)
      const trail = probe?.completedStrokes as readonly (readonly { x: number; y: number }[])[]
      const drawn = trail[trail.length - 1]
      expect(
        probe?.carrier,
        `estela:${k} drew a trail the bee is not standing on — the capture would read as "she did not follow"`,
      ).toEqual(drawn[drawn.length - 1])
    }
  })

  it('leaves the bee at the authored start when k is 0, so the untouched frame is honest', () => {
    const bee4 = getLevel('bee4')
    expect(renderWithSearch('bee4', '?debug=estela:0')?.carrier).toEqual(bee4.waypoints!.start)
  })

  it('moves the bee to a DIFFERENT point once k passes a flower — the assertion is not vacuous', () => {
    const bee4 = getLevel('bee4')
    const at0 = renderWithSearch('bee4', '?debug=estela:0')?.carrier
    const at2 = renderWithSearch('bee4', '?debug=estela:2')?.carrier
    expect(at2).not.toEqual(at0)
    expect(at2).toEqual({ x: bee4.waypoints!.stops[1].x, y: bee4.waypoints!.stops[1].y })
  })

  it('leaves the carrier on its own resting start with no flag, so shipped behaviour is untouched', () => {
    const bee4 = getLevel('bee4')
    expect(renderWithSearch('bee4', '')?.carrier).toEqual(bee4.waypoints!.start)
    expect(renderWithSearch('duck-trail2', '')?.carrier).toBeTruthy()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// verify-report R1 (`sdd/dolphin-zigzag-scrolling-screen`): the
// `scrolling-camera` spec scenario "Restarting resets the origin" had zero
// covering test at the layer where the reset actually happens. `LevelPlay`
// wired the reseed at three call sites (mount, `resetSurface`, `restartRun`)
// with a hand-copied ternary; `restartRun`'s own copy was the one the apply
// phase found missing and fixed with no regression test. `vitest` runs on
// `node` — no jsdom, no rAF — so a live restart cannot be driven through a
// real stroke here (this file's own header comment: state dispatches after
// a completed `renderToString` call are no-ops on the server). The seam that
// DOES work on `node`: extract the shared reseed into one pure, exported
// function (`seedCameraFor`) and prove (a) its own semantics directly, and
// (b) that exactly three source call sites still invoke it BY NAME — a
// count that drops from 3 to 2 the instant a future edit removes the
// `restartRun` call the way the original defect did.
// ─────────────────────────────────────────────────────────────────────────────
describe('seedCameraFor (scrolling-camera capability, design.md §2.4; verify-report R1)', () => {
  it('returns 0 for a level with no camera field, regardless of any debug seed', () => {
    const level = getLevel('duck-trail2')
    const target = buildLevelTarget(level)
    expect(target.viewWidth).toBe(target.viewBoxWidth)
    expect(seedCameraFor(level, target, '')).toBe(0)
    expect(seedCameraFor(level, target, '?debug=camara:400')).toBe(0)
  })

  // No shipped level scrolls any more (ronda-psicopedagoga T5); the camera
  // seed is proven on a wide fixture route.
  const wideLevel = (cycles: number, x1: number) => ({
    ...getLevel('dolphin3'),
    paths: [wave({ x0: 80, x1, y: 300, amplitude: 160, cycles })],
    camera: { viewWidth: 1000, lead: 0.5 },
  })

  it('seeds the origin at 0 with no debug flag, on a camera level', () => {
    const level = wideLevel(5, 1480)
    const target = buildLevelTarget(level)
    expect(seedCameraFor(level, target, '')).toBe(0)
  })

  it('seeds the origin from ?debug=camara:<x>, the same clamp the live rAF floor uses', () => {
    const level = wideLevel(5, 1480)
    const target = buildLevelTarget(level)
    expect(seedCameraFor(level, target, '?debug=camara:280')).toBe(280)
  })

  it('clamps a seed past the route extent to viewBoxWidth − viewWidth, never the raw seed', () => {
    const level = wideLevel(7, 2040)
    const target = buildLevelTarget(level)
    expect(seedCameraFor(level, target, '?debug=camara:9999')).toBe(target.viewBoxWidth - target.viewWidth)
  })
})

describe('LevelPlay camera reseed call-site guard (verify-report R1: restartRun once skipped the reseed)', () => {
  it('calls seedCameraFor(level, target, debugSearch) at exactly the three reset sites — mount, resetSurface, restartRun', () => {
    // `?raw` source read, the SAME technique `corridorTrack.test.ts`'s own
    // "corridorTick's own body is untouched by this change" guard uses: a
    // future edit that removes ANY of the three call sites (the exact
    // `restartRun` regression this test exists to catch) fails this
    // assertion by count, with no live DOM or rAF required.
    const modules = import.meta.glob('./LevelPlay.tsx', {
      eager: true,
      query: '?raw',
      import: 'default',
    })
    const source = Object.values(modules)[0] as string
    const calls = source.match(/seedCameraFor\(level, target, debugSearch\)/g) ?? []
    expect(calls).toHaveLength(3)
    // And the raw hand-copied ternary this helper replaced must be GONE —
    // proving the extraction actually happened, not merely that a fourth
    // call was added alongside the old inline copies.
    expect(source).not.toContain('seedCameraOrigin(cameraDebugOrigin(debugSearch)')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// `radial-spines` capability, design.md §6/§11.1 item 3: reset coverage by
// source-read count, `seedCameraFor`'s exact precedent above. `initialSpineState`
// must be called at exactly THREE sites — mount, `restartRun`, and (T30,
// `odd/tasks/prewriting-stage-completion.md`) a DEDICATED `[level.id,
// debugSearch]`-keyed effect that replaced the old `resetSurface` call site.
// That old site was removed on purpose, not lost by accident: `resetSurface`
// is a dependency of the level's combined mount effect, and its OWN identity
// changes on every adaptive-tolerance `record.widthFactor` update
// (`game/adaptiveTolerance.ts`) — which fires after the third consecutive
// un-approved release, and every hedgehog release except the very last is
// un-approved by construction (`minAccuracy: 100`, T19). Calling
// `initialSpineState` from inside `resetSurface` meant a hedgehog child's
// already-filled spines were silently wiped mid-attempt, with no wall touch
// and no explicit retry — caught live via a Playwright drag-by-drag replay,
// not guessed. This guard's own COUNT stays 3, and the removal regex below
// now targets the dedicated effect instead of `resetSurface`, but the
// invariant it protects is unchanged: never through the bare `EMPTY_SPINES`
// constant directly, at exactly three named sites.
// ─────────────────────────────────────────────────────────────────────────────
describe('LevelPlay spine reseed call-site guard (radial-spines capability, design.md §11.1 item 3)', () => {
  it('calls initialSpineState(level.spines, debugSearch) at exactly the three reset sites — mount, its own dedicated effect, restartRun', () => {
    const modules = import.meta.glob('./LevelPlay.tsx', {
      eager: true,
      query: '?raw',
      import: 'default',
    })
    const source = (Object.values(modules)[0] as string).replace(/\r\n/g, '\n')
    const calls = source.match(/initialSpineState\(level\.spines, debugSearch\)/g) ?? []
    expect(calls).toHaveLength(3)
    // Breaking this by deleting the `restartRun` call (this test's own RED
    // confirmation, tasks.md 8.10) makes the count fall 3 → 2 — asserted
    // directly against the same source text, so the drop is provable
    // without actually deleting the call from the shipped file.
    const withoutRestartRun = source.replace(
      /spineRef\.current = initialSpineState\(level\.spines, debugSearch\)\n\s*setSpineState\(spineRef\.current\)\n\s*\/\/ The route itself is starting over/,
      '// The route itself is starting over',
    )
    const callsAfterBreak = withoutRestartRun.match(/initialSpineState\(level\.spines, debugSearch\)/g) ?? []
    expect(callsAfterBreak).toHaveLength(2)
    // And no reset site assigns the bare `EMPTY_SPINES` constant directly —
    // `radial-spines` spec: "Reset Reseeds Through seedSpines at Every
    // Reset Site, Never the Bare Empty Constant".
    expect(source).not.toMatch(/spineRef\.current = EMPTY_SPINES/)
    expect(source).not.toMatch(/setSpineState\(EMPTY_SPINES\)/)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// T30 (`odd/tasks/prewriting-stage-completion.md`, browser QA on the
// hedgehog acceptance fix — "it detects fewer times than before"): a
// Playwright drag-by-drag replay against hedgehog1 found that `resetSurface`
// wiped every already-filled spine mid-attempt, with no wall touch and no
// explicit retry — `resetSurface` sits in the level's combined mount
// effect's own dependency array, and `resetSurface`'s identity churns on
// every adaptive-tolerance `record.widthFactor` change (`game/
// adaptiveTolerance.ts`), which fires after the third consecutive
// un-approved release — exactly what every hedgehog release except the last
// one is, by construction (`minAccuracy: 100`). This harness cannot drive a
// live re-render to reproduce the effect re-firing directly (this file's own
// header: no jsdom, no rAF, state dispatches after `renderToString` are
// no-ops) — the source-read guard above already proves the CORRECT three
// call sites; this one additionally proves the REGRESSION cannot silently
// come back through `resetSurface`'s own body, which is exactly how it
// shipped the first time.
// ─────────────────────────────────────────────────────────────────────────────
describe('LevelPlay resetSurface never reaches the spine latch again (T30 regression)', () => {
  it('resetSurface\'s own function body contains neither initialSpineState nor setSpineState', () => {
    const modules = import.meta.glob('./LevelPlay.tsx', {
      eager: true,
      query: '?raw',
      import: 'default',
    })
    const source = (Object.values(modules)[0] as string).replace(/\r\n/g, '\n')
    const start = source.indexOf('const resetSurface = useCallback((): void => {')
    expect(start).toBeGreaterThan(-1)
    // `resetSurface`'s own closing `}, [` — the same convention the call-site
    // guard above already relies on for `restartRun`'s own block boundary.
    const end = source.indexOf('\n  }, [', start)
    expect(end).toBeGreaterThan(start)
    const body = source.slice(start, end)
    expect(body).not.toContain('initialSpineState')
    expect(body).not.toContain('setSpineState')
    expect(body).not.toContain('spineRef.current')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// `radial-spines` capability, design.md §7/§11.1 item 2: the debug flag must
// reach `TraceCanvas`'s `spines` prop, not only `debugSpines`'s own return
// value — `debugCarrier`'s own lesson above (A4), restated for this family.
// ─────────────────────────────────────────────────────────────────────────────
// T19 follow-up (orchestrator screenshot review, `hedgehog1-04-all-but-
// last.png`/`hedgehog4-04-all-but-last.png`): the accepted spike's fill used
// to be `INK_COLOR` (near-black), indistinguishable from the hedgehog
// family's own night backdrop (also dark navy) — "the spines are nearly
// invisible". This holds the replacement fill/outline to the repo's own
// 55-luma law (`docs/09`, `MIN_BACKDROP_CONTRAST` in `zoo/backdrops.test.ts`)
// against every surface a spike can sit in front of, the same convention
// `backdrops.test.ts`'s own "SPINE_BACKDROPS ink law" suite already holds
// `TORCH_CHALK` to.
describe('LevelPlay — accepted spike fill/outline clears the 55-luma law (T19 follow-up)', () => {
  const MIN_BACKDROP_CONTRAST = 55 // docs/09:158, restated (zoo/backdrops.test.ts's own constant)
  // Both hedgehog PNGs' measured brightest opaque pixel (design.md §2
  // D1(b)/§10, restated from `zoo/backdrops.test.ts`'s own `BODY_BRIGHTEST`)
  // — the pale belly/snout a spike can sit in front of near the body edge.
  const BODY_BRIGHTEST = '#d5d5d5'

  function spikeColoursOf(): { fill: string; stroke: string } {
    const level = getLevel('hedgehog1')
    vi.stubGlobal('window', { location: { search: '?debug=espinas:1' } })
    try {
      renderToString(
        <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      const spines = traceCanvasProbe.current?.spines as { spikeFill: string; spikeStroke: string }
      return { fill: spines.spikeFill, stroke: spines.spikeStroke }
    } finally {
      vi.unstubAllGlobals()
    }
  }

  it('the spike fill clears the night backdrop (quiet and brightest) and the body brightest, each by at least 55 luma', () => {
    const { fill } = spikeColoursOf()
    const { quiet, brightest } = SPINE_BACKDROPS.hedgehog
    expect(Math.abs(luma(fill) - luma(quiet)), 'vs quiet').toBeGreaterThanOrEqual(MIN_BACKDROP_CONTRAST)
    expect(Math.abs(luma(fill) - luma(brightest)), 'vs brightest').toBeGreaterThanOrEqual(MIN_BACKDROP_CONTRAST)
    expect(Math.abs(luma(fill) - luma(BODY_BRIGHTEST)), 'vs body').toBeGreaterThanOrEqual(MIN_BACKDROP_CONTRAST)
    // Darker than the body's own belly, not a hole punched in it (a warm
    // brown spine reads as fur, a LIGHTER shape would read as damage).
    expect(luma(fill)).toBeLessThan(luma(BODY_BRIGHTEST))
  })

  it('the spike outline is the existing earned chalk tone, already proven to clear every backdrop surface', () => {
    const { stroke } = spikeColoursOf()
    expect(stroke).toBe(TORCH_CHALK)
  })

  it('is never INK_COLOR again — the exact regression this follow-up fixes', () => {
    const { fill, stroke } = spikeColoursOf()
    expect(fill).not.toBe(INK_COLOR)
    expect(stroke).not.toBe(INK_COLOR)
  })
})

describe('LevelPlay ?debug=espinas:<k> reaches the SCREEN\'s spines prop (radial-spines capability)', () => {
  const spinesFixture = {
    pose: 'curled' as const,
    body: { centre: { x: 500, y: 300 }, height: 300 },
    arc: { from: 0, to: 360 },
    count: 8,
    rules: { baseRadius: 30, tolDeg: 30, straightness: 0.85, lenMin: 80, lenMax: 160 },
  }

  function renderWithSearch(level: LevelConfig, search: string) {
    vi.stubGlobal('window', { location: { search } })
    try {
      renderToString(
        <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
      return traceCanvasProbe.current
    } finally {
      vi.unstubAllGlobals()
    }
  }

  it('seeds exactly k filled marks in the rendered probe.spines.marks, for every k', () => {
    const level = makeLevel({ kind: 'free', paths: [], spines: spinesFixture })
    for (let k = 0; k <= spinesFixture.count; k++) {
      const probe = renderWithSearch(level, `?debug=espinas:${k}`)
      const spines = probe?.spines as { marks: readonly { filled: boolean }[] } | undefined
      const filledCount = spines?.marks.filter((m) => m.filled).length
      expect(filledCount, `espinas:${k}`).toBe(k)
    }
  })

  it('renders every mark unfilled with no debug flag — shipped behaviour untouched', () => {
    const level = makeLevel({ kind: 'free', paths: [], spines: spinesFixture })
    const probe = renderWithSearch(level, '')
    const spines = probe?.spines as { marks: readonly { filled: boolean }[] } | undefined
    expect(spines?.marks.every((m) => !m.filled)).toBe(true)
  })

  it('renders no spines prop at all for a level with no spines field', () => {
    const level = makeLevel()
    const probe = renderWithSearch(level, '?debug=espinas:2')
    expect(probe?.spines).toBeUndefined()
  })

  // The defect the first captures showed: the flag lit k marks as earned and
  // drew NO ink, so `hedgehog1-debug.png` was a hedgehog with five glowing
  // anchors and zero spines — a frame the real game can never produce, and
  // useless for the one question the capture exists to answer. There is no
  // "spine" shape in `SpineLayer`; the spine IS the child's settled ink, so
  // the flag must reach `completedStrokes` too. Amendment 8 again
  // (`docs/13` §4): one number, every render fact. These assertions reach
  // the SCREEN's prop, never `debugSpineStrokes`'s return value — a green
  // test on an unreachable helper is exactly how `debugCarrier` shipped.
  const strokesOf = (probe: Record<string, unknown> | null) =>
    (probe?.completedStrokes ?? []) as readonly (readonly { x: number; y: number }[])[]

  it('adds exactly k extra strokes to probe.completedStrokes on a hedgehog level', () => {
    const level = getLevel('hedgehog1')
    const without = strokesOf(renderWithSearch(level, '')).length
    expect(strokesOf(renderWithSearch(level, '?debug=espinas:3')).length - without).toBe(3)
    expect(strokesOf(renderWithSearch(level, '?debug=espinas:0')).length - without).toBe(0)
    expect(
      strokesOf(renderWithSearch(level, '?debug=espinas:999')).length - without,
      'k past the anchor count clamps to the anchor count, the same way the marks do',
    ).toBe(level.spines!.count)
  })

  it('starts every drawn spine on the very anchor the same k marks as filled', () => {
    const level = getLevel('hedgehog1')
    const anchors = spineAnchors(level.spines!)
    for (let k = 0; k <= level.spines!.count; k++) {
      const probe = renderWithSearch(level, `?debug=espinas:${k}`)
      const all = strokesOf(probe)
      const drawn = all.slice(all.length - k)
      const marks = (probe?.spines as { marks: readonly { filled: boolean }[] }).marks
      const filled = marks.flatMap((m, i) => (m.filled ? [i] : []))
      expect(filled, `espinas:${k} lit the wrong number of marks`).toHaveLength(k)
      expect(
        drawn,
        `espinas:${k} lit ${k} marks but reached TraceCanvas with ${all.length} strokes — the ink never arrived`,
      ).toHaveLength(k)
      filled.forEach((anchorIndex, n) => {
        const stroke = drawn[n]
        expect(stroke).toHaveLength(2)
        expect(
          stroke[0],
          `espinas:${k} drew a spine that does not start on the anchor it lit — the capture would tell two stories`,
        ).toEqual({ x: anchors[anchorIndex].x, y: anchors[anchorIndex].y })
        // And it must actually leave the body, or the "spine" is a dot.
        expect(Math.hypot(stroke[1].x - stroke[0].x, stroke[1].y - stroke[0].y)).toBeGreaterThan(0)
      })
    }
  })

  it('leaves completedStrokes untouched with no flag, so shipped behaviour is unchanged', () => {
    for (const id of ['hedgehog1', 'hedgehog4']) {
      expect(strokesOf(renderWithSearch(getLevel(id), '')), id).toHaveLength(0)
    }
  })

  it('adds no spine strokes to a level that has no spines field', () => {
    const level = makeLevel({ kind: 'free', paths: [] })
    expect(strokesOf(renderWithSearch(level, '?debug=espinas:3'))).toHaveLength(0)
  })
})

describe('LevelPlay hedgehog demo plays roughly 2x faster (T13, tablet playtest #2: "very slow"), then shorter again (T19, third playtest: "still slow and ugly")', () => {
  const demoOf = (probe: Record<string, unknown> | null) =>
    (probe?.demo ?? []) as readonly { delay: number; duration: number }[]

  it('gives a spines level a demo step/duration well under a second, short and clear (T19)', () => {
    const hedgehog = getLevel('hedgehog1') // demo: true, spines.count === 8
    const html = renderToString(
      <LevelPlay level={hedgehog} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(html).toBeTruthy() // the demo phase renders without throwing
    const demo = demoOf(traceCanvasProbe.current)
    expect(demo.length).toBeGreaterThan(0)
    // T19: "one or two spines, each ≲0.6s" — DEMO_SPINES (spines.ts) is 2.
    expect(demo.length).toBeLessThanOrEqual(2)
    expect(demo[0].duration).toBeLessThanOrEqual(0.6)
    expect(demo[0].duration).toBeCloseTo(0.5, 5)
    if (demo.length > 1) {
      expect(demo[1].delay - demo[0].delay).toBeCloseTo(0.55, 5)
    }
  })

  it('leaves an ordinary routed level\'s demo pace untouched (1.6s duration, 1.7s step)', () => {
    const routed = makeLevel({ demo: true })
    renderToString(
      <LevelPlay level={routed} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const demo = demoOf(traceCanvasProbe.current)
    expect(demo.length).toBeGreaterThan(0)
    expect(demo[0].duration).toBeCloseTo(1.6, 5)
    if (demo.length > 1) {
      expect(demo[1].delay - demo[0].delay).toBeCloseTo(1.7, 5)
    }
  })
})

describe('LevelPlay portrait guidance (finish-mvp-roadmap U5)', () => {
  function renderWithPortrait(level: LevelConfig, portrait: boolean): string {
    vi.stubGlobal('window', {
      location: { search: '' },
      matchMedia: (media: string) => ({
        matches: portrait,
        media,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    })
    try {
      return renderToString(
        <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
      )
    } finally {
      vi.unstubAllGlobals()
    }
  }

  it('keeps rotate guidance out of the accessibility tree outside portrait', () => {
    const html = renderWithPortrait(makeLevel(), false)
    expect(html).not.toContain('class="cv-portrait-guidance"')
    expect(html).not.toContain('aria-describedby="cv-portrait-guidance"')
    expect(textOf(html)).not.toContain('Girá el dispositivo')
    expect(html).toContain('class="cv-sheet"')
  })

  it('declares rotate guidance as status in portrait while keeping Back and actions outside the guidance', () => {
    const html = renderWithPortrait(makeLevel(), true)
    expect(html).toContain('cv-play-portrait-guided')
    expect(html).toContain('class="cv-portrait-guidance"')
    expect(html).toContain('role="status"')
    expect(html).toContain('aria-live="polite"')
    expect(html).toContain('Girá el dispositivo')
    expect(html).toContain('class="cv-sheet"')
    expect(html).toContain('aria-describedby="cv-portrait-guidance"')
    expect(textOf(html)).toContain('‹ Volver')
    expect(textOf(html)).toContain('Borrar')
  })

  it('also explains portrait drawn-place levels whose sheet is hidden by the same responsive rule', () => {
    const html = renderWithPortrait(getLevel('duck-trail2'), true)
    expect(html).toContain('cv-play-portrait-guided')
    expect(html).toContain('class="cv-portrait-guidance"')
    expect(html).toContain('Girá el dispositivo')
    expect(html).toContain('aria-describedby="cv-portrait-guidance"')
    expect(html).toContain('class="cv-sheet"')
    expect(textOf(html)).not.toContain('Fase 1 ·')
  })
})

// T33 (`odd/tasks/prewriting-stage-completion.md`, "help a stuck child"):
// wiring checks — the actual timing (idleNudge.ts/idleNudgeCue.ts/
// revealGrid.ts's night hint) is proven directly, pure, elsewhere; this file
// can only see the FIRST render (renderToString runs no effects at all,
// this file's own header), so what is checkable here is exactly the
// synchronous initial state: `introCuePlaying`'s `useState` initializer
// reads `level.introCue` synchronously, so bee1/night1 show their cue on
// the very first frame with no timer involved.
describe('LevelPlay idle nudge / night hint wiring (T33)', () => {
  // `docs/25` P2-6 (tanda 1, item 1.4): the bee's one-shot hand gave way to a
  // real demo of the whole errand on every bee level.
  it('bee1..bee4 open on their route demo (bee → flowers → hive), with no competing intro cue', () => {
    for (const id of ['bee1', 'bee2', 'bee3', 'bee4']) {
      const level = getLevel(id)
      renderToString(<LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />)
      const demo = traceCanvasProbe.current?.demo as Array<{ d: string; delay: number }> | undefined
      expect(Array.isArray(demo), id).toBe(true)
      expect(demo?.length, id).toBe(level.waypoints!.stops.length + 1)
      expect(traceCanvasProbe.current?.idleCue ?? null, id).toBeNull()
    }
  })

  it('night1 shows its one-shot intro cue on first render, as a torch', () => {
    renderToString(
      <LevelPlay level={getLevel('night1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    const cue = traceCanvasProbe.current?.idleCue as { visual: string } | null | undefined
    expect(cue).toBeTruthy()
    expect(cue?.visual).toBe('torch')
  })

  // `docs/25` P2-6 (tanda 1, item 1.4): every night level, not only the first,
  // opens with night1's torch-sweep demo hand.
  it('night2..night4 show the same one-shot torch intro cue on first render', () => {
    for (const id of ['night2', 'night3', 'night4']) {
      renderToString(<LevelPlay level={getLevel(id)} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />)
      const cue = traceCanvasProbe.current?.idleCue as { visual: string } | null | undefined
      expect(cue, id).toBeTruthy()
      expect(cue?.visual, id).toBe('torch')
      // The intro, not the stuck-child nudge: the start dot does not insist.
      expect(traceCanvasProbe.current?.idleNudgeActive ?? false, id).toBe(false)
    }
  })

  it('an ordinary routed level shows no cue and no strengthened start pulse on first render', () => {
    renderToString(
      <LevelPlay level={getLevel('duck-trail1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(traceCanvasProbe.current?.idleCue ?? null).toBeNull()
    expect(traceCanvasProbe.current?.idleNudgeActive ?? false).toBe(false)
  })

  it('a light-reveal level forwards nightHint (null before any real search time has passed)', () => {
    renderToString(
      <LevelPlay level={getLevel('night2')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(traceCanvasProbe.current).toHaveProperty('nightHint')
    expect(traceCanvasProbe.current?.nightHint ?? null).toBeNull()
  })

  it('an erase-reveal (cleaning) level never receives a nightHint prop value', () => {
    renderToString(
      <LevelPlay level={getLevel('glass1')} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />,
    )
    expect(traceCanvasProbe.current?.nightHint ?? null).toBeNull()
  })

  it('hedgehog1 (a spines level, already `demo: true`) has an idle cue segment available for once its own demo ends', () => {
    // Wiring proof only — the demo itself keeps the sheet in 'demo' phase
    // (this file's own header: no effects run under renderToString, so the
    // demo->ready timeout never fires here). What is checkable synchronously
    // is that `idleCueForLevel` receives a real spine anchor to work with —
    // proven directly in `idleNudgeCue.test.ts`'s own `spineCue` suite.
    renderToString(
      <LevelPlay
        level={getLevel('hedgehog1')}
        record={EMPTY_RECORD}
        onAttempt={noop}
        onNext={noop}
        onBack={noop}
      />,
    )
    // Still in its own route demo on the very first frame — no idle cue yet.
    expect(traceCanvasProbe.current?.idleCue ?? null).toBeNull()
  })
})

// [T44, `docs/21` N2] The torch over a routed level (`level.torch`).
describe('torchView (T44, night-rastro)', () => {
  const route = [
    { x: 90, y: 300 },
    { x: 500, y: 200 },
    { x: 910, y: 400 },
  ]
  const torch = { radius: 130 }

  it('is absent on a level without a torch', () => {
    expect(torchView(undefined, route, { x: 1, y: 2 }, false, '#000')).toBeUndefined()
  })

  it('keeps a small glow on the start and the goal while the finger is up', () => {
    expect(torchView(torch, route, null, false, '#12161f')).toEqual({
      fill: '#12161f',
      sources: [
        { cx: 90, cy: 300, radius: TORCH_MARKER_GLOW },
        { cx: 910, cy: 400, radius: TORCH_MARKER_GLOW },
      ],
    })
  })

  it('adds the torch where the finger is', () => {
    const view = torchView(torch, route, { x: 400, y: 250 }, false, '#12161f')
    expect(view?.sources).toHaveLength(3)
    expect(view?.sources[2]).toEqual({ cx: 400, cy: 250, radius: 130 })
  })

  it('turns the lights on for the demo and once the level is approved', () => {
    expect(torchView(torch, route, { x: 400, y: 250 }, true, '#12161f')).toBeUndefined()
  })

  it('hands night-rastro no corridor and the night chalk ink; the lights stay on through the demo', () => {
    const level = getLevel('night-rastro')
    renderToString(<LevelPlay level={level} record={EMPTY_RECORD} onAttempt={() => {}} onNext={() => {}} onBack={() => {}} />)
    const props = traceCanvasProbe.current!
    expect(props.corridor).toBeUndefined()
    expect(props.inkColor).toBe(TORCH_CHALK)
    // The first render is the demo: the whole trail is shown in the light.
    expect(props.torch).toBeUndefined()
    // The same level without its torch draws the channel and the mud ink.
    renderToString(<LevelPlay level={{ ...level, torch: undefined }} record={EMPTY_RECORD} onAttempt={() => {}} onNext={() => {}} onBack={() => {}} />)
    expect(traceCanvasProbe.current!.corridor).toBeDefined()
    expect(traceCanvasProbe.current!.inkColor).not.toBe(TORCH_CHALK)
  })
})

// [T45, `docs/21` N5/N6] A segment level hands the canvas one start dot and
// one stop mark per segment, no single goal, and approves on the release that
// completes its LAST segment — each earlier release reports unapproved, and
// the latch survives whatever the canvas buffer holds.
describe('T45: segment levels (sheep-lana, turtle-huellas)', () => {
  for (const id of ['sheep-lana', 'turtle-huellas']) {
    it(`${id}: a start and a stop per segment, and approval on the last segment`, () => {
      const onAttempt = vi.fn<(a: LevelAttempt) => void>()
      const level = getLevel(id)
      renderToString(
        <LevelPlay level={level} record={EMPTY_RECORD} onAttempt={onAttempt} onNext={noop} onBack={noop} />,
      )
      const props = traceCanvasProbe.current
      const target = buildLevelTarget(level)
      const markers = props?.routeMarkers as readonly { start?: { x: number; y: number }; end: { x: number; y: number } }[]
      expect(markers).toHaveLength(target.routes.length)
      markers.forEach((m, i) => expect(m.start).toEqual(target.routes[i].polyline[0]))
      // [T45 follow-up] The octopus stands beside the segments, not on a start.
      const startArt = props?.startArt as { at?: { x: number; y: number } } | undefined
      expect(startArt?.at).toEqual(segmentOctopusFeet(target))
      markers.forEach((m, i) => expect(m.end).toEqual(target.routes[i].polyline.at(-1)))
      expect(props?.endMarker).toBeUndefined()
      expect(props?.endArt).toBeUndefined()

      const onRelease = props?.onRelease as (p: TracePoint[], t: string, all: TracePoint[][]) => void
      target.routes.forEach((route) => {
        const a = route.polyline[0]
        const b = route.polyline[route.polyline.length - 1]
        const stroke: TracePoint[] = Array.from({ length: 21 }, (_, i) => ({
          x: a.x + ((b.x - a.x) * i) / 20,
          y: a.y + ((b.y - a.y) * i) / 20,
          t: i * 16,
        })) as TracePoint[]
        // Only this stroke in the buffer: clear-on-failed-retry emptied it.
        onRelease(stroke, 'touch', [stroke])
      })
      expect(onAttempt.mock.calls.map(([a]) => a.approved)).toEqual(target.routes.map((_, i) => i === target.routes.length - 1))
    })
  }
})

describe('T45 follow-up: the line stays visible on a world level drawn over a brown channel', () => {
  it('turtle-huellas (turtles channel) takes the arena ink; earth-corridor world levels keep the mud', () => {
    const turtles = { channel: '#8a6f52', ink: '#f2efe6', inkDim: '#989896' }
    expect(worldInk(true, turtles)).toEqual({ ink: '#f2efe6', inkDim: '#989896' })
    expect(worldInk(true, undefined).ink).toBe('#8a6a4a')
    expect(worldInk(true, { channel: '#8a6f52' }).ink).toBe('#8a6a4a') // no ink of its own declared
    expect(worldInk(false, turtles)).toEqual({ ink: '#f2efe6', inkDim: '#989896' }) // turtle1..4
  })

  it('every ink actually drawn on a channel clears the 55-luma law on turtle-huellas and turtle1..4', () => {
    for (const id of ['turtle-huellas', 'turtle1', 'turtle2', 'turtle3', 'turtle4']) {
      const level = getLevel(id)
      renderToString(<LevelPlay level={level} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />)
      const ink = traceCanvasProbe.current?.inkColor as string
      const backdrop = traceCanvasProbe.current?.backdrop as { channel?: string } | undefined
      expect(backdrop?.channel, id).toBeDefined()
      expect(Math.abs(luma(ink) - luma(backdrop!.channel!)), id).toBeGreaterThanOrEqual(55)
    }
  })
})
