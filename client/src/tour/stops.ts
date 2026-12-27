// The tour for whoever reviews the app without playing it whole: one stop per thing a child
// meets, in the order they meet it. Each stop opens the real screen with the progress a child
// would have by then, and ends after that one thing.
import type { Shell } from '../App'
import { caseSolvedId, DETECTIVE_CASES } from '../detective/cases'
import { EMPTY_RECORD, type LevelRecord } from '../game/types'
import { getLevel } from '../levels/catalog'
import { practiceLevelId } from '../levels/practice'
import { ADVENTURES } from '../zoo/adventures'
import { NOTEBOOK_RECORD_ID, STORY, STORY_PAGES, pagesBefore } from '../zoo/practicePath'

export interface TourStop {
  readonly id: string
  readonly title: string
  /** What the child does here and what it trains. */
  readonly about: string
  /** What we would like the reviewer to look at. */
  readonly ask: string
  /** The child is about to play this level of the story; `null` = the story is finished. */
  readonly before: string | null
  /** Pages of the notebook done, when it is not simply the ones that come before. */
  readonly pages?: number
  readonly start: Shell
  /** Ends after this level or this case (`GameScreen`'s `until`). */
  readonly until?: string
}

const level = (levelId: string): Pick<TourStop, 'before' | 'start' | 'until'> => ({
  before: levelId,
  start: { at: 'game', initial: { view: 'play', levelId } },
  until: levelId,
})

const LATE_PAGE = [practiceLevelId('mi mamá', 'copia'), practiceLevelId('luna', 'memoria')]

export const TOUR_STOPS: readonly TourStop[] = [
  {
    id: 'historia',
    title: 'Cómo empieza',
    about: 'El Pulpito se presenta y le pide ayuda al chico para cuidar el zoológico. Todo se escucha: no hace falta saber leer.',
    ask: '¿Se entiende qué hay que hacer? ¿Engancha?',
    before: STORY[0],
    start: { at: 'prologue' },
  },
  {
    id: 'vidrio',
    title: 'Limpiar el vidrio',
    about: 'El primer juego. Pasa el dedo o el lápiz por toda la pantalla, sin un camino que seguir. Afloja el brazo y muestra que la pantalla responde.',
    ask: '¿Sirve como entrada en calor?',
    ...level('glass1'),
  },
  {
    id: 'charcos',
    title: 'Seguir un camino',
    about: 'El primer camino con principio y fin. Se sale de la patita naranja, se llega a la bandera y se juntan pistas en el recorrido.',
    ask: '¿El ancho del camino y la dificultad son para primer grado?',
    ...level('duck-trail1'),
  },
  {
    id: 'deduccion',
    title: '¿De quién son las pistas?',
    about: 'Con las pistas que juntó, el chico deduce qué animal pasó por ahí. No hay trazo: es un descanso para la mano.',
    ask: '¿Se puede resolver mirando las pistas? ¿Corta bien el ritmo?',
    before: 'duck-trail3',
    start: { at: 'game', initial: { view: 'deduce', caseId: 'duck', afterLevelId: 'duck-trail3' } },
    until: 'duck',
  },
  {
    id: 'rescate',
    title: 'El último tramo y el rescate',
    about: 'Olas seguidas en un camino que se angosta. Si se sale, vuelve al principio. Al terminar, el pato vuelve a su laguna.',
    ask: 'Volver al principio cuando se sale, ¿ayuda o frustra? ¿El premio alcanza?',
    before: 'duck-trail4',
    start: { at: 'game', initial: { view: 'play', levelId: 'duck-trail4' } },
  },
  {
    id: 'letra-m',
    title: 'La primera letra: la m',
    about: 'El movimiento de las olas se convierte en una letra. El chico la calca sobre la guía.',
    ask: '¿Se entiende cómo del dibujo se pasa a la letra? ¿La forma de la m es la que enseñás?',
    ...level('m-calco'),
  },
  {
    id: 'copia-m',
    title: 'Copiar la m',
    about: 'Antes la hizo sobre puntitos. Ahora la escribe en el renglón con el modelo al lado, sin guía debajo.',
    ask: '¿Es el momento justo para sacarle la guía? ¿Qué tan exigente es al corregir?',
    ...level('m-copia'),
  },
  {
    id: 'cuaderno',
    title: 'El mapa y el cuaderno',
    about: 'Entre letra y letra, el Pulpito ofrece páginas de práctica desde el mapa. Tocalo para abrir una. Son pocos renglones y al final se gana una figurita.',
    ask: '¿La cantidad de práctica por página te parece bien? ¿Se ve claro dónde tocar?',
    before: 'n-calco',
    pages: 0,
    start: { at: 'map' },
  },
  {
    id: 'piedra',
    title: 'Un obstáculo que se mueve',
    about: 'Una piedra cruza el camino. Hay que frenar, esperar y seguir. Entrena el control del movimiento y la espera.',
    ask: '¿Es un buen desafío o distrae del trazo?',
    ...level('sheep-hill1'),
  },
  {
    id: 'noche',
    title: 'La linterna en la noche',
    about: 'Todo está oscuro y el dedo es una linterna. Hay que buscar lo que brilla. Trabaja la búsqueda con la vista y la mano juntas.',
    ask: '¿Aporta, o lo sacarías?',
    ...level('night1'),
  },
  {
    id: 'espinas',
    title: 'Las espinas del erizo',
    about: 'Trazos cortos desde el lomo hacia afuera, cada uno con su principio y su fin.',
    ask: '¿Se entiende para qué lado va cada espina?',
    ...level('hedgehog1'),
  },
  {
    id: 'abeja',
    title: 'El vuelo de la abeja',
    about: 'No hay camino dibujado: el chico inventa el suyo desde la abeja hasta la flor y después hasta el panal.',
    ask: '¿Está bien darle esta libertad a esta altura?',
    ...level('bee1'),
  },
  {
    id: 'delfines',
    title: 'Olas entre los delfines',
    about: 'Un trazo largo y continuo que sube y baja, sin levantar la mano.',
    ask: '¿El largo del trazo es cómodo para la mano de un chico?',
    ...level('dolphin1'),
  },
  {
    id: 'palabra-mano',
    title: 'Una palabra: mano',
    about: 'Ya conoce la m, la n, la o y la a. Acá las junta en una palabra, calcándola.',
    ask: '¿Las uniones entre letras son las que enseñás? ¿Llega muy pronto o muy tarde?',
    ...level('palabra-mano'),
  },
  {
    id: 'rulos',
    title: 'Los rulos del mono',
    about: 'El movimiento que prepara la l y la e.',
    ask: '¿El rulo se parece lo suficiente al de la letra?',
    ...level('monkey1'),
  },
  {
    id: 'cartel',
    title: 'Los carteles del zoológico',
    about: 'La lluvia borró los carteles y el chico los vuelve a escribir. Lo que escribe queda en el mapa con su propia letra.',
    ask: '¿Le da sentido a escribir?',
    ...level('cartel-llama'),
  },
  {
    id: 'letra-t',
    title: 'Una letra con dos trazos: la t',
    about: 'La t lleva un palito aparte, así que hay que levantar la mano. Después siguen todas las demás letras, con los mismos pasos.',
    ask: '¿El orden de los trazos es el correcto? ¿Qué orden de letras usarías?',
    ...level('t-calco'),
  },
  {
    id: 'memoria',
    title: 'Una frase, y una palabra de memoria',
    about: 'Dos renglones de una página más avanzada. Primero copia una frase corta. Después escribe luna sin ver el modelo.',
    ask: '¿Pedirías escribir de memoria? ¿Qué frases o palabras sumarías?',
    before: null,
    start: {
      at: 'game',
      initial: { view: 'play', levelId: LATE_PAGE[0] },
      page: { number: STORY_PAGES + 1, theme: null, levelIds: LATE_PAGE, start: 0 },
    },
  },
  {
    id: 'final',
    title: 'El zoológico completo',
    about: 'Así queda cuando volvieron todos los animales. Podés tocarlos y abrir la libreta, donde se guarda lo que escribió. Las páginas del cuaderno siguen sin final.',
    ask: 'Mirando todo el recorrido, ¿qué falta y qué sobra?',
    before: null,
    start: { at: 'map' },
  },
]

