// The three child-facing screens: pick yourself, make yourself, enter a key.
// No reading needed: every choice is a picture and the narrator says the prompt.
import { useState } from 'react'
import { playSfx } from '../audio/sfx'
import SpeakButton from '../voice/SpeakButton'
import { useNarration } from '../voice/useNarration'
import { ANIMAL_SPOKEN, PROFILE_ANIMALS, PROFILE_COLOURS, type ProfileAnimal, type ProfileColourId } from './animals'
import { KEY_LINE, keyNoticeView, noticeAfterLookup, type KeyNotice } from './keyNotice'
import { KEY_LENGTH, type PictureKey } from './pictureKey'
import { pickerLayout } from './pickerLayout'
import { MAX_PROFILES, type Profile } from './registry'
import { hasSign, type ProgressSign } from './progressSign'
import { ZOO_ANIMAL_ART } from '../detective/assets'
import { ArtImg } from '../puppet/ArtFigure'
import { BackIcon, ContinueIcon } from '../detective/icons'
import { LetterInk } from '../screen/LetterStrip'
import {
  AnimalFace,
  ColourDab,
  ColourSwatchStyle,
  EraseIcon,
  KeyIcon,
  NoSignalIcon,
  ShrugCue,
  PlusIcon,
  ProfilePlace,
} from './ProfileUi'

export const WHO_PLAYS_LINE = '¿Quién va a jugar?'
export const MAKE_LINE = 'Elegí tu animal y tu color.'
export { KEY_LINE, KEY_MISSING_LINE, KEY_OFFLINE_LINE, type KeyNotice } from './keyNotice'

function Top({ line, onBack }: { line: string; onBack?: () => void }) {
  return (
    <div className="cv-prof-top">
      {onBack ? (
        <button type="button" className="cv-prof-round" data-paper-tap="" aria-label="Volver" onClick={onBack}>
          <BackIcon />
        </button>
      ) : (
        <span style={{ width: 'var(--cv-tap-size, 64px)' }} />
      )}
      <SpeakButton line={line} />
    </div>
  )
}

/** The wordless record on a child's card: the animals they rescued, the letters they wrote. */
export function ProgressSignRow({ sign }: { sign: ProgressSign }) {
  return (
    <span className="cv-pick-sign" data-progress-animals={sign.animals.length} data-progress-letters={sign.letters.length} aria-hidden="true">
      {sign.animals.length > 0 && (
        <span className="cv-pick-sign-row">
          {sign.animals.map((id) => (
            <ArtImg key={id} art={ZOO_ANIMAL_ART[id]} className="cv-pick-sign-animal" />
          ))}
        </span>
      )}
      {sign.letters.length > 0 && (
        <span className="cv-pick-sign-row cv-pick-sign-row--letters">
          {sign.letters.map((w) => (
            <span key={w.key} className="cv-pick-sign-letter">
              <LetterInk writing={w} />
            </span>
          ))}
        </span>
      )}
    </span>
  )
}

export interface PickerProps {
  profiles: readonly Profile[]
  /** What each child has done, by profile id: a card without an entry shows only the face. */
  progress?: Readonly<Record<string, ProgressSign>>
  onPick: (profile: Profile) => void
  onNew: () => void
  onKey: () => void
}

