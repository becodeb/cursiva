// The grown-up area: reached only by pressing a small corner control for about two
// seconds, so a child tapping around never opens it. A teacher or parent can delete
// a profile (with a confirmation) and read its picture key. It is written for adults
// and may use words; the child-facing screens never do.
import { useEffect, useRef, useState } from 'react'
import { AnimalFace, ColourSwatchStyle, LockIcon } from './ProfileUi'
import { keyAnimals } from './pictureKey'
import type { Profile } from './registry'

export const LONG_PRESS_MS = 2000

/** Pure so a test can drive it without a DOM: calls `onFire` once after `ms` unless cancelled. */
export function startLongPress(
  onFire: () => void,
  ms: number = LONG_PRESS_MS,
  schedule: (fn: () => void, ms: number) => unknown = setTimeout,
  cancel: (handle: unknown) => void = (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
): () => void {
  const handle = schedule(onFire, ms)
  return () => cancel(handle)
}

export function GrownUpCorner({ onOpen }: { onOpen: () => void }) {
  const [holding, setHolding] = useState(false)
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])
  const release = () => {
    stop.current?.()
    stop.current = null
    setHolding(false)
  }
  return (
    <button
      type="button"
      className={holding ? 'cv-grown cv-grown--holding' : 'cv-grown'}
      aria-label="Zona para adultos: mantené apretado dos segundos"
      onPointerDown={() => {
        release()
        setHolding(true)
        stop.current = startLongPress(() => {
          stop.current = null
          setHolding(false)
          onOpen()
        })
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        // Keyboard users hold nothing: Enter plus Shift opens it, a child's tap does not.
        if (e.key === 'Enter' && e.shiftKey) onOpen()
      }}
    >
      <LockIcon />
    </button>
  )
}

export interface GrownUpAreaProps {
  profiles: readonly Profile[]
  /** The profile being played right now, if any. */
  activeId: string | null
  onDelete: (id: string) => void
  /** Back to the picker (reloads while a profile is active). */
  onSwitch?: () => void
  onClose: () => void
}

export function GrownUpArea({ profiles, activeId, onDelete, onSwitch, onClose }: GrownUpAreaProps) {
  const [sure, setSure] = useState<string | null>(null)
  return (
    <div className="cv-grown-sheet" role="dialog" aria-modal="true" aria-label="Zona para adultos">
      <div className="cv-grown-card">
        <h2>Zona para adultos</h2>
        <p>
          Cada niño o niña tiene su animal y su llave de cinco dibujos. Con la llave puede seguir jugando en otro
          dispositivo. No se guarda ningún nombre.
        </p>
        {profiles.length === 0 && <p>Todavía no hay perfiles en este dispositivo.</p>}
        {profiles.map((profile) => (
          <div className="cv-grown-row" key={profile.id} data-profile={profile.id}>
            <div className="cv-grown-thumb" style={ColourSwatchStyle(profile.colour)}>
              <AnimalFace animal={profile.animal} />
            </div>
            <div className="cv-grown-key" aria-label="Llave de dibujos">
              {keyAnimals(profile.key).map((animal, i) => (
                <span key={i}>
                  <AnimalFace animal={animal} />
                </span>
              ))}
            </div>
            <span style={{ fontSize: 15, color: '#5f5a4c' }} data-synced={profile.syncedAt ? 'yes' : 'no'}>
              {profile.syncedAt ? 'Copia en el servidor: sí' : 'Copia en el servidor: todavía no'}
            </span>
            <div className="cv-grown-actions">
              {sure === profile.id ? (
                <>
                  <button type="button" data-paper-card="" className="cv-paper-btn" onClick={() => setSure(null)}>
                    No
                  </button>
                  <button
                    type="button"
                    data-paper-card=""
                    className="cv-paper-btn cv-paper-btn--clay-full"
                    onClick={() => {
                      setSure(null)
                      onDelete(profile.id)
                    }}
                  >
                    Sí, borrar
                  </button>
                </>
              ) : (
                <button type="button" data-paper-card="" className="cv-paper-btn cv-paper-btn--clay" onClick={() => setSure(profile.id)}>
                  Borrar
                </button>
              )}
            </div>
            {sure === profile.id && (
              <p style={{ flexBasis: '100%', margin: 0 }}>
                ¿Borrar este perfil y todo su progreso de este dispositivo?
                {profile.id === activeId ? ' Es el que está jugando ahora.' : ''} La copia guardada con la llave en el
                servidor no se borra: con la llave se puede recuperar.
              </p>
            )}
          </div>
        ))}
        <div className="cv-grown-row" style={{ justifyContent: 'flex-end' }}>
          {onSwitch && (
            <button type="button" data-paper-card="" className="cv-paper-btn" onClick={onSwitch}>
              Cambiar de niño o niña
            </button>
          )}
          <button type="button" data-paper-card="" className="cv-paper-btn" onClick={onClose}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}
