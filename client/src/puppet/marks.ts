// The clue marks in paper: a small set of flat shapes, repeated about 40 times along
// a trail (`docs/09` §5). Each is one path, so a level's whole trail costs its marks
// and nothing per frame. A mark is the trace left behind, never the animal that left
// it: the deduction must still have something to deduce (`docs/25` Tanda 2.1).
//
// Authored in a 100-unit box centred on the origin. A print points along +x, the way
// the trail's tangent turns it; anything else is free to tumble with the route.
import { CAT_FUR_SAMPLE_ART, CLUE_ART, type ClueKind } from '../detective/assets'
import { CLUE_DRAINED } from '../detective/palette'
import { ell, fmt, sampleAnchored, type Vec } from './geometry'

const MARK_BOX = 100

/** A mark is glued on whatever is under it, so it wears a thin paper edge: on the
 *  paper strip it vanishes, on the stone and the mud it is what keeps grey readable. */
export const MARK_EDGE_PAPER = '#fdfcf7'
export const MARK_EDGE_WIDTH = 11

export interface PaperMark {
  readonly d: string
  readonly fill: string
  /** A print of a walking thing: every other one is mirrored about its heading. */
  readonly alternates: boolean
  /** Height over width of the box it stands for: 1, it is drawn to fit its own. */
  readonly scale: number
  /** What it lies on, for a picture that has no path under it (the evidence card): a
   *  black print or a cream tuft would otherwise float on white paper, colourless. */
  readonly ground?: readonly PaperGround[]
}

export interface PaperGround {
  readonly d: string
  readonly fill: string
}

const blob = (...points: readonly Vec[]): string => {
  const n = points.length
  let d = `M${fmt(points[0][0])} ${fmt(points[0][1])}`
  for (let i = 0; i < n; i++) {
    const a = points[(i - 1 + n) % n]
    const b = points[i]
    const c = points[(i + 1) % n]
    const e = points[(i + 2) % n]
    d += `C${fmt(b[0] + (c[0] - a[0]) / 6)} ${fmt(b[1] + (c[1] - a[1]) / 6)} ${fmt(c[0] - (e[0] - b[0]) / 6)} ${fmt(c[1] - (e[1] - b[1]) / 6)} ${fmt(c[0])} ${fmt(c[1])}`
  }
  return `${d}Z`
}

/** One toe or finger, from `(x, y)` out at `angle` degrees. */
const digit = (x: number, y: number, angle: number, length: number, width: number): string => {
  const a = (angle * Math.PI) / 180
  const ux = Math.cos(a)
  const uy = Math.sin(a)
  const nx = -uy * width
  const ny = ux * width
  const tipX = x + ux * length
  const tipY = y + uy * length
  return (
    `M${fmt(x + nx)} ${fmt(y + ny)}L${fmt(tipX + nx * 0.8)} ${fmt(tipY + ny * 0.8)}` +
    `Q${fmt(tipX + ux * width * 1.5)} ${fmt(tipY + uy * width * 1.5)} ${fmt(tipX - nx * 0.8)} ${fmt(tipY - ny * 0.8)}` +
    `L${fmt(x - nx)} ${fmt(y - ny)}Z`
  )
}

/** Every polygon below is wound the way a toe from `digit` is, so a union of them fills solid. */
const polygon = (points: readonly Vec[]): string => `M${points.map(([x, y]) => `${fmt(x)} ${fmt(y)}`).join('L')}Z`

/** A bird's track: three long toes forward and a short one behind, all from one point. */
const hen = (spread: number): string =>
  digit(-22, 0, 0, 66, 7.5) + digit(-22, 0, spread, 56, 7) + digit(-22, 0, -spread, 56, 7) + digit(-22, 0, 180, 18, 6.5)

/** A polygon in the winding a toe from `digit` has, whichever way its points were given. */
const piece = (points: readonly Vec[], cut = false): string => {
  let sum = 0
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length]
    sum += x * ny - nx * y
  })
  // A cut is wound the other way, so the paper shows through it.
  return polygon(sum > 0 !== cut ? [...points].reverse() : points)
}

