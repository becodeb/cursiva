// What lies on top of a ground the child has to clear, as cut-paper pieces: big enough to
// read as things (a dune, a puddle, a fallen leaf, a clump of foam), each with the game's
// one offset shadow. `RevealLayer` paints the ground itself and its ragged edge; a piece
// goes whole, the moment any part of it would float over cleared ground.
import type { ReactNode } from 'react'
import { ell } from '../puppet/geometry'
import { PAPER_SHADOW_FILL } from '../puppet/rig'
import type { ArtBox } from './placeArt'

export type CoverKind = 'sand' | 'mud' | 'leaves' | 'glass'

interface Tile {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

/** One paper cut-out: its outline (what casts the shadow), then flat layers on top. */
interface Cut {
  readonly outline: string
  readonly layers: readonly (readonly [d: string, fill: string])[]
  /** Half its width and height, for the "is it all still on covered ground" test. */
  readonly half: readonly [number, number]
  readonly turn: number
}

const DUNE: Cut = {
  outline: 'M-92 20C-62 14 -48 -24 -8 -26C34 -28 48 12 92 20C52 30 -52 30 -92 20Z',
  layers: [
    ['M-92 20C-62 14 -48 -24 -8 -26C34 -28 48 12 92 20C52 30 -52 30 -92 20Z', '#f3d79f'],
    ['M-80 21C-54 17 -42 -13 -7 -15C28 -17 42 14 78 21C46 27 -46 27 -80 21Z', '#dfb774'],
  ],
  half: [92, 28],
  turn: 0,
}
const stone = (body: string, light: string): Cut => ({
  outline: 'M-22 9C-26 -6 -10 -17 5 -15C20 -13 27 0 22 9C16 16 -16 16 -22 9Z',
  layers: [
    ['M-22 9C-26 -6 -10 -17 5 -15C20 -13 27 0 22 9C16 16 -16 16 -22 9Z', body],
    ['M-14 -1C-12 -9 -2 -12 6 -10C2 -5 -6 -2 -14 -1Z', light],
  ],
  half: [26, 17],
  turn: 0,
})
const PUDDLE_EDGE = 'M-70 4C-72 -14 -44 -14 -30 -22C-10 -32 20 -26 36 -18C56 -14 74 -6 68 10C60 26 30 20 12 26C-10 32 -34 22 -48 20C-62 18 -70 14 -70 4Z'
const PUDDLE: Cut = {
  outline: PUDDLE_EDGE,
  layers: [
    [PUDDLE_EDGE, '#8c7355'],
    ['M-58 3C-58 -8 -38 -8 -26 -15C-8 -23 18 -18 32 -11C46 -8 60 -3 56 7C48 18 26 13 10 18C-8 23 -32 15 -42 14C-52 12 -58 10 -58 3Z', '#4f9dbb'],
    ['M-34 -1C-24 -9 -6 -13 8 -10C-4 -5 -20 -2 -34 -1Z', '#bfe3ee'],
  ],
  half: [72, 28],
  turn: 0,
}
const LEAF_EDGE = 'M-52 0C-34 -28 14 -30 52 0C14 30 -34 28 -52 0Z'
const leaf = (body: string, rib: string): Cut => ({
  outline: LEAF_EDGE,
  layers: [
    [LEAF_EDGE, body],
    ['M-68 2L-50 -3L44 -1L-50 4Z M-22 -2L-8 -17L-5 -16L-14 -1Z M-22 2L-8 17L-5 16L-14 1Z M6 -2L18 -13L21 -12L13 -1Z M6 2L18 13L21 12L13 1Z', rib],
  ],
  half: [66, 26],
  turn: 1,
})
const FOAM_EDGE = [ell(-34, 6, 24, 24), ell(0, -8, 32, 32), ell(36, 6, 22, 22), ell(6, 14, 34, 20)].join('')
const FOAM: Cut = {
  outline: FOAM_EDGE,
  layers: [
    [FOAM_EDGE, '#f4fafa'],
    [[ell(-32, 9, 15, 15), ell(2, -4, 21, 21), ell(36, 9, 13, 13)].join(''), '#cfe6ea'],
    [[ell(-37, 3, 5, 5), ell(-6, -12, 7, 7), ell(32, 4, 4, 4)].join(''), '#ffffff'],
  ],
  half: [58, 40],
  turn: 0,
}

const CUTS: Readonly<Record<CoverKind, readonly Cut[]>> = {
  sand: [DUNE, stone('#a08a72', '#c4b096'), DUNE],
  mud: [PUDDLE, stone('#8c7355', '#a98f6e'), stone('#74583d', '#8c7355')],
  leaves: [leaf('#c98a3f', '#8f5a26'), leaf('#9aa861', '#6b7a3c'), leaf('#d9a94c', '#a5722a')],
  glass: [FOAM],
}
const GRID: Readonly<Record<CoverKind, readonly [cols: number, rows: number]>> = {
  sand: [5, 4],
  mud: [5, 4],
  leaves: [8, 6],
  glass: [5, 4],
}

/** A steady pseudo-random number in [0, 1): the same pane always looks the same. */
function noise(seed: number): number {
  const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v)
}

