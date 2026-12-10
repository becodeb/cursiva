// The clue marks in paper: a small set of flat shapes, repeated about 40 times along
// a trail (`docs/09` §5). Each is one path, so a level's whole trail costs its marks
// and nothing per frame. A mark is the trace left behind, never the animal that left
// it: the deduction must still have something to deduce (`docs/25` Tanda 2.1).
//
// Authored in a 100-unit box centred on the origin. A print points along +x, the way
// the trail's tangent turns it; anything else is free to tumble with the route.
import { CLUE_ART, type ClueKind } from '../detective/assets'
import { CLUE_DRAINED } from '../detective/palette'
import { ell, fmt, type Vec } from './geometry'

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

const disc = (cx: number, cy: number, r: number): Vec[] =>
  Array.from({ length: 20 }, (_, i): Vec => [cx + Math.cos((i / 20) * Math.PI * 2) * r, cy + Math.sin((i / 20) * Math.PI * 2) * r])

/** The duck's foot: three round toes spread wide, joined near their tips by skin whose
 *  edge is bowed in, so it reads as a webbed foot and never as an arrow. Every part is
 *  one piece in one winding, so where they overlap they fill and never cut. */
const web = (spread: number): string => {
  const at = (angle: number, length: number): Vec => [-38 + Math.cos((angle * Math.PI) / 180) * length, Math.sin((angle * Math.PI) / 180) * length]
  const angles = [-spread, 0, spread]
  const reach = [64, 68, 64]
  const tips = angles.map((a, i) => at(a, reach[i]))
  const roots = angles.map((a) => at(a, 0))
  const bar = (angle: number, length: number): Vec[] => {
    const [px, py] = [-Math.sin((angle * Math.PI) / 180) * 5.5, Math.cos((angle * Math.PI) / 180) * 5.5]
    const [ex, ey] = at(angle, length)
    return [[-38 + px, py], [ex + px, ey + py], [ex - px, ey - py], [-38 - px, -py]]
  }
  const edge = (a: Vec, b: Vec): Vec[] =>
    Array.from({ length: 7 }, (_, i): Vec => {
      const t = i / 6
      const c: Vec = [(a[0] + b[0]) / 2 - 20, (a[1] + b[1]) / 2]
      return [(1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1]]
    })
  return (
    angles.map((a, i) => piece(bar(a, reach[i])) + piece(disc(tips[i][0], tips[i][1], 12))).join('') +
    piece(disc(-38, 0, 9)) +
    piece([roots[0], tips[0], ...edge(tips[0], tips[1]), tips[1], roots[1]]) +
    piece([roots[2], tips[2], ...edge(tips[2], tips[1]), tips[1], roots[1]]) +
    // The cuts between the toes, wound the other way so they are paper showing through.
    [edge(tips[0], tips[1]), edge(tips[2], tips[1])]
      .map((curve) => {
        const [nx, ny] = curve[3]
        const [dx, dy] = [-38 - nx, -ny]
        const len = Math.hypot(dx, dy)
        const [ux, uy] = [(dx / len) * 30, (dy / len) * 30]
        const [qx, qy] = [-uy / 30 * 1.4, ux / 30 * 1.4]
        return [[nx - qx, ny - qy], [nx + ux - qx, ny + uy - qy], [nx + ux + qx, ny + uy + qy], [nx + qx, ny + qy]] as Vec[]
      })
      .map((hole) => piece(hole, true))
      .join('')
  )
}

