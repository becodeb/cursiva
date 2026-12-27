/** App shell. The entry point is the ZOO MAP (`docs/12_MAPA_DEL_ZOOLOGICO.md`):
 * one drawn illustration with registered layers, replacing the home office
 * (`docs/10`) this screen used to open on. Returning from any level still
 * lands here, exactly as it landed on the office before — the map replaces
 * the office as the first thing the child sees and as the shell's own resume
 * destination, not as the game's internal navigation.
 *
 * The U7 letter workbench stays reachable behind a small text toggle, and
 * that toggle lives under the MAP, never on it: the map's own text is the
 * star count and the octopus's phrase, both captioned (`docs/12` §3), and
 * adding a third piece of UI copy there would be an unrelated screen's
 * concern riding along.
 */
import { PAPER_EDGE } from './puppet/rig'
import { Suspense, lazy, useEffect, useState, type CSSProperties } from 'react'
import GameScreen, { initialView, resolveEnterAction, type GameView } from './screen/GameScreen'
import PrologueOpening, { prologueRoute } from './screen/PrologueOpening'
import { hasSeenPrologue, markPrologueSeen } from './screen/prologueSeen'
import { markWelcomed } from './zoo/welcomeBack'
import ZooMap from './screen/ZooMap'
import { LocalProgressStore } from './progress/LocalProgressStore'
import { openProgressStore } from './game/openProgressStore'
import { deepLinkSearch, isDevMode, seededProgressIds, shouldSeedRecoveredDuck } from './canvas/devMode'
import { EMPTY_RECORD } from './game/types'
import type { LevelRecord } from './game/types'
import ScreenTransition from './screen/ScreenTransition'
import { peekPendingDeparture } from './zoo/rescueFlight'
import type { NotebookPage } from './zoo/practicePath'
import ProfileGate, { bypassesPicker } from './profiles/ProfileGate'
import { enterWithKey, startProfileSync } from './profiles/syncRuntime'
import { onRemoteApplied } from './profiles/syncEvents'
import { deviceStorage } from './profiles/storage'
import { getActiveProfile } from './profiles/active'
import { noteScreen } from './telemetry'
import CommentButton from './telemetry/CommentButton'
import RescueBoundary from './screen/RescueBoundary'

/** The old letter workbench, for adults only. It is the one screen that uses `framer-motion`,
 *  so it is downloaded when somebody opens it and never by a child. */
const MainScreen = lazy(() => import('./screen/MainScreen'))

/** Which shell is on screen. `game` carries where to open it, which is how
 * the map's own routing decision (`nextAdventure`) reaches the game without
 * the game having to re-derive it. `prologue` (add-caretaker-prologue
 * design.md D2) is the caretaker's opening, shown before the map on a
 * child's first visit — a `Shell` variant, not a `GameView`: the opening
 * happens BEFORE the map, which the game shell never owns. */
export type Shell =
  | { at: 'map' }
  | { at: 'game'; initial?: GameView; page?: NotebookPage }
  | { at: 'workbench' }
  | { at: 'prologue'; from?: number }

/** Whether the opening still has to be shown: not when the child finished or skipped it
 *  (`screen/prologueSeen.ts`, a per-child key), and not when they already filed a level
 *  (design.md D2: an empty record set is a fresh install, which is how every child who
 *  played before that key existed keeps skipping it). */
export function firstVisit(records: Readonly<Record<string, LevelRecord>>, prologueSeen = false): boolean {
  return !prologueSeen && Object.keys(records).length === 0
}

/**
 * The identity `ScreenTransition` (prewriting-stage-completion T8 item 4)
 * keys its wrapper by, at the SHELL level: stable across an in-place update
 * of the same shell (a prologue plate advancing, a `GameScreen` internal
 * view switch — that screen keys its OWN transitions separately,
 * `GameScreen.tsx`'s own `screenTransitionKey`), different whenever the
 * shell itself actually changes. `trip` (`App`'s own state, bumped on every
 * `onEnter` from the map) is what makes re-entering the game shell from the
 * map replay the fade even though `shell.at` reads `'game'` both times.
 */