interface Piece {
  readonly cut: Cut
  readonly x: number
  readonly y: number
  readonly scale: number
  readonly angle: number
}

/** Where each piece lies: one to a cell of a loose grid, off its centre so no row shows. */
export function coverPieces(kind: CoverKind, bounds: ArtBox): readonly Piece[] {
  const [cols, rows] = GRID[kind]
  const cuts = CUTS[kind]
  return Array.from({ length: cols * rows }, (_, i) => {
    const row = Math.floor(i / cols)
    const cut = cuts[((i % cols) + row * 2) % cuts.length]
    return {
      cut,
      x: bounds.x + (bounds.width * ((i % cols) + 0.5 + (noise(i + 1) - 0.5) * 0.46)) / cols,
      y: bounds.y + (bounds.height * (row + 0.5 + (noise(i + 57) - 0.5) * 0.5)) / rows,
      scale: 0.7 + noise(i + 113) * 0.5,
      angle: cut.turn ? noise(i + 171) * 360 : (noise(i + 171) - 0.5) * 12,
    }
  })
}

/** Whether every part of the piece still lies on ground nobody has cleared. */
function covered({ cut, x, y, scale, angle }: Piece, tiles: readonly Tile[]): boolean {
  const a = (angle * Math.PI) / 180
  return [-1, 0, 1].every((u) =>
    [-1, 1].every((v) => {
      const dx = u * cut.half[0] * scale
      const dy = v * cut.half[1] * scale
      const px = x + dx * Math.cos(a) - dy * Math.sin(a)
      const py = y + dx * Math.sin(a) + dy * Math.cos(a)
      return tiles.some((t) => px >= t.x && px <= t.x + t.w && py >= t.y && py <= t.y + t.h)
    }),
  )
}

export function CoverPieces({ kind, bounds, tiles }: { kind: CoverKind; bounds: ArtBox; tiles: readonly Tile[] }): ReactNode {
  return coverPieces(kind, bounds).map((piece, i) => {
    if (!covered(piece, tiles)) return null
    const turn = `rotate(${piece.angle.toFixed(1)}) scale(${piece.scale.toFixed(2)})`
    return (
      <g key={i} data-cover-piece={kind}>
        <path d={piece.cut.outline} fill={PAPER_SHADOW_FILL} transform={`translate(${(piece.x + 3).toFixed(1)} ${(piece.y + 6).toFixed(1)}) ${turn}`} />
        <g transform={`translate(${piece.x.toFixed(1)} ${piece.y.toFixed(1)}) ${turn}`}>
          {piece.cut.layers.map(([d, fill], k) => (
            <path key={k} d={d} fill={fill} />
          ))}
        </g>
      </g>
    )
  })
}