/** A palm and five fingers, the thumb spread to the side. */
const hand = (spread: number): string => {
  const fingers = [-spread * 1.6, -spread * 0.55, spread * 0.55, spread * 1.6]
  return (
    blob([-20, -24], [10, -26], [22, 0], [10, 26], [-20, 24], [-28, 0]) +
    fingers.map((a, i) => digit(14, (i - 1.5) * 13, a, i === 0 || i === 3 ? 22 : 30, 5.6)).join('') +
    digit(-12, 22, 60 + spread, 26, 6.4)
  )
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

/** A feather: a stiff quill up the middle, a vane to each side cut into barbs, and a
 *  bare stem at the foot. Cut apart from the quill by a thin gap of paper. */
const feather = (curl: number): string => {
  const start = 0.22
  const bits = 6
  const lean = (t: number): number => -3 + 8 * t + curl * 0.45 * t * t
  const at = (t: number, off: number): Vec => [lean(t) + off, 46 - 92 * t]
  const half = (t: number): number => 5 + 21 * Math.sin(Math.PI * ((t - start) / (1 - start))) ** 0.7
  const vane = (side: number): string => {
    const edge: Vec[] = [at(start, 5 * side)]
    for (let k = 0; k < bits; k++) {
      const t0 = start + ((1 - start) * k) / bits
      const tip = t0 + ((1 - start) / bits) * 0.85
      edge.push(at(tip, half(tip) * side))
      const next = start + ((1 - start) * (k + 1)) / bits
      if (k < bits - 1) edge.push(at(next, (5 + (half(next) - 5) * 0.55) * side))
    }
    edge.push(at(1, 5 * side))
    return polygon(side > 0 ? [...edge].reverse() : edge)
  }
  const rib = polygon([at(0, -1.9), at(1, 0), at(0, 1.9)].reverse())
  return vane(1) + vane(-1) + rib
}

/** A puff of cut wool, with the curls of the fleece cut into it. */
const wool = (a: number): string => {
  const lobes: readonly (readonly [number, number, number])[] = [[-22, -6, 21], [0, -22 + a, 23], [22, -8, 20], [14, 14, 19], [-12, 16, 19]]
  return (
    lobes.map(([x, y, r]) => ell(x, y, r, r)).join('') +
    shine(-18, -2, 8, 190, 330, 3.2, 4) +
    shine(8, -14 + a, 9, 200, 340, 3.2, 4) +
    shine(2, 18, 8, 190, 330, 3.2, 4)
  )
}

/** One fish scale: a fan, flat across the top and round below, with the arc of the next
 *  scale's edge cut into it. */
const scale = (x: number, y: number, r: number): string =>
  `M${fmt(x - r)} ${fmt(y - r * 0.55)}Q${fmt(x)} ${fmt(y - r * 0.85)} ${fmt(x + r)} ${fmt(y - r * 0.55)}L${fmt(x + r)} ${fmt(y)}C${fmt(x + r)} ${fmt(y + r * 0.7)} ${fmt(x + r * 0.5)} ${fmt(y + r)} ${fmt(x)} ${fmt(y + r)}C${fmt(x - r * 0.5)} ${fmt(y + r)} ${fmt(x - r)} ${fmt(y + r * 0.7)} ${fmt(x - r)} ${fmt(y)}Z` +
  shine(x, y - r * 0.15, r * 0.55, 30, 150, 2.6, 3)

/** Rows of scales, each row shifted half a scale, the way they cover a fish. */
const skin = (rows: readonly (readonly number[])[]): string =>
  rows.map((xs, row) => xs.map((x) => scale(x, (row - 0.5) * 30, 17)).join('')).join('')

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
  webfoot: [web(36), web(33), web(39)],
  breadcrumb: [crumb()],
  bubble: [bubble(0), bubble(5), bubble(-5)],
  puddle: [puddle(0, 0), puddle(5, -5), puddle(-5, 6)],
  seeds: [mound([8, -30, 40, -12, 25, -35, 10, 30, -20, 5]), mound([-25, 20, -40, 15, -10, 35, -30, 12, 45, -8]), mound([30, -35, 5, 22, -18, 40, -8, -25, 15, 33])],
  duckFeather: [feather(0), feather(10), feather(-10)],
  scale: [skin([[-18, 18], [-36, 0, 36]]), skin([[-36, 0, 36], [-18, 18]])],
  handprint: [hand(16), hand(20), hand(13)],
  banana: [banana(0), banana(8), banana(-6)],
  hedgehogPrint: [paw(13), paw(15), paw(11)],
  bananaPeel: [peel(0), peel(6), peel(-6)],
  seaweed: [weed(0), weed(8), weed(-6)],
  wool: [wool(0), wool(6), wool(-5)],
  turtlePrint: [flipper(0), flipper(4), flipper(-4)],
}

/** A patch of mud, two cuts of paper deep, for a print to be pressed into. */
const MUD: readonly PaperGround[] = [
  { d: blob([-58, 6], [-40, -38], [4, -54], [46, -40], [60, 4], [40, 44], [-4, 56], [-46, 42]), fill: '#9a6d42' },
  { d: blob([-46, 4], [-30, -30], [4, -42], [36, -32], [48, 4], [30, 34], [-4, 44], [-36, 32]), fill: '#b3834f' },
]

/** The grass a tuft of wool was caught on. */
const MEADOW: readonly PaperGround[] = [
  { d: blob([-58, 6], [-40, -38], [4, -54], [46, -40], [60, 4], [40, 44], [-4, 56], [-46, 42]), fill: '#6fae4e' },
  { d: blob([-46, 4], [-30, -30], [4, -42], [36, -32], [48, 4], [30, 34], [-4, 44], [-36, 32]), fill: '#86c161' },
]

const GROUNDS: Readonly<Partial<Record<ClueKind, readonly PaperGround[]>>> = {
  footprint: MUD,
  webfoot: MUD,
  handprint: MUD,
  hedgehogPrint: MUD,
  turtlePrint: MUD,
  wool: MEADOW,
}

const ALTERNATING: ReadonlySet<ClueKind> = new Set<ClueKind>(['footprint', 'webfoot', 'handprint', 'hedgehogPrint', 'turtlePrint'])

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
      out.set(pair.earned.href, { d, fill: art.earned, alternates, scale, ground: GROUNDS[kind] })
      out.set(pair.drained.href, { d, fill: CLUE_DRAINED, alternates, scale })
    })
  }
  return out
})()

/** The paper mark for a registry clue picture, if it has one. */
export function paperMarkFor(art: { readonly href: string }): PaperMark | undefined {
  return MARKS.get(art.href)
}

/** The transform that lays a mark on the sheet: `index` decides its side when it is a
 *  print, so the pair of feet reads as walking. `size` is its height on the sheet. */
export function markTransform(mark: PaperMark, x: number, y: number, angle: number, size: number, index: number): string {
  const k = size * mark.scale
  const mirror = mark.alternates && index % 2 === 1 ? -1 : 1
  return `translate(${fmt(x)} ${fmt(y)})rotate(${fmt(angle)})scale(${k.toFixed(3)} ${(k * mirror).toFixed(3)})`
}