export function shellTransitionKey(shell: Shell, trip: number): string {
  switch (shell.at) {
    case 'prologue':
      return 'prologue'
    case 'map':
      return 'map'
    case 'workbench':
      return 'workbench'
    case 'game':
      return `game:${trip}`
  }
}

/** The map is a resume control, so it needs the persisted records — but only
 * at the moment it is shown. Reading them through a store constructed right
 * here, each time, is deliberate: `LevelProgressStore` caches on construction,
 * so a long-lived second instance would go stale the moment the game wrote
 * anything (`game/openProgressStore.ts`). */
function readRecords(): Readonly<Record<string, LevelRecord>> {
  return openProgressStore().all()
}

/**
 * `?debug=pato-recuperado`, dev-gated (`canvas/devMode.ts`): files
 * `duck-trail4` before the map's own records are read, so the zoo map can
 * be captured with the duck already standing at the pond without a live
 * interactive session or manual devtools edit
 * (duck-undulations-and-sector-backdrop, screenshot verification).
 * Idempotent — filing an already-filed level is a no-op.
 */
function maybeSeedRecoveredDuck(search: string, dev: boolean): void {
  if (!dev || !shouldSeedRecoveredDuck(search)) return
  const store = openProgressStore()
  if (store.get('duck-trail4').approvals < 1) {
    store.save('duck-trail4', { ...EMPTY_RECORD, approvals: 1 })
  }
}

/**
 * `?debug=progreso:<id>,<id>,…`, dev-gated (`canvas/devMode.ts`'s
 * `seededProgressIds`, design.md §9): files every listed id before the
 * map's own records are read, generalizing `maybeSeedRecoveredDuck`'s one
 * hardcoded id into an arbitrary list — the same idempotent shape, one
 * store read and one guarded write per id.
 */
function maybeSeedProgress(search: string, dev: boolean): void {
  if (!dev) return
  const ids = seededProgressIds(search)
  if (ids.length === 0) return
  const store = openProgressStore()
  for (const id of ids) {
    if (store.get(id).approvals < 1) {
      store.save(id, { ...EMPTY_RECORD, approvals: 1 })
    }
  }
}

/** A `?nivel=` deep link skips the map — AND the opening (`prologue-opening`
 * spec "A `?nivel=` Deep Link Bypasses the Opening"): the link exists so a
 * level can be opened directly while the mechanics are being reviewed, and
 * routing it through either screen would defeat that. `initialView` returns
 * `null` for anything unroutable — including a bare `?nivel=mapa` outside
 * dev mode (design.md §8, "Dev gate on the map route") — so the opening (on
 * a first visit) or the zoo map (otherwise) is the fallback whenever nothing
 * was asked for (design.md D2). */
export function resolveShell(
  search: string,
  dev: boolean,
  records: Readonly<Record<string, LevelRecord>>,
  prologueSeen = false,
): Shell {
  const view = initialView(search, dev)
  if (view) return { at: 'game', initial: view }
  const opening = prologueRoute(search, dev)
  if (opening) return opening
  return firstVisit(records, prologueSeen) ? { at: 'prologue' } : { at: 'map' }
}

/** The impure wrapper: reads `window`, the store and the dev flag, seeds any
 *  requested progress, then hands the pure resolver above the three values
 *  it needs. Split this way because the ORDER of those three branches is
 *  what three `prologue-opening` scenarios actually assert, and a private
 *  function that reads globals can only be checked by reading it. Every
 *  ingredient was already tested alone; what was untested was the
 *  composition — which is the part a later refactor would silently break. */
function initialShell(): Shell {
  const search = deepLinkSearch()
  const dev = isDevMode()
  maybeSeedRecoveredDuck(search, dev)
  maybeSeedProgress(search, dev)
  return resolveShell(search, dev, readRecords(), hasSeenPrologue())
}

export interface GameAppProps {
  /** Open on the map whatever the link says: the screen that was open just broke. */
  atMap?: boolean
  /** One stop of the reviewer's tour: opens on `start`, and where a child would go back
   *  to the map it says so instead (`tour/TourStopApp.tsx`). */
  stop?: { start: Shell; until?: string; onLeave: () => void }
}

