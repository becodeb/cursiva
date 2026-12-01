// The three child-facing screens: pick yourself, make yourself, enter a key.
// No reading needed: every choice is a picture and the narrator says the prompt.
import { useState } from 'react'
import { playSfx } from '../audio/sfx'
import SpeakButton from '../voice/SpeakButton'
import { useNarration } from '../voice/useNarration'
import { ANIMAL_SPOKEN, colourOf, PROFILE_ANIMALS, PROFILE_COLOURS, type ProfileAnimal, type ProfileColourId } from './animals'
import { KEY_LENGTH, type PictureKey } from './pictureKey'
import type { Profile } from './registry'
import {
  AnimalFace,
  BackIcon,
  ColourSwatchStyle,
  EraseIcon,
  KeyIcon,
  PlusIcon,
  TickIcon,
} from './ProfileUi'

export const WHO_PLAYS_LINE = '¿Quién va a jugar?'
export const MAKE_LINE = 'Elegí tu animal y tu color.'
export const KEY_LINE = 'Tocá los cinco dibujos de tu llave.'
export const KEY_MISSING_LINE = 'No encontré esa llave. Probá de nuevo.'
export const KEY_OFFLINE_LINE = 'Ahora no puedo buscarla. Probá más tarde.'

function Top({ line, onBack }: { line: string; onBack?: () => void }) {
  return (
    <div className="cv-prof-top">
      {onBack ? (
        <button type="button" className="cv-prof-round" aria-label="Volver" onClick={onBack}>
          <BackIcon />
        </button>
      ) : (
        <span style={{ width: 'var(--cv-tap-size, 64px)' }} />
      )}
      <SpeakButton line={line} />
    </div>
  )
}

export interface PickerProps {
  profiles: readonly Profile[]
  onPick: (profile: Profile) => void
  onNew: () => void
  onKey: () => void
}

/** Shown at every app open. With profiles it doubles as the "continue" button. */
export function ProfilePicker({ profiles, onPick, onNew, onKey }: PickerProps) {
  useNarration(WHO_PLAYS_LINE)
  return (
    <div className="cv-prof" data-screen="profile-picker">
      <Top line={WHO_PLAYS_LINE} />
      <div className="cv-prof-body">
        <div className="cv-prof-grid">
          {profiles.map((p) => (
            <button
              key={p.id}
              type="button"
              className="cv-pick"
              data-profile={p.id}
              style={ColourSwatchStyle(p.colour)}
              aria-label={`Jugar con ${ANIMAL_SPOKEN[p.animal]}`}
              onClick={() => {
                playSfx('tap')
                onPick(p)
              }}
            >
              <AnimalFace animal={p.animal} />
            </button>
          ))}
          <button type="button" className="cv-pick cv-pick--dashed" data-action="new" aria-label="Un niño o niña nuevo" onClick={onNew}>
            <PlusIcon />
          </button>
          <button type="button" className="cv-pick cv-pick--key" data-action="key" aria-label="Tengo una llave" onClick={onKey}>
            <KeyIcon />
          </button>
        </div>
      </div>
    </div>
  )
}

export interface CreatorProps {
  initial: { animal: ProfileAnimal; colour: ProfileColourId }
  onDone: (look: { animal: ProfileAnimal; colour: ProfileColourId }) => void
  onBack: () => void
}

export function ProfileCreator({ initial, onDone, onBack }: CreatorProps) {
  const [animal, setAnimal] = useState(initial.animal)
  const [colour, setColour] = useState(initial.colour)
  useNarration(MAKE_LINE)
  return (
    <div className="cv-prof" data-screen="profile-creator">
      <Top line={MAKE_LINE} onBack={onBack} />
      <div className="cv-prof-body">
        <div className="cv-prof-grid" style={{ ['--cv-card' as string]: 'clamp(56px, 13dvmin, 96px)' }}>
          {PROFILE_ANIMALS.map((a) => (
            <button
              key={a}
              type="button"
              className="cv-pick"
              aria-pressed={a === animal}
              aria-label={ANIMAL_SPOKEN[a]}
              style={ColourSwatchStyle(colour)}
              onClick={() => {
                playSfx('tap')
                setAnimal(a)
              }}
            >
              <AnimalFace animal={a} />
            </button>
          ))}
        </div>
        <div className="cv-swatches">
          {PROFILE_COLOURS.map((c) => (
            <button
              key={c.id}
              type="button"
              className="cv-swatch2"
              aria-pressed={c.id === colour}
              aria-label={`Color ${c.id}`}
              style={{ background: colourOf(c.id).fill, borderColor: colourOf(c.id).edge }}
              onClick={() => {
                playSfx('tap')
                setColour(c.id)
              }}
            />
          ))}
        </div>
        <button type="button" className="cv-prof-go" aria-label="Listo" data-action="done" onClick={() => onDone({ animal, colour })}>
          <TickIcon />
        </button>
      </div>
    </div>
  )
}

export type KeyNotice = 'missing' | 'offline' | null

export interface KeyEntryProps {
  /** Resolves when the lookup is over. A found key moves on by itself (the parent changes screen). */
  onSubmit: (key: PictureKey) => Promise<KeyNotice>
  onBack: () => void
}

/** Five taps on drawn animals. A wrong or unreachable key never shows an error, only a voice. */
export function KeyEntry({ onSubmit, onBack }: KeyEntryProps) {
  const [slots, setSlots] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<KeyNotice>(null)
  useNarration(KEY_LINE)
  const tap = (index: number) => {
    if (busy || slots.length >= KEY_LENGTH) return
    playSfx('tap')
    const next = [...slots, index]
    setSlots(next)
    setNotice(null)
    if (next.length === KEY_LENGTH) {
      setBusy(true)
      onSubmit(next).then(
        (result) => {
          setBusy(false)
          if (result) {
            setNotice(result)
            setSlots([])
          }
        },
        () => {
          setBusy(false)
          setNotice('offline')
          setSlots([])
        },
      )
    }
  }
  const line = notice === 'missing' ? KEY_MISSING_LINE : notice === 'offline' ? KEY_OFFLINE_LINE : KEY_LINE
  return (
    <div className="cv-prof" data-screen="key-entry" data-notice={notice ?? ''}>
      <Top line={line} onBack={onBack} />
      <div className="cv-prof-body">
        <div className="cv-prof-slots">
          {Array.from({ length: KEY_LENGTH }, (_, i) => (
            <div key={i} className={i < slots.length ? 'cv-slot cv-slot--on' : 'cv-slot'}>
              {i < slots.length && <AnimalFace animal={PROFILE_ANIMALS[slots[i]]} />}
            </div>
          ))}
          <button
            type="button"
            className="cv-prof-round"
            aria-label="Borrar el último"
            disabled={busy || slots.length === 0}
            onClick={() => setSlots((s) => s.slice(0, -1))}
          >
            <EraseIcon />
          </button>
        </div>
        {notice && <NoticeSpeaker line={line} />}
        <div className="cv-keypad">
          {PROFILE_ANIMALS.map((a, i) => (
            <button key={a} type="button" className="cv-pick cv-pick--plain" aria-label={ANIMAL_SPOKEN[a]} disabled={busy} onClick={() => tap(i)}>
              <AnimalFace animal={a} />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Says the notice once, when it appears (the tap that led here was a user gesture). */
function NoticeSpeaker({ line }: { line: string }) {
  useNarration(line)
  return null
}