/** A polygon for an oval, many-sided enough to read round. */
const oval = (cx: number, cy: number, rx: number, ry: number, n = 14): Vec[] =>
  Array.from({ length: n }, (_, i): Vec => [cx + Math.cos((i / n) * Math.PI * 2) * rx, cy + Math.sin((i / n) * Math.PI * 2) * ry])

/** The classic duck print: a narrow heel, three toes spread wide and the skin between
 *  them cut in two deep scallops, so a toe reads as a toe. One solid piece, no slits.
 *  `fan` opens the toes a little. */
const web = (fan: number): string => {
  const p = (x: number, y: number): string => `${fmt(x)} ${fmt(y * fan)}`
  return (
    `M${p(-46, -6)}C${p(-26, -8)} ${p(-6, -24)} ${p(16, -46)}C${p(24, -54)} ${p(38, -46)} ${p(33, -35)}` +
    `C${p(17, -25)} ${p(13, -9)} ${p(40, -8)}C${p(53, -8)} ${p(53, 8)} ${p(40, 8)}` +
    `C${p(13, 9)} ${p(17, 25)} ${p(33, 35)}C${p(38, 46)} ${p(24, 54)} ${p(16, 46)}` +
    `C${p(-6, 24)} ${p(-26, 8)} ${p(-46, 6)}C${p(-54, 4)} ${p(-54, -4)} ${p(-46, -6)}Z`
  )
}

/** A rounded stick: a finger or a toe, one piece with its round end. */
const capsule = (x1: number, y1: number, x2: number, y2: number, w: number): Vec[] => {
  const a = Math.atan2(y2 - y1, x2 - x1)
  const cap = (x: number, y: number, from: number): Vec[] =>
    Array.from({ length: 5 }, (_, i): Vec => [x + Math.cos(from + (i / 4) * Math.PI) * w, y + Math.sin(from + (i / 4) * Math.PI) * w])
  return [...cap(x2, y2, a - Math.PI / 2), ...cap(x1, y1, a + Math.PI / 2)]
}

/** One clean hand print: a round palm, four round fingers fanned a little apart with
 *  thin even gaps, and the thumb out to the side. `fan` is how far they spread. */
const hand = (fan: number): string => {
  const reach = [25, 33, 35, 29]
  const fingers = reach.map((len, i) => {
    const a = ((i - 1.5) * fan * Math.PI) / 180
    const y = (i - 1.5) * 12.4
    return piece(capsule(0, y, Math.cos(a) * len, y + Math.sin(a) * len, 6))
  })
  const thumb = piece(capsule(-12, 16, -4 + fan * 0.3, 38, 7.4))
  return piece(oval(-15, 0, 26, 27, 22)) + fingers.join('') + thumb
}

/** A small round pad with four tiny claws. */
const paw = (fan: number): string =>
  blob([-18, -16], [8, -18], [18, 0], [8, 18], [-18, 16], [-24, 0]) +
  [-1.5, -0.5, 0.5, 1.5].map((u) => ell(24 + (1.6 - Math.abs(u)) * 5, u * fan, 6.5, 6.5)).join('')

/** The turtle's flat print: a broad pad and a fan of separate toes, so a big one in a
 *  speech bubble still reads as a foot and not as a stone. */
const flipper = (lean: number): string =>
  blob([-30, -14 + lean], [0, -20 + lean], [18, -8], [18, 8], [0, 20 - lean], [-30, 14 - lean]) +
  [-1.5, -0.5, 0.5, 1.5].map((u) => ell(32 - Math.abs(u) * 3, u * 15, 7.5, 6)).join('')

/** A hole in a shape: wound the other way round, so plain non-zero filling cuts it
 *  out and no fill rule has to travel to the three places a mark is drawn. */
