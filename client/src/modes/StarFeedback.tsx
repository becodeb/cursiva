// Mode feedback (free-trace-mode "Approval Feedback", T5.3): an approved trace
// shows the paper star + a soft label;
// anything else shows rescue guidance INSTEAD of the star. Rendered as SVG so
// the overlay sits inside the canvas above the ink. Guided mode reuses the
// rescue hint text.
import { ZOO_STAR_ART } from '../detective/assets'
import { ArtInSvg } from '../puppet/ArtFigure'
import type { EvaluationResult } from '../letters/types'

const CENTER_X = 500
const OVERLAY_Y = 140

/** The same paper star every other screen gives. */
export default function StarFeedback({ x = CENTER_X, y = OVERLAY_Y }: { x?: number; y?: number }) {
  return (
    <g role="img" aria-label="Estrella de aprobación">
      <ArtInSvg art={ZOO_STAR_ART} box={{ x: x - 36, y: y - 36, width: 72, height: 72 }} />
    </g>
  )
}

/** One-line rescue guidance; `wrong` marks a direction fault. */
export function RescueHint({ wrong, y = OVERLAY_Y }: { wrong: boolean; y?: number }) {
  return (
    <text x={CENTER_X} y={y} textAnchor="middle" fontSize={26} fill={wrong ? '#b85c3a' : '#2f7d95'}>
      {wrong ? 'Seguí el orden del trazo' : 'Repasá sobre la guía'}
    </text>
  )
}

/** Release feedback: star + label on approval, rescue otherwise (never both). */
export function FeedbackResult({ result }: { result: EvaluationResult }) {
  return result.approved ? (
    <g role="status">
      <StarFeedback />
      <text x={CENTER_X} y={205} textAnchor="middle" fontSize={30} fontWeight={700} fill="#22303a">
        ¡Muy bien!
      </text>
    </g>
  ) : (
    <RescueHint wrong={result.wrongDirection} />
  )
}
