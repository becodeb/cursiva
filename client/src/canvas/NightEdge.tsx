// What stands between the child and the dark: treetops above, grass and a fence below,
// and a few stars, cut a tone lighter than the night. It frames the search without telling
// anything: it lies in the margins, over the veil, and never where something is hidden.
// Plain paths only (`TraceCanvas.tsx`'s ban on `url(#)`).
import { memo } from 'react'
import { ell } from '../puppet/geometry'
import { blade, lump, poly } from '../puppet/scene/engine'
import type { ArtBox } from './placeArt'

const FAR = '#1b2740'
const NEAR = '#263652'
const STAR = '#e9e2a8'

const num = (n: number): number => Math.round(n * 10) / 10

/** The three papers of the frame for a box, far to near. */
export function nightEdgePaths({ x, y, width, height }: ArtBox): { far: string; near: string; stars: string } {
  const u = Math.min(width / 1000, height / 600)
  const right = x + width
  const foot = y + height
  const crown = (cx: number, cy: number, rx: number, ry: number): string => lump(num(cx), num(cy), num(rx * u), num(ry * u), 5)
  const far = crown(x + 40 * u, y + 6 * u, 230, 92) + crown(right - 30 * u, y + 4 * u, 250, 98)
  let near = crown(x - 20 * u, y - 4 * u, 150, 70) + crown(right + 20 * u, y - 8 * u, 160, 76)
  // A low bank along the foot of the page, with its grass.
  near += `M${num(x)} ${num(foot)}L${num(x)} ${num(foot - 22 * u)}C${num(x + width * 0.3)} ${num(foot - 40 * u)} ${num(x + width * 0.6)} ${num(foot - 8 * u)} ${num(right)} ${num(foot - 26 * u)}L${num(right)} ${num(foot)}Z`
  for (const [at, h, lean] of [[0.09, 44, -10], [0.105, 58, 4], [0.12, 40, 13], [0.47, 34, -8], [0.482, 46, 3], [0.495, 32, 10], [0.86, 42, -12], [0.876, 60, 2], [0.892, 44, 14]] as const) {
    near += blade(num(x + width * at), num(foot - 12 * u), h * u, lean * u, 5 * u)
  }
  const spark = (cx: number, cy: number, r: number): string => poly([cx, cy - r], [cx + r * 0.28, cy - r * 0.28], [cx + r, cy], [cx + r * 0.28, cy + r * 0.28], [cx, cy + r], [cx - r * 0.28, cy + r * 0.28], [cx - r, cy], [cx - r * 0.28, cy - r * 0.28])
  const stars =
    spark(x + width * 0.27, y + 74 * u, 7 * u) +
    spark(x + width * 0.36, y + 34 * u, 5 * u) +
    spark(x + width * 0.66, y + 40 * u, 6 * u) +
    spark(x + width * 0.74, y + 78 * u, 4.5 * u) +
    ell(num(x + width * 0.3), num(y + 104 * u), 2 * u, 2 * u) +
    ell(num(x + width * 0.7), num(y + 98 * u), 2 * u, 2 * u)
  return { far, near, stars }
}

export const NightEdge = memo(function NightEdge({ bounds, opacity = 1 }: { bounds: ArtBox; opacity?: number }) {
  const { far, near, stars } = nightEdgePaths(bounds)
  return (
    <g data-night-edge="" pointerEvents="none" opacity={opacity < 1 ? opacity : undefined}>
      <path d={far} fill={FAR} />
      <path d={near} fill={NEAR} />
      <path d={stars} fill={STAR} opacity={0.7} />
    </g>
  )
})
