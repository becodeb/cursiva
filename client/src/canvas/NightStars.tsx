// The whole night is found: the dark is gone and paper stars hang along the top and foot
// of the page. No glow over the scene, so the found animals keep their own colours.
// Plain paths only (`TraceCanvas.tsx`'s ban on `url(#)`).
import { memo } from 'react'
import { PAPER_SHADOW_FILL } from '../puppet/rig'
import type { ArtBox } from './placeArt'

const num = (n: number): number => Math.round(n * 10) / 10

/** x and y as fractions of the page, radius in thousandths of its width, tilt in degrees. */
const STARS: readonly (readonly [number, number, number, number])[] = [
  [0.1, 0.2, 17, -12], [0.2, 0.13, 11, 9], [0.31, 0.19, 14, 16], [0.42, 0.13, 10, -8],
  [0.58, 0.14, 11, 12], [0.69, 0.2, 15, -14], [0.8, 0.13, 11, 6], [0.9, 0.21, 17, 14],
  [0.08, 0.86, 13, 10], [0.24, 0.92, 10, -10], [0.4, 0.89, 12, 14],
  [0.6, 0.92, 12, -6], [0.77, 0.89, 10, 12], [0.92, 0.86, 13, -12],
]

/** A five-pointed star, plump as if cut with scissors. */
export function paperStarPath(cx: number, cy: number, r: number, tilt = 0): string {
  let d = ''
  for (let i = 0; i < 10; i++) {
    const a = ((i * 36 - 90 + tilt) * Math.PI) / 180
    const reach = i % 2 === 0 ? r : r * 0.52
    d += `${i === 0 ? 'M' : 'L'}${num(cx + Math.cos(a) * reach)} ${num(cy + Math.sin(a) * reach)}`
  }
  return `${d}Z`
}

export const NightStars = memo(function NightStars({ bounds }: { bounds: ArtBox }) {
  const u = bounds.width / 1000
  const at = (grow: number, shift: number): string =>
    STARS.map(([x, y, r, tilt]) =>
      paperStarPath(bounds.x + bounds.width * x + shift * u, bounds.y + bounds.height * y + shift * 1.3 * u, r * grow * u, tilt),
    ).join('')
  return (
    <g data-night-celebration="true" pointerEvents="none">
      <path d={at(1, 2.5)} fill={PAPER_SHADOW_FILL} opacity={0.3} />
      <path d={at(1, 0)} fill="#f2b632" />
      <path d={at(0.62, 0)} fill="#ffdc6b" />
    </g>
  )
})