/** Shown at every app open. With profiles it doubles as the "continue" button. */
export function ProfilePicker({ profiles, progress, onPick, onNew, onKey }: PickerProps) {
  useNarration(WHO_PLAYS_LINE)
  const layout = pickerLayout(profiles.length)
  const cards = profiles.map((p) => {
    const sign = progress?.[p.id]
    return (
      <button
        key={p.id}
        type="button"
        className={hasSign(sign) ? 'cv-pick cv-pick--sign' : 'cv-pick'}
        data-paper-card=""
        data-profile={p.id}
        style={ColourSwatchStyle(p.colour)}
        aria-label={`Jugar con ${ANIMAL_SPOKEN[p.animal]}`}
        onClick={() => {
          playSfx('tap')
          onPick(p)
        }}
      >
        <AnimalFace animal={p.animal} />
        {hasSign(sign) && <ProgressSignRow sign={sign} />}
      </button>
    )
  })
  const actions = [
    <button key="new" type="button" className="cv-pick cv-pick--dashed" data-paper-card="" data-action="new" aria-label="Un niño o niña nuevo" onClick={onNew}>
      <PlusIcon />
    </button>,
    <button key="key" type="button" className="cv-pick cv-pick--key" data-paper-card="" data-action="key" aria-label="Tengo una llave" onClick={onKey}>
      <KeyIcon />
    </button>,
  ]
  if (layout === 'roomy') {
    return (
      <div className="cv-prof" data-screen="profile-picker" data-picker-layout="roomy">
      <ProfilePlace />
        <Top line={WHO_PLAYS_LINE} />
        <div className="cv-prof-body">
          <div className="cv-prof-grid">
            {cards}
            {actions}
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="cv-prof cv-prof--pick" data-screen="profile-picker" data-picker-layout="shelf">
      <ProfilePlace />
      <Top line={WHO_PLAYS_LINE} />
      {/* Each child keeps their own place: a fixed number of columns, profiles in the order they
          were made, the shelf anchored to the top so growing it never moves a card. It holds
          every place up to the maximum (free ones drawn faintly) and only grows downward past
          it; the plus and key cards sit in a row of their own beneath it. */}
      <div className="cv-prof-body cv-prof-body--shelf">
        <div className="cv-prof-shelf">
          {cards}
          {Array.from({ length: Math.max(0, MAX_PROFILES - profiles.length) }, (_, i) => (
            <span key={`free-${i}`} className="cv-pick-slot" data-free-slot="" aria-hidden="true" />
          ))}
        </div>
        <div className="cv-prof-actions">{actions}</div>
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
      <ProfilePlace />
      <Top line={MAKE_LINE} onBack={onBack} />
      <div className="cv-prof-body">
        <div className="cv-look-animals">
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
              onClick={() => {
                playSfx('tap')
                setColour(c.id)
              }}
            >
              <ColourDab id={c.id} />
            </button>
          ))}
        </div>
        {/* Who they are about to be, big, beside the one gold thing to press. */}
        <div className="cv-look">
          <span className="cv-look-card" style={ColourSwatchStyle(colour)} aria-hidden="true">
            <AnimalFace animal={animal} />
          </span>
          <button type="button" className="cv-prof-go" aria-label="Listo" data-action="done" onClick={() => onDone({ animal, colour })}>
            <ContinueIcon />
          </button>
        </div>
      </div>
    </div>
  )
}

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
  // Bumped per failed lookup so the cue and its voice replay even for two failures in a row.
  const [attempt, setAttempt] = useState(0)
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
          const outcome = noticeAfterLookup(result, false)
          if (outcome) {
            setNotice(outcome)
            setAttempt((n) => n + 1)
            setSlots([])
          }
        },
        () => {
          setBusy(false)
          setNotice(noticeAfterLookup(null, true))
          setAttempt((n) => n + 1)
          setSlots([])
        },
      )
    }
  }
  const { line, cue, shake } = keyNoticeView(notice)
  return (
    <div className="cv-prof" data-screen="key-entry" data-notice={notice ?? ''}>
      <ProfilePlace />
      <Top line={line} onBack={onBack} />
      <div className="cv-prof-body">
        <div className={shake ? 'cv-prof-slots cv-prof-slots--shake' : 'cv-prof-slots'} key={shake ? `shake-${attempt}` : 'still'}>
          {Array.from({ length: KEY_LENGTH }, (_, i) => (
            <div key={i} className={i < slots.length ? 'cv-slot cv-slot--on' : 'cv-slot'}>
              {i < slots.length && <AnimalFace animal={PROFILE_ANIMALS[slots[i]]} />}
            </div>
          ))}
          <button
            type="button"
            className="cv-prof-round"
            data-paper-tap=""
            aria-label="Borrar el último"
            disabled={busy || slots.length === 0}
            onClick={() => setSlots((s) => s.slice(0, -1))}
          >
            <EraseIcon />
          </button>
        </div>
        {cue && (
          <div className="cv-key-cue" data-cue={cue} key={`cue-${attempt}`} aria-hidden="true">
            {cue === 'shrug' ? <ShrugCue /> : <NoSignalIcon />}
          </div>
        )}
        {notice && <NoticeSpeaker line={line} key={`say-${attempt}`} />}
        <div className="cv-keypad">
          {PROFILE_ANIMALS.map((a, i) => (
            <button key={a} type="button" className="cv-pick cv-pick--plain" data-paper-card="" aria-label={ANIMAL_SPOKEN[a]} disabled={busy} onClick={() => tap(i)}>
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
