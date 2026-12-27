// One stop of the tour: the real game, opened where a child would be. It plays as a child
// that exists only in memory, so nothing here touches the children of this device.
import { useState } from 'react'
import { GameApp } from '../App'
import { samplePath } from '../canvas/resample'
import { getLevel } from '../levels/catalog'
import { LEVEL_PROGRESS_KEY } from '../game/LevelProgressStore'
import { activeStorage, setActiveProfile } from '../profiles/active'
import { MemoryStorage } from '../profiles/storage'
import RescueBoundary from '../screen/RescueBoundary'
import { markPrologueSeen } from '../screen/prologueSeen'
import { getLogContext, recentAttempts } from '../telemetry/context'
import { WRITINGS_KEY, toWriting, type Writing } from '../zoo/notebookWriting'
import { markWelcomed } from '../zoo/welcomeBack'
import { STOP_DONE } from './route'
import { levelsBefore, recordsAt, tourStop, type TourStop } from './stops'

/** The child of the tour, as the activity log names them. */
export const TOUR_CHILD = 'recorrido'

const POINTS_PER_STROKE = 80

function prepare(stop: TourStop): void {
  setActiveProfile(
    { id: TOUR_CHILD, animal: 'pulpo', colour: 'verde', key: [0, 0, 0, 0, 0], origin: null, syncedAt: null, createdAt: 0 },
    new MemoryStorage(),
  )
  activeStorage().setItem(LEVEL_PROGRESS_KEY, JSON.stringify(recordsAt(stop)))
  if (stop.start.at !== 'prologue') markPrologueSeen()
  markWelcomed(TOUR_CHILD)
  // The notebook and the signs show what the child wrote: here, the letters as they are taught.
  const writings: Record<string, Writing> = {}
  for (const id of levelsBefore(stop)) {
    const { keepWriting, paths } = getLevel(id)
    const writing = keepWriting ? toWriting(keepWriting, paths.map((d) => samplePath(d, POINTS_PER_STROKE))) : null
    if (writing) writings[writing.key] = writing
  }
  activeStorage().setItem(WRITINGS_KEY, JSON.stringify(writings))
  window.cursivaStop = () => {
    const { levelId } = getLogContext()
    const attempts = recentAttempts(levelId)
    return { levelId, attempts: attempts.length, approved: attempts.filter((a) => a.approved).length }
  }
}

export default function TourStopApp({ stopId }: { stopId: string }) {
  const [stop] = useState(() => {
    const found = tourStop(stopId)
    if (found) prepare(found)
    return found
  })
  if (!stop) return null
  const leave = (): void => window.parent.postMessage(STOP_DONE, window.location.origin)
  return (
    <RescueBoundary>
      {(rescues) => <GameApp atMap={rescues > 0} stop={{ start: stop.start, until: stop.until, onLeave: leave }} />}
    </RescueBoundary>
  )
}