export function GameApp({ atMap = false, stop }: GameAppProps = {}) {
  // One store per app: reads localStorage once, monotonic best-of on writes.
  // This is the LETTER store (U7 workbench), unrelated to level progress.
  const [store] = useState(() => new LocalProgressStore())
  const [shell, setShell] = useState<Shell>(() => (atMap ? { at: 'map' } : (stop?.start ?? initialShell())))
  const [records, setRecords] = useState(readRecords)
  // Another device's progress was just merged into this child's storage: the map re-reads it.
  useEffect(() => onRemoteApplied(() => setRecords(readRecords())), [])
  // A fresh mount per trip into the game, so `initial` is honoured every time
  // rather than only on the first one (it is read in a lazy initialiser).
  const [trip, setTrip] = useState(0)
  // The shells that are not the game say where the child is; the game's own screens do it themselves.
  useEffect(() => {
    if (shell.at !== 'game') noteScreen(shell.at === 'workbench' ? 'workbench' : shell.at)
  }, [shell.at])

  // Renamed from `goHome` (zoo-map-home, main-screen spec "Exit Returns to
  // the Zoo Map") — same one function that can reach `{ at: 'map' }`, still
  // what `onExit` receives below.
  const goToMap = () => {
    if (stop) {
      stop.onLeave()
      return
    }
    setRecords(readRecords())
    setShell({ at: 'map' })
  }

  // Dev-only escape hatch: the map is the one screen a destructive control
  // can safely sit on (no in-progress trace to lose, same reasoning
  // `devMode.ts` gives for `LevelMap`'s own "Reiniciar progreso"). Wiping
  // `LevelProgressStore` here and re-reading it is the same pair `goToMap`
  // already does, so the zoo map re-renders fogged over instead of holding
  // stale records.
  const resetDevProgress = () => {
    if (!window.confirm('¿Borrar todo el progreso y empezar de nuevo?')) return
    openProgressStore().reset()
    setRecords(readRecords())
  }

  const activeChild = getActiveProfile()

  if (shell.at === 'prologue') {
    return (
      <ScreenTransition screenKey={shellTransitionKey(shell, trip)}>
        <PrologueOpening
          from={shell.from}
          onDone={() => {
            // Watched to the end or skipped with "Ir al mapa": either way it is seen.
            markPrologueSeen()
            // The opening was this child's welcome: the map must not greet them "de nuevo".
            markWelcomed(activeChild?.id ?? 'device')
            goToMap()
          }}
        />
      </ScreenTransition>
    )
  }

  if (shell.at === 'map') {
    // T24 (docs/19 §6): the lupa wipe is for ORDINARY arrivals at the map.
    // An animal's own flight (`zoo/rescueFlight.ts`, `AdventureClosing.tsx`'s
    // `recordDeparture`, `ZooMap.tsx`'s own receiving half) is the
    // transition for the one hop that just rescued something — a wipe
    // growing over it would clip the animal mid-flight before the circle
    // finished. `peekPendingDeparture` is non-destructive (its own header):
    // `ZooMap`'s `takeDeparture` still needs to find the same handoff once
    // it mounts.
    const wipeKind = peekPendingDeparture() ? 'none' : 'wipe'
    return (
      <ScreenTransition screenKey={shellTransitionKey(shell, trip)} kind={wipeKind}>
        <ZooMap
          records={records}
          child={activeChild ?? undefined}
          // A reload, not a state change: modules keep per-session caches (the pulpito look,
          // the session strokes) that belong to the child who is leaving; the picker shows at every open.
          onChangeChild={activeChild && !stop ? () => window.location.reload() : undefined}
          onEnter={(levelId: string) => {
            setTrip((n) => n + 1)
            // `resolveEnterAction` is the mirror of `resolveNextAction`
            // (duck-undulations-and-sector-backdrop design.md §4): routes
            // through the narrative entry for an adventure's first level,
            // straight to play for every other one.
            setShell({ at: 'game', initial: resolveEnterAction(levelId, records) })
          }}
          // A page of the notebook: its levels in a row, no narrative entry.
          onPage={(page) => {
            setTrip((n) => n + 1)
            setShell({ at: 'game', initial: { view: 'play', levelId: page.levelIds[page.start] }, page })
          }}
        />
        {isDevMode() && (
          <button type="button" onClick={resetDevProgress} style={DEV_RESET_BUTTON}>
            Reiniciar progreso (dev)
          </button>
        )}
      </ScreenTransition>
    )
  }

  const toggle = (
    <div style={{ textAlign: 'center', padding: '12px 0 24px', display: 'flex', gap: 18, justifyContent: 'center' }}>
      <button type="button" onClick={goToMap} style={LINK}>
        el mapa
      </button>
      <button
        type="button"
        onClick={() => setShell((s) => (s.at === 'workbench' ? { at: 'game' } : { at: 'workbench' }))}
        style={LINK}
      >
        {shell.at === 'workbench' ? 'volver al juego' : 'modo letras (viejo)'}
      </button>
    </div>
  )

  if (shell.at === 'workbench') {
    return (
      <ScreenTransition screenKey={shellTransitionKey(shell, trip)}>
        <Suspense fallback={null}>
          <MainScreen store={store} />
        </Suspense>
        {toggle}
      </ScreenTransition>
    )
  }

  // The toggle goes THROUGH the game shell rather than under it: a level is
  // exactly one viewport tall (docs/04 §3.3), so anything appended below it
  // would reintroduce the page scroll the layout exists to remove.
  // `onExit={goToMap}`: leaving any mode (a trail's back control, the
  // deduction's back control) lands on the zoo map, never the internal level
  // map (design.md §8, "onExit, a prop, not a GameAction") — `goToMap` is
  // the only function that can reach `{ at: 'map' }`.
  return (
    <ScreenTransition screenKey={shellTransitionKey(shell, trip)}>
      <GameScreen key={trip} initial={shell.initial} page={shell.page} until={stop?.until} footer={toggle} onExit={goToMap} />
    </ScreenTransition>
  )
}

