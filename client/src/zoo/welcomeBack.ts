// The Pulpito's greeting when a child with progress opens their profile and lands on the
// map: once per session per child, short, and it says where the story goes next. A child
// with nothing filed yet keeps the prologue instead. Pure over the records; the one piece
// of memory (who was greeted this session) is a plain set, like `zoo/stars.ts`' session
// memory, because a map visit remounts the screen and the greeting must not repeat.
import { isFiled, type Records, type SectorId } from './sectors'
import { nextJourneyStep } from './journey'
import { pageDue, pageLine } from './practicePath'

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

/** Greeting for the moment nothing is left to point at (every sector still ahead is closed). */
export const WELCOME_BACK_FINISHED = '¡Hola de nuevo! ¿Jugamos otra vez?'

/** Whether the child has filed anything at all: the line between a first visit and a return. */
export function hasProgress(records: Records): boolean {
  return Object.keys(records).some((id) => isFiled(records, id))
}

/** The spoken and written greeting: short, voseo, and what comes next: a page or a stop. */
export function welcomeBackLine(records: Records): string {
  const page = pageDue(records)
  if (page) return `¡Hola de nuevo! ${pageLine(page.number)}`
  const step = nextJourneyStep(records)
  if (!step) return WELCOME_BACK_FINISHED
  return `¡Hola de nuevo! Hoy vamos ${DESTINATION[step.sector.id]}.`
}

const greeted = new Set<string>()

/**
 * The greeting to show now, or `null`: only on the child's first map visit this session,
 * and only if they had progress then. Every first visit marks the child, with or without
 * progress, so a child who files their first adventure and walks back to the map in the
 * same sitting is not told "de nuevo" (seen in the 2026-12-16 recording).
 */
export function takeWelcomeBack(childId: string, records: Records): string | null {
  if (greeted.has(childId)) return null
  greeted.add(childId)
  return hasProgress(records) ? welcomeBackLine(records) : null
}

/**
 * Marks a child as greeted without greeting them: the prologue just introduced the zoo
 * to them, so the first map visit after it must not say "de nuevo" even if the records
 * already hold progress (a profile that adopted older progress, a seeded device).
 */
export function markWelcomed(childId: string): void {
  greeted.add(childId)
}

/** Tests only: the session memory outlives a test the way it outlives a screen. */
export function forgetWelcomed(): void {
  greeted.clear()
}
