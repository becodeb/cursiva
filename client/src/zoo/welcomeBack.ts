// The Pulpito's greeting when a child with progress opens their profile and lands on the
// map: once per session per child, short, and it says where the story goes next. A child
// with nothing filed yet keeps the prologue instead. Pure over the records; the one piece
// of memory (who was greeted this session) is a plain set, like `zoo/stars.ts`' session
// memory, because a map visit remounts the screen and the greeting must not repeat.
import { isFiled, type Records, type SectorId } from './sectors'
import { nextJourneyStep } from './journey'

/** Where each sector is, said the way a child says it ("vamos al Bosque"). */
const DESTINATION: Record<SectorId, string> = {
  entrada: 'a la Entrada',
  bosque: 'al Bosque',
  estanque: 'al Estanque',
  montanas: 'a las Montañas',
  arena: 'a la Arena',
  nocturna: 'a la zona de noche',
  sendero: 'al Sendero',
}

/** Greeting for the finished story: nothing is left to point at. */
export const WELCOME_BACK_FINISHED = '¡Hola de nuevo! ¿Jugamos otra vez?'

/** Whether the child has filed anything at all: the line between a first visit and a return. */
export function hasProgress(records: Records): boolean {
  return Object.keys(records).some((id) => isFiled(records, id))
}

/** The spoken and written greeting: short, voseo, and the next stop of the story. */
export function welcomeBackLine(records: Records): string {
  const step = nextJourneyStep(records)
  if (!step) return WELCOME_BACK_FINISHED
  return `¡Hola de nuevo! Hoy vamos ${DESTINATION[step.sector.id]}.`
}

const greeted = new Set<string>()

/**
 * The greeting to show now, or `null`: only a child with progress, and only the first
 * time this session. Taking it marks the child as greeted, so a later map visit is silent.
 */
export function takeWelcomeBack(childId: string, records: Records): string | null {
  if (greeted.has(childId) || !hasProgress(records)) return null
  greeted.add(childId)
  return welcomeBackLine(records)
}

/** Tests only: the session memory outlives a test the way it outlives a screen. */
export function forgetWelcomed(): void {
  greeted.clear()
}
