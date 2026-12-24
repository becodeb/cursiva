// The marks a level puts on the sheet to say where to begin, which way to go and where
// the road ends. Flat cut paper like the rest of the game: one colour, one offset shadow.
import { PAPER_SHADOW_FILL, SHEET_PAPER } from '../puppet/rig'

/** The green the spoken lines name ("empezá desde el punto verde"). */
export const START_GREEN = '#3f9e5f'
/** Clay: warm, and clearly not the start. */
export const GOAL_COLOR = '#b85c3a'
export const GOAL_OUTER_R = 34
const GOAL_INNER_R = 13
const START_R = 22

interface MarkProps {
  x: number
  y: number
  /** The one colour of the wordless ink-only world, where colour means a clue was earned. */
  ink?: string
}

const diamond = (r: number): string => `0,-${r} ${r},0 0,${r} -${r},0`

/** Where the road begins: a green paper disc. */
export function StartDot({ x, y, ink }: MarkProps) {
  return (
    <>
      {!ink && <circle cx={x + 2.5} cy={y + 4.5} r={START_R} fill={PAPER_SHADOW_FILL} />}
      <circle cx={x} cy={y} r={START_R} fill={ink ? 'none' : START_GREEN} stroke={ink ?? 'none'} strokeWidth={ink ? 3 : 0} />
      <circle cx={x} cy={y} r={7} fill={SHEET_PAPER} />
    </>
  )
}

/**
 * Where it ends: a diamond frame around a smaller diamond. A different SHAPE from the
 * start, not only a different colour, so a colour-blind child still tells them apart;
 * and open in the middle, so a route that ends where it began nests around the dot.
 */
export function GoalDiamond({ x, y, ink }: MarkProps) {
  const colour = ink ?? GOAL_COLOR
  return (
    <g transform={`translate(${x} ${y})`}>
      <g transform="translate(2.5 4.5)">
        <polygon points={diamond(GOAL_OUTER_R)} fill="none" stroke={PAPER_SHADOW_FILL} strokeWidth={9} strokeLinejoin="round" />
      </g>
      <polygon points={diamond(GOAL_OUTER_R)} fill="none" stroke={colour} strokeWidth={9} strokeLinejoin="round" />
      <polygon points={diamond(GOAL_INNER_R)} fill={colour} stroke={colour} strokeWidth={4} strokeLinejoin="round" />
    </g>
  )
}

/**
 * Which way to go. A NOTCHED dart, not a plain triangle: a near-equilateral triangle has
 * no vertex that reads as "the point" at the ~23 px it renders at, while swept-back barbs
 * and a concave tail leave one sharp tip. Rest orientation is +x (`screen/directionArrow.ts`).
 */
export function DirectionDart({ x, y, angle, ink }: MarkProps & { angle: number }) {
  return (
    <g pointerEvents="none">
      {!ink && (
        <path d="M26 0L-14 -16L-5 0L-14 16Z" fill={PAPER_SHADOW_FILL} transform={`translate(${x + 2} ${y + 3.5}) rotate(${angle})`} />
      )}
      <polygon points="26,0 -14,-16 -5,0 -14,16" fill={ink ?? START_GREEN} transform={`translate(${x} ${y}) rotate(${angle})`} />
    </g>
  )
}
