// One place on the wooden strip where a picture gets stored (`TrailProgressBar`,
// `CollectBar`, `PistasRail`): a hollow in the wood while it is empty, a raised paper
// card once the child has earned it. Drawn in a 24x24 box.
import { PAPER_SHADOW_FILL, SHEET_PAPER } from '../puppet/rig'

export const SOCKET_HOLLOW = '#f3dfb6'
export const SOCKET_HOLLOW_EDGE = '#d3a05f'

/** `edge` is the colour of what was earned; an empty socket has none to show. */
export function PaperSocket({ filled, edge }: { filled: boolean; edge: string }) {
  if (!filled) return <rect x={1} y={1} width={22} height={22} rx={5} fill={SOCKET_HOLLOW} stroke={SOCKET_HOLLOW_EDGE} strokeWidth={1} />
  return (
    <>
      <rect x={1.8} y={2.6} width={21} height={21} rx={5} fill={PAPER_SHADOW_FILL} />
      <rect x={1.2} y={1.2} width={21} height={21} rx={5} fill={SHEET_PAPER} stroke={edge} strokeWidth={1.8} />
    </>
  )
}