const ringHole = (cx: number, cy: number, rx: number, ry: number, steps = 14): string => {
  let d = ''
  for (let i = 0; i <= steps; i++) {
    const a = (-i / steps) * Math.PI * 2
    d += `${i === 0 ? 'M' : 'L'}${fmt(cx + Math.cos(a) * rx)} ${fmt(cy + Math.sin(a) * ry)}`
  }
  return `${d}Z`
}

/** A thin curved cut, the way a light line lies on water. */
const shine = (cx: number, cy: number, r: number, from: number, to: number, width: number, steps = 8): string => {
  const outer: string[] = []
  const inner: string[] = []
  for (let i = 0; i <= steps; i++) {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180
    outer.push(`${fmt(cx + Math.cos(a) * (r + width))} ${fmt(cy + Math.sin(a) * (r + width) * 0.6)}`)
    inner.unshift(`${fmt(cx + Math.cos(a) * r)} ${fmt(cy + Math.sin(a) * r * 0.6)}`)
  }
  return `M${[...outer, ...inner].reverse().join('L')}Z`
}

/** Water on the ground: a wide spill, two shines cut across it and the drops it threw.
 *  A stone has neither shines nor drops flying off it. */
const puddle = (a: number, b: number): string =>
  blob([-48, 6], [-32, -22 + a], [2, -26], [38, -20 + b], [50, 8], [24, 30 - a], [-24, 28]) +
  shine(-6, 6, 26, 195, 285, 7) +
  shine(10, 2, 24, 20, 95, 7) +
  ell(40 + a * 0.5, -40 + b, 7, 9) +
  ell(-36 - a * 0.5, -38, 5, 6) +
  ell(48, 36 - a, 5, 5)

const drop = (): string => `M0 -44C12 -24 30 -8 30 12C30 32 16 42 0 42C-16 42 -30 32 -30 12C-30 -8 -12 -24 0 -44Z`

const turn = (points: readonly Vec[], degrees: number): Vec[] => {
  const a = (degrees * Math.PI) / 180
  return points.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)])
}

/** A plump seed, pointed at one end and round at the other. */
const kernel = (x: number, y: number, r: number, angle: number): string => {
  const w = r * 0.64
  const body = turn([[r * 0.92, 0], [r * 0.35, -w * 0.96], [-r * 0.5, -w], [-r, 0], [-r * 0.5, w], [r * 0.35, w * 0.96]], angle).map(([px, py]): Vec => [px + x, py + y])
  return blob(...body)
}

/** A little heap of seeds, each one a hair apart from its neighbours: grains lying where
 *  a bird has been eating, not a scatter of petals. `tilts` turns each seed a little. */
const mound = (tilts: readonly number[]): string => {
  const spots: readonly (readonly [number, number])[] = [
    [-39, 16], [-13, 16], [13, 16], [39, 16],
    [-13, -2], [13, -2],
    [0, -20],
  ]
  return spots.map(([x, y], i) => kernel(x, y, 11.5, tilts[i % tilts.length])).join('')
}

/** An ear of corn: its kernels in rows, each one cut apart from the next, and the husk
 *  folded back from the foot. */
const cob = (): string => {
  const rows = [1, 2, 3, 3, 3, 3, 3, 2]
  const kernel = (cx: number, cy: number): string =>
    polygon(Array.from({ length: 6 }, (_, i): Vec => [cx + Math.cos(((i * 60 + 30) * Math.PI) / 180) * 6.2, cy + Math.sin(((i * 60 + 30) * Math.PI) / 180) * 6.2]))
  let d = ''
  rows.forEach((count, row) => {
    for (let i = 0; i < count; i++) d += kernel((i - (count - 1) / 2) * 13, -42 + row * 11.5)
  })
  return d + 'M0 50C-9 46 -30 30 -33 -2C-22 14 -10 26 0 30Z' + 'M0 30C10 26 22 14 33 -2C30 30 9 46 0 50Z'
}

/** A feather: one solid vane, a long curved almond widest about 60% up and rounded at
 *  the tip, a few short slits cut in from its edge towards the base, a thin gap for the
 *  shaft and a bare quill below. */
