// A calligraphy-notebook row: the calco and the punteado write the letter three times side
// by side on one line. Each slot is the same level played again with the guide one slot
// further along, so the scoring, the help and the log stay exactly those of a single
// letter. Only the last slot is reported as the level's approval: a child who leaves
// halfway has not filed the level.
import { useMemo, useRef, useState } from 'react'
import type { LevelAttempt } from '../game/types'
import type { LevelConfig } from '../levels/types'
import { slotShift } from '../levels/notebookLevels'
import LevelPlay, { type LevelPlayProps, type NotebookRowState } from './LevelPlay'

/** Said at the start of the second and third slot, in place of the level's own line. */
const SLOT_HINTS: readonly string[] = ['Ahora la segunda, acá al lado.', 'Y la última, acá al lado.']

type Ink = NotebookRowState['ink'][number]

/** The same level with the guide on slot `slot`: moved along the line, and without the demo,
 *  which only the first slot needs. */
export function levelForSlot(level: LevelConfig, slot: number): LevelConfig {
  const nb = level.notebook
  if (!nb?.repeat || !nb.slotWidth || !level.view) return level
  return {
    ...level,
    view: { ...level.view, shiftX: slotShift(slot, nb.slotWidth, nb.repeat) },
    ...(slot > 0 ? { demo: false, hint: SLOT_HINTS[Math.min(slot, SLOT_HINTS.length) - 1] } : null),
  }
}

export default function NotebookRow(props: LevelPlayProps) {
  const { level, onAttempt, onNext } = props
  const slots = level.notebook?.repeat ?? 1
  const [slot, setSlot] = useState(0)
  const [ink, setInk] = useState<readonly Ink[]>([])
  const pendingInk = useRef<Ink | null>(null)
  const last = slot >= slots - 1
  const slotLevel = useMemo(() => levelForSlot(level, slot), [level, slot])
  const row = useMemo<NotebookRowState>(
    () => ({ slot, slots, ink, onInk: (strokes) => { pendingInk.current = strokes } }),
    [slot, slots, ink],
  )
  return (
    <LevelPlay
      key={slot}
      {...props}
      level={slotLevel}
      row={row}
      onAttempt={(attempt: LevelAttempt) => {
        // A slot that counts is not the level yet; a miss is reported as any other.
        if (attempt.approved && !last) return
        onAttempt(attempt)
      }}
      onNext={() => {
        if (last) {
          onNext()
          return
        }
        if (pendingInk.current) setInk((prev) => [...prev, pendingInk.current as Ink])
        pendingInk.current = null
        setSlot((n) => n + 1)
      }}
    />
  )
}

/** A level's screen: a row of letters where the level asks for one, a single page otherwise. */
export function LevelScreen(props: LevelPlayProps) {
  return props.level.notebook?.repeat ? <NotebookRow {...props} /> : <LevelPlay {...props} />
}