const LINK = {
  background: 'none',
  border: 'none',
  color: '#5f5a4c',
  fontSize: 14,
  textDecoration: 'underline',
  cursor: 'pointer',
} as const

/** `position: fixed` so it floats above `ZooMap`'s own `.cv-zoo` (100dvh,
 *  `overflow: hidden`) rather than being clipped by it — a corner overlay,
 *  not a layout row, exactly because this control must never compete with
 *  the map's own HUD for space. Bottom-right, not top-right (`docs/18` D8):
 *  the star counter lives in the HUD's own top-right corner
 *  (`.cv-zoo-hud-right`, `screen/ZooMap.tsx`), and this dev-only control
 *  used to sit directly on top of it. */
const DEV_RESET_BUTTON: CSSProperties = {
  position: 'fixed',
  bottom: 8,
  right: 8,
  zIndex: 9999,
  padding: '6px 10px',
  fontSize: 12,
  fontWeight: 600,
  borderRadius: 10,
  border: `2px solid ${PAPER_EDGE}`,
  background: '#fff4d8',
  color: '#5f5a4c',
  cursor: 'pointer',
}

/** The game behind the profile picker. Each child's progress, prologue and keepsakes live
 *  under their own profile (`profiles/`); `GameApp` is mounted fresh for every profile
 *  that is picked, so it reads that child's records and nobody else's. Review links
 *  (`?nivel=`, `?dev`) go straight in on the device storage, but only where `deepLinkSearch`
 *  lets them through (dev build or teacher flag): a child's plain `?dev` gets the picker. */
export default function App() {
  // The comment button lives above every screen, picker included, and renders nothing for a child.
  const comment = <CommentButton />
  const game = <RescueBoundary>{(rescues) => <GameApp atMap={rescues > 0} />}</RescueBoundary>
  if (typeof window !== 'undefined' && bypassesPicker(deepLinkSearch())) {
    return (
      <>
        {game}
        {comment}
      </>
    )
  }
  return (
    <>
      <ProfileGate
        onEnter={(profile) => void startProfileSync(profile, deviceStorage())}
        onKey={(key) => enterWithKey(key, deviceStorage())}
      >
        {() => game}
      </ProfileGate>
      {comment}
    </>
  )
}