const feather = (curl: number): string => {
  const cx = (s: number): number => -9 + (20 + curl * 0.4) * s * s
  const cy = (s: number): number => 46 - 92 * s
  const half = (s: number, side: number): number => (s < 0.24 ? 2.6 : 2.6 + (side > 0 ? 17 : 14) * Math.sin(Math.PI * ((s - 0.24) / 0.76) ** 1.357) ** 0.7)
  const slits: Readonly<Record<string, readonly number[]>> = { '1': [0.44, 0.62, 0.8], '-1': [0.36, 0.55, 0.74] }
  const edge = (side: number): Vec[] => {
    const at = (s: number): Vec => [cx(s) + side * half(s, side), cy(s)]
    const cuts = slits[String(side)]
    const items: (readonly [number, readonly Vec[]])[] = []
    const samples = [...Array.from({ length: 24 }, (_, i) => i / 24), 0.97, 0.99, 0.998, 1]
    for (const s of samples) if (!cuts.some((c) => s > c - 0.03 && s < c + 0.03)) items.push([s, [at(s)]])
    for (const c of cuts) {
      const a = at(c)
      items.push([c, [a, [a[0] - side * 11, a[1] + 7], at(c + 0.018)]])
    }
    return items.sort((p, q) => p[0] - q[0]).flatMap(([, pts]) => pts)
  }
  const shaft = [0.3, 0.45, 0.6, 0.75, 0.9]
  const gap = [...shaft.map((s): Vec => [cx(s) + 1.1, cy(s)]), ...[...shaft].reverse().map((s): Vec => [cx(s) - 1.1, cy(s)])]
  return piece([...edge(1), ...edge(-1).reverse()]) + piece(gap, true)
}

/** A spiral band: a curl, `thick` on each side of its line. */
const curl = (x: number, y: number, r: number, from: number, turns: number, thick: number): Vec[] => {
  const out: Vec[] = []
  const inner: Vec[] = []
  const steps = 13
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const ang = from + t * Math.PI * 2 * turns
    const rad = r * (0.2 + 0.8 * t)
    out.push([x + Math.cos(ang) * (rad + thick), y + Math.sin(ang) * (rad + thick)])
    inner.push([x + Math.cos(ang) * (rad - thick), y + Math.sin(ang) * (rad - thick)])
  }
  return [...out, ...inner.reverse()]
}

/** A fluffy outline: round lobes of uneven size bulging from an oval. Wound like
 *  `piece`, so a curl cut the other way shows through it. */
const fleece = (rx: number, ry: number, turn = 0): string => {
  const at = [0, 0.74, 1.3, 2.02, 2.6, 3.24, 3.9, 4.52, 5.06, 5.7].map((t): Vec => [Math.cos(-t - turn) * rx, Math.sin(-t - turn) * ry])
  return (
    `M${fmt(at[0][0])} ${fmt(at[0][1])}` +
    at.map((from, i) => {
      const to = at[(i + 1) % at.length]
      const r = Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.56
      return `A${fmt(r)} ${fmt(r)} 0 0 0 ${fmt(to[0])} ${fmt(to[1])}`
    }).join('') + 'Z'
  )
}

/** A tuft of wool: a fluffy cloud with three curls cut in it, never two side by side,
 *  which would look back like eyes. */
const wool = (turn: number): string =>
  fleece(44, 31, turn) +
  piece(curl(-23, 9, 16, 0.6, 1.5, 2), true) +
  piece(curl(6, -14, 13, 2.4, 1.4, 2), true) +
  piece(curl(26, 13, 12, 4, 1.4, 2), true)

/** Fish scales as tiles on a roof: every row of discs sits a half scale along and a
 *  little lower, and the row above takes a scalloped bite out of it, with a thin gap, so
 *  each tile is a round U and the overlap shows without any line drawn inside. */
