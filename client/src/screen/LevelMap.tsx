// Level map (docs/04 §3.2 "Mapa de niveles con fases, estado y progreso").
// One row per pedagogical phase; each level is a large tap target showing its
// state — locked / available / approved. Locked is DIMMED, never scolding: the
// unlock rule is two approvals, because one pass can be luck (docs/08 §4).
import type { CSSProperties } from 'react'
import { CHROME_INK } from '../puppet/chrome'
import { PAPER_CARD_SHADOW, PAPER_EDGE, SHEET_PAPER, WOOD_BOARD, WOOD_EDGE } from '../puppet/rig'
import { LEVELS, PHASE_TITLES, levelsByPhase } from '../levels/catalog'
import { APPROVALS_TO_UNLOCK } from '../game/types'
import type { LevelProgressStore } from '../game/LevelProgressStore'
import type { Phase } from '../levels/types'

export interface LevelMapProps {
  store: LevelProgressStore
  onPlay: (levelId: string) => void
  onReset: () => void
  /** Re-render hook after the test-drive flag flips. */
  onToggleTestMode: () => void
  /** True after the last level was cleared — a short closing line, no fanfare. */
  finished?: boolean
}

const CARD: CSSProperties = {
  minHeight: 64,
  minWidth: 168,
  padding: '10px 18px',
  borderRadius: 18,
  border: `3px solid ${PAPER_EDGE}`,
  background: SHEET_PAPER,
  boxShadow: PAPER_CARD_SHADOW,
  color: CHROME_INK,
  fontSize: 18,
  fontWeight: 700,
  textAlign: 'left',
  cursor: 'pointer',
}

/** Distinct phases present in the catalog, in ascending order. */
function phases(): Phase[] {
  const seen = new Set<Phase>()
  for (const level of LEVELS) seen.add(level.phase)
  return [...seen].sort((a, b) => a - b)
}

export default function LevelMap({ store, onPlay, onReset, onToggleTestMode, finished = false }: LevelMapProps) {
  const confirmReset = (): void => {
    if (window.confirm('¿Borrar todo el progreso y empezar de nuevo?')) onReset()
  }

  // Evaluation affordance (docs/04 section 1): walking to phase 5 legitimately
  // takes eight approvals, which makes the later mechanics untestable. The
  // toggle unlocks the catalog WITHOUT touching progress.
  const testMode = store.isTestMode()
  const toggleTestMode = (): void => {
    store.setTestMode(!testMode)
    onToggleTestMode()
  }

  return (
    <main
      style={{
        maxWidth: 900,
        margin: '0 auto',
        padding: '20px 16px',
        background: '#fff4d8',
        minHeight: '100dvh',
        boxSizing: 'border-box',
        color: CHROME_INK,
      }}
    >
      <h1 style={{ fontSize: 28, fontWeight: 800, margin: '0 0 4px' }}>Cursiva</h1>
      <p style={{ margin: '0 0 18px', fontSize: 18, color: '#5f5a4c' }}>Elegí un camino</p>
      {finished && (
        <p role="status" style={{ fontSize: 22, fontWeight: 600, margin: '0 0 18px' }}>
          ¡Terminaste todos los niveles!
        </p>
      )}
      {phases().map((phase) => (
        <section key={phase} style={{ marginBottom: 26 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 10px' }}>
            Fase {phase} · {PHASE_TITLES[phase]}
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            {levelsByPhase(phase).map((level) => {
              const record = store.get(level.id)
              const unlocked = store.isUnlocked(level.id)
              const approved = record.approvals >= APPROVALS_TO_UNLOCK
              return (
                <button
                  key={level.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onPlay(level.id)}
                  aria-label={`${level.title}: ${
                    !unlocked ? 'bloqueado' : approved ? 'aprobado' : 'disponible'
                  }`}
                  style={{
                    ...CARD,
                    ...(unlocked
                      ? approved
                        ? { background: WOOD_BOARD, borderColor: WOOD_EDGE }
                        : null
                      : { opacity: 0.4, cursor: 'default', boxShadow: 'none' }),
                  }}
                >
                  <span style={{ display: 'block' }}>
                    {unlocked && approved ? '\u2713 ' : ''}
                    {level.title}
                  </span>
                  <span style={{ display: 'block', fontSize: 15, fontWeight: 600, color: '#5f5a4c' }}>
                    {!unlocked
                      ? 'bloqueado'
                      : approved
                        ? `aprobado ${record.approvals}/${APPROVALS_TO_UNLOCK} · precisión ${record.bestAccuracy} · fluidez ${record.bestFluency}`
                        : record.approvals > 0
                          ? `disponible · ${record.approvals}/${APPROVALS_TO_UNLOCK}`
                          : 'disponible'}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      ))}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <button
          type="button"
          onClick={confirmReset}
          style={{ ...CARD, minHeight: 48, minWidth: 0, fontSize: 16, fontWeight: 600, color: '#5f5a4c' }}
        >
          Reiniciar progreso
        </button>
        <button
          type="button"
          onClick={toggleTestMode}
          aria-pressed={testMode}
          style={{
            ...CARD,
            minHeight: 48,
            minWidth: 0,
            fontSize: 16,
            fontWeight: 600,
            color: testMode ? CHROME_INK : '#5f5a4c',
            background: testMode ? WOOD_BOARD : SHEET_PAPER,
          }}
        >
          {testMode ? '\u2713 Modo prueba: todo abierto' : 'Modo prueba: abrir todo'}
        </button>
      </div>
    </main>
  )
}