export const tourStop = (id: string): TourStop | undefined => TOUR_STOPS.find((s) => s.id === id)

/** The levels of the story a child has behind them at this stop. */
export function levelsBefore(stop: TourStop): readonly string[] {
  return stop.before === null ? STORY : STORY.slice(0, STORY.indexOf(stop.before))
}

const pagesAt = (stop: TourStop): number => stop.pages ?? (stop.before === null ? STORY_PAGES : pagesBefore(stop.before))

/** The records of a child who went well through all of it. */
export function recordsAt(stop: TourStop): Record<string, LevelRecord> {
  const done: LevelRecord = { ...EMPTY_RECORD, approvals: 1, attempts: 1, bestAccuracy: 85, bestFluency: 85 }
  const filed = levelsBefore(stop)
  const out: Record<string, LevelRecord> = Object.fromEntries(filed.map((id) => [id, done]))
  for (const { deduction } of ADVENTURES) if (deduction && filed.includes(deduction.after)) out[caseSolvedId(deduction.caseId)] = done
  if (stop.before === null) for (const kase of DETECTIVE_CASES) out[caseSolvedId(kase.id)] = done
  const pages = pagesAt(stop)
  if (pages > 0) out[NOTEBOOK_RECORD_ID] = { ...EMPTY_RECORD, approvals: pages, attempts: pages * 5 }
  return out
}

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

/** What this stop skips, so the reviewer knows how far on the child is. */
export function skippedLine(stop: TourStop): string | null {
  const filed = levelsBefore(stop)
  const games = filed.filter((id) => !getLevel(id).notebook).length
  if (games === 0) return null
  const letters = filed.filter((id) => id.endsWith('-calco')).length
  const pages = pagesAt(stop)
  const parts = [
    count(games, 'juego', 'juegos'),
    ...(letters > 0 ? [count(letters, 'letra', 'letras')] : []),
    ...(pages > 0 ? [count(pages, 'página del cuaderno', 'páginas del cuaderno')] : []),
  ]
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}` : parts[0]
  return `En la app completa, el chico llega acá después de ${list}.`
}