const skin = (counts: readonly number[]): string => {
  const r = 16
  const pitch = 15
  const R = r + 2
  let d = ''
  counts.forEach((count, row) => {
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * 2 * r
      const y = (row - (counts.length - 1) / 2) * pitch
      if (row === 0) {
        d += `M${fmt(x - r)} ${fmt(y)}A${r} ${r} 0 1 0 ${fmt(x + r)} ${fmt(y)}A${r} ${r} 0 1 0 ${fmt(x - r)} ${fmt(y)}Z`
        continue
      }
      // The two scales of the row above that overlap this one.
      const up = [-r, r].map((dx): Vec => [x + dx, y - pitch])
      const cuts = up.map(([ux, uy]) => {
        const dist = Math.hypot(ux - x, uy - y)
        const along = (r * r - R * R + dist * dist) / (2 * dist)
        const h = Math.sqrt(Math.max(0, r * r - along * along))
        const ex = (ux - x) / dist
        const ey = (uy - y) / dist
        const base: Vec = [x + ex * along, y + ey * along]
        return [[base[0] - ey * h, base[1] + ex * h], [base[0] + ey * h, base[1] - ex * h]] as [Vec, Vec]
      })
      // The outer meeting point of each: the one lower on the sheet and further out.
      const outer = cuts.map((pair, k) => (up[k][0] < x ? (pair[0][0] < pair[1][0] ? pair[0] : pair[1]) : pair[0][0] > pair[1][0] ? pair[0] : pair[1]))
      const cusp: Vec = [x, up[0][1] + Math.sqrt(R * R - r * r)]
      const span = (Math.atan2(outer[0][1] - y, outer[0][0] - x) - Math.atan2(outer[1][1] - y, outer[1][0] - x) + Math.PI * 4) % (Math.PI * 2)
      d += `M${fmt(outer[0][0])} ${fmt(outer[0][1])}A${r} ${r} 0 ${span > Math.PI ? 1 : 0} 0 ${fmt(outer[1][0])} ${fmt(outer[1][1])}A${R} ${R} 0 0 1 ${fmt(cusp[0])} ${fmt(cusp[1])}A${R} ${R} 0 0 1 ${fmt(outer[0][0])} ${fmt(outer[0][1])}Z`
    }
  })
  return d
}

/** A band of a cat tail, from `from` to `to` along it (0 the cut end, 1 the tip). It
 *  runs along an arc that curls over, growing a little fuller towards a round tip. */
const tail = (from: number, to: number, wide: number): Vec[] => {
  const side = (t: number, sign: number): Vec => {
    const angle = Math.PI * (0.98 + t * 1.32)
    const radius = 31 + sign * wide * (0.8 + 0.3 * t)
    return [Math.cos(angle) * radius, 6 + Math.sin(angle) * radius * 1.05]
  }
  const steps = Array.from({ length: 9 }, (_, i) => from + ((to - from) * i) / 8)
  const end = Math.PI * (0.98 + to * 1.32)
  const r = wide * (0.8 + 0.3 * to)
  const cap: Vec[] = to < 1 ? [] : [1, 0.5, 0, -0.5, -1].map((u): Vec => {
    const a = (u * Math.PI) / 2
    return [Math.cos(end) * 31 - Math.sin(end) * r * Math.cos(a) - Math.cos(end) * r * Math.sin(a), 6 + Math.sin(end) * 32.5 + Math.cos(end) * r * Math.cos(a) - Math.sin(end) * r * Math.sin(a)]
  })
  return [...steps.map((t) => side(t, -1)), ...cap, ...steps.reverse().map((t) => side(t, 1))]
}

/** All of it, down to where it meets the cat. */
const WHOLE_TAIL: readonly Vec[] = [[-41.5, 46], [-20.5, 46], ...tail(0, 1, 13)]

/** A cat tail, striped: what a child calls a cat by when its face is hidden, and nothing
 *  like the curls of wool beside it. */
const catTail = (): string =>
  piece(WHOLE_TAIL) +
  [0.14, 0.36, 0.58, 0.8].map((t) => piece(tail(t, t + 0.09, 13), true)).join('')

/** Ginger, and the darker ginger of its stripes. */
const GINGER = '#e08a35'
const GINGER_STRIPE = '#a65a1e'

const banana = (bend: number): string =>
  `M-34 -22C-30 ${fmt(12 + bend)} -2 ${fmt(30 + bend)} 32 20C36 18 38 14 36 10C14 ${fmt(14 + bend * 0.6)} -8 ${fmt(2 + bend * 0.5)} -22 -30C-26 -36 -36 -30 -34 -22Z`

/** A peel: the stalk at the middle and three flaps thrown open. */
const peel = (a: number): string =>
  `M-6 -40L6 -40L8 -16C26 -12 40 4 42 ${fmt(26 + a)}C28 ${fmt(14 + a)} 18 8 12 6C14 20 12 32 2 ${fmt(42 - a)}C-6 30 -10 20 -10 6C-18 10 -28 18 -42 ${fmt(30 - a)}C-40 8 -24 -10 -8 -16Z`

const weed = (a: number): string =>
  `M-8 44C-22 22 8 8 -8 -14C-16 -26 -6 -38 ${fmt(4 + a)} -46C4 -32 8 -22 12 -14C26 8 -4 24 8 44Z`

/** Rings, not discs: the middle cut out is what makes it air and not gravel. */
const ring = (x: number, y: number, r: number): string => ell(x, y, r, r) + ringHole(x, y, r * 0.62, r * 0.62)

const bubble = (a: number): string => ring(-8 + a, 14, 31) + ring(26 - a, -24, 18) + ring(-28 - a, -32, 11)

/** A torn bit of bread: a jagged edge, its holes, and the crumbs it dropped. */
const crumb = (): string =>
  'M-36 -6L-24 -14L-20 -28L-4 -22L8 -32L18 -20L34 -20L30 -4L40 8L26 16L22 30L6 22L-8 32L-16 18L-34 16Z' +
  ringHole(-8, -4, 8, 7) +
  ringHole(12, 8, 6, 6) +
  ell(40, -30, 6, 6) +
  ell(-40, 32, 5, 5)

/** The drawings of a kind, in the registry's order: variation `i` of the same trace,
 *  never the same stamp twice in a row. */
const DRAWINGS: Readonly<Record<ClueKind, readonly string[]>> = {
  droplet: [drop()],
  corn: [cob()],
  footprint: [hen(48)],
  feather: [feather(0)],
  webfoot: [web(1), web(0.93), web(1.07)],
  breadcrumb: [crumb()],
  bubble: [bubble(0), bubble(5), bubble(-5)],
  puddle: [puddle(0, 0), puddle(5, -5), puddle(-5, 6)],
  seeds: [mound([8, -30, 40, -12, 25, -35, 10, 30, -20, 5]), mound([-25, 20, -40, 15, -10, 35, -30, 12, 45, -8]), mound([30, -35, 5, 22, -18, 40, -8, -25, 15, 33])],
  duckFeather: [feather(0), feather(10), feather(-10)],
  scale: [skin([3, 2, 3, 2]), skin([2, 3, 2, 3])],
  handprint: [hand(5), hand(7), hand(3.5)],
  banana: [banana(0), banana(8), banana(-6)],
  hedgehogPrint: [paw(13), paw(15), paw(11)],
  bananaPeel: [peel(0), peel(6), peel(-6)],
  seaweed: [weed(0), weed(8), weed(-6)],
  wool: [wool(0), wool(0.25), wool(-0.25)],
  turtlePrint: [flipper(0), flipper(4), flipper(-4)],
}

/** A patch of mud, two cuts of paper deep, for a print to be pressed into. */
const MUD: readonly PaperGround[] = [
  { d: blob([-58, 6], [-40, -38], [4, -54], [46, -40], [60, 4], [40, 44], [-4, 56], [-46, 42]), fill: '#9a6d42' },
  { d: blob([-46, 4], [-30, -30], [4, -42], [36, -32], [48, 4], [30, 34], [-4, 44], [-36, 32]), fill: '#b3834f' },
]

/** What a cut-through drawing shows behind it. A ground is drawn a little larger than
 *  its mark (`ArtFigure`), so these are authored smaller to peek out evenly. */
const FLEECE_SHADE: readonly PaperGround[] = [{ d: fleece(36.6, 26.4), fill: '#b09a76' }]
const TAIL_SHADE: readonly PaperGround[] = [{ d: piece(WHOLE_TAIL.map(([x, y]): Vec => [x * 0.78, y * 0.78])), fill: GINGER_STRIPE }]

const GROUNDS: Readonly<Partial<Record<ClueKind, readonly PaperGround[]>>> = {
  footprint: MUD,
  webfoot: MUD,
  handprint: MUD,
  hedgehogPrint: MUD,
  turtlePrint: MUD,
  wool: FLEECE_SHADE,
}

/** Prints are pressed into the mud, so they are a dark warm brown and not a pure black. */
export const PRESSED_BROWN = '#4a2f1c'
export const PRINT_KINDS: ReadonlySet<ClueKind> = new Set<ClueKind>(['footprint', 'webfoot', 'handprint', 'hedgehogPrint', 'turtlePrint'])

const ALTERNATING = PRINT_KINDS

const MARKS: ReadonlyMap<string, PaperMark> = (() => {
  const out = new Map<string, PaperMark>()
  for (const kind of Object.keys(CLUE_ART) as ClueKind[]) {
    const art = CLUE_ART[kind]
    const drawings = DRAWINGS[kind]
    const pairs = [art.art, ...(art.variations ?? [])]
    pairs.forEach((pair, i) => {
      const d = drawings[i % drawings.length]
      const alternates = ALTERNATING.has(kind)
      const scale = 1 / MARK_BOX
      out.set(pair.earned.href, { d, fill: PRINT_KINDS.has(kind) ? PRESSED_BROWN : art.earned, alternates, scale, ground: GROUNDS[kind] })
      out.set(pair.drained.href, { d, fill: CLUE_DRAINED, alternates, scale })
    })
  }
  out.set(CAT_FUR_SAMPLE_ART.href, { d: catTail(), fill: GINGER, alternates: false, scale: 1 / MARK_BOX, ground: TAIL_SHADE })
  return out
})()

/** The paper mark for a registry clue picture, if it has one. */
export function paperMarkFor(art: { readonly href: string }): PaperMark | undefined {
  return MARKS.get(art.href)
}

const extents = new Map<string, Vec>()

/** How far a mark really reaches from its centre, paper edge included: half its width and
 *  half its height. A puddle or a ring of bubbles is wider than the box of its picture. */
export function markReach(mark: PaperMark): Vec {
  let reach = extents.get(mark.d)
  if (!reach) {
    const points = mark.d.split(/(?=M)/).filter(Boolean).flatMap((sub) => sampleAnchored(sub, 6))
    const far = (axis: 0 | 1): number => Math.max(...points.map((p) => Math.abs(p[axis]))) + MARK_EDGE_WIDTH / 2
    reach = [far(0), far(1)]
    extents.set(mark.d, reach)
  }
  return reach
}

/** The size at which a mark fits whole inside a box, never bigger than the box is high. */
export function markSizeIn(mark: PaperMark, width: number, height: number): number {
  const [rx, ry] = markReach(mark)
  return Math.min(height, width / (2 * rx * mark.scale), height / (2 * ry * mark.scale))
}

/** The transform that lays a mark on the sheet: `index` decides its side when it is a
 *  print, so the pair of feet reads as walking. `size` is its height on the sheet. */
export function markTransform(mark: PaperMark, x: number, y: number, angle: number, size: number, index: number): string {
  const k = size * mark.scale
  const mirror = mark.alternates && index % 2 === 1 ? -1 : 1
  return `translate(${fmt(x)} ${fmt(y)})rotate(${fmt(angle)})scale(${k.toFixed(3)} ${(k * mirror).toFixed(3)})`
}
