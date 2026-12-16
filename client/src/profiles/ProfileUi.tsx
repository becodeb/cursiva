// Shared pieces of the profile screens: the animal card, the small drawn icons
// and the stylesheet. Nothing here needs reading: a child picks by picture.
import Puppet from '../puppet/Puppet'
import { ArtImg } from '../puppet/ArtFigure'
import { ZOO_CARETAKER_ART } from '../detective/assets'
import { PAPER_CARD_SHADOW } from '../puppet/rig'
import { colourOf, type ProfileAnimal, type ProfileColourId } from './animals'

export const PROFILE_CSS = `
.cv-prof { --cv-card: clamp(110px, 24dvmin, 190px); position: fixed; inset: 0; z-index: 40; display: flex; flex-direction: column; background: #d9efe3; overflow: hidden; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.cv-prof-top { flex: none; display: flex; align-items: center; justify-content: space-between; padding: 1.4dvh 3%; min-height: var(--cv-tap-size, 64px); }
.cv-prof-body { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 1dvh 3% 3dvh; gap: 2dvh; }
.cv-prof-grid { width: 100%; max-width: 980px; display: flex; flex-wrap: wrap; justify-content: center; gap: clamp(10px, 2.4dvmin, 22px); }
/* The picker: a fixed number of columns so a child's card keeps its place when another child is
   added (four children or more; up to three use the large centred row, pickerLayout.ts). The
   shelf is anchored to the top and holds every place (MAX_PROFILES, free ones drawn as faint
   slots), so no count moves a card; past the maximum it only grows downward and the body
   scrolls. The + and key cards sit in a row of their own beneath it. */
.cv-prof--pick { --cols: 4; --gap: clamp(10px, 2.4dvmin, 22px); --cv-card: min(clamp(84px, 19dvmin, 160px), calc((90vw - (var(--cols) - 1) * var(--gap)) / var(--cols))); }
@media (orientation: landscape) { .cv-prof--pick { --cols: 6; } }
.cv-prof-body--shelf { justify-content: flex-start; gap: 0; padding-top: 2.5dvh; }
.cv-prof-shelf { flex: none; box-sizing: content-box; display: grid; grid-template-columns: repeat(var(--cols), var(--cv-card)); grid-auto-rows: var(--cv-card); gap: var(--gap); justify-content: center; align-content: start; padding: var(--gap); border-radius: 28px; width: max-content; max-width: 100%; background: rgba(255, 255, 255, 0.4); border: 3px solid rgba(143, 174, 159, 0.5); min-height: var(--cv-card); }
.cv-prof-shelf > .cv-pick { width: 100%; height: 100%; }
.cv-pick-slot { display: block; border-radius: 22%; background: rgba(255, 255, 255, 0.5); }
.cv-prof-actions { flex: none; display: flex; justify-content: center; gap: calc(var(--gap, 14px) * 2); padding: 2dvh 0 0; }
.cv-pick { box-sizing: border-box; flex: none; width: var(--cv-card); height: var(--cv-card); padding: 5%; border-radius: 22%; border-style: solid; border-width: 4px; cursor: pointer; display: flex; align-items: center; justify-content: center; font: inherit; box-shadow: ${PAPER_CARD_SHADOW}; }
.cv-pick[aria-pressed="true"] { transform: translate(3px, 5px); box-shadow: none; outline: 5px solid #f2b632; outline-offset: 2px; }
.cv-pick > svg { flex: none; width: calc(var(--cv-card) * 0.84); height: calc(var(--cv-card) * 0.84); display: block; pointer-events: none; }
.cv-pick--sign { flex-direction: column; justify-content: space-between; gap: 0; padding: calc(var(--cv-card) * 0.04) calc(var(--cv-card) * 0.05) calc(var(--cv-card) * 0.06); }
.cv-pick--sign > svg { width: calc(var(--cv-card) * 0.5); height: calc(var(--cv-card) * 0.5); }
.cv-pick-sign { flex: none; align-self: stretch; display: flex; flex-direction: column; align-items: center; gap: calc(var(--cv-card) * 0.02); pointer-events: none; }
.cv-pick-sign-row { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: calc(var(--cv-card) * 0.012); }
.cv-pick-sign-row > img, .cv-pick-sign-row > svg { width: calc(var(--cv-card) * 0.15); height: calc(var(--cv-card) * 0.15); object-fit: contain; display: block; background: rgba(255,255,255,0.6); border-radius: 30%; padding: 2px; box-sizing: border-box; }
.cv-pick-sign-letter { width: calc(var(--cv-card) * 0.105); height: calc(var(--cv-card) * 0.105); display: block; background: #fdfcf7; border-radius: 28%; padding: 2px; box-sizing: border-box; }
.cv-pick-sign-letter svg { width: 100%; height: 100%; display: block; }
.cv-pick--plain { background: #fdfcf7; border-color: #decca6; }
.cv-pick--dashed { background: transparent; border: 4px dashed #8fae9f; box-shadow: none; }
.cv-pick--key { background: #fdfcf7; border-color: #decca6; }
.cv-pick > svg.cv-pick-art { width: calc(var(--cv-card) * 0.66); height: calc(var(--cv-card) * 0.66); }
.cv-swatches { display: flex; flex-wrap: wrap; justify-content: center; gap: clamp(8px, 1.6dvmin, 16px); }
.cv-swatch2 { box-sizing: border-box; width: clamp(52px, 9dvmin, 72px); height: clamp(52px, 9dvmin, 72px); border-radius: 50%; border-style: solid; border-width: 4px; cursor: pointer; padding: 0; box-shadow: ${PAPER_CARD_SHADOW}; }
.cv-swatch2[aria-pressed="true"] { outline: 5px solid #f2b632; outline-offset: 2px; transform: translate(3px, 5px); box-shadow: none; }
.cv-prof-go { --sz: clamp(80px, 14dvmin, 110px); box-sizing: border-box; width: var(--sz); height: var(--sz); border-radius: 50%; border: 4px solid #3f8f4f; background: #7ac98a; box-shadow: ${PAPER_CARD_SHADOW}; cursor: pointer; padding: 0; display: flex; align-items: center; justify-content: center; }
.cv-prof-go[disabled] { opacity: 0.35; box-shadow: none; cursor: default; }
.cv-prof-round { --sz: var(--cv-tap-size, 64px); flex: none; box-sizing: border-box; width: var(--sz); height: var(--sz); border-radius: 50%; border: 3px solid #decca6; background: #fdfcf7; box-shadow: ${PAPER_CARD_SHADOW}; cursor: pointer; padding: 0; display: flex; align-items: center; justify-content: center; }
.cv-prof-go > .cv-ic, .cv-prof-round > .cv-ic { flex: none; width: calc(var(--sz) * 0.6); height: calc(var(--sz) * 0.6); display: block; }
.cv-prof-slots { display: flex; gap: clamp(6px, 1.6dvmin, 14px); justify-content: center; }
.cv-slot { box-sizing: border-box; width: clamp(54px, 11dvmin, 88px); height: clamp(54px, 11dvmin, 88px); border-radius: 18%; border: 3px dashed #8fae9f; background: #f4faf6; padding: 4px; display: flex; align-items: center; justify-content: center; }
.cv-slot--on { border: 3px solid #decca6; background: #fdfcf7; }
.cv-slot svg { width: 100%; height: 100%; display: block; }
.cv-keypad { --cv-card: clamp(56px, 12dvmin, 96px); width: 100%; max-width: 860px; display: flex; flex-wrap: wrap; justify-content: center; gap: clamp(6px, 1.4dvmin, 12px); }
.cv-keypad .cv-pick { padding: 4%; border-width: 3px; border-radius: 20%; }
.cv-prof-slots--shake { animation: cv-key-shake 0.55s ease-in-out 1; }
@keyframes cv-key-shake { 0%, 100% { transform: translateX(0); } 18% { transform: translateX(-12px); } 38% { transform: translateX(10px); } 58% { transform: translateX(-7px); } 78% { transform: translateX(4px); } }
.cv-key-cue { flex: none; display: flex; align-items: center; justify-content: center; height: clamp(72px, 15dvmin, 120px); }
.cv-key-cue svg, .cv-key-cue img { height: 100%; width: auto; display: block; }
.cv-key-cue[data-cue="shrug"] { animation: cv-key-pop 0.35s ease-out 1; gap: 4px; }
.cv-key-shrug-octo { height: 100%; width: auto; transform: rotate(-7deg); transform-origin: 50% 100%; }
@keyframes cv-key-pop { from { transform: scale(0.6); opacity: 0; } to { transform: scale(1); opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .cv-prof-slots--shake, .cv-key-cue[data-cue="shrug"] { animation: none; } }
.cv-prof-note { width: 100%; max-width: 560px; text-align: center; }
.cv-prof-note svg { width: clamp(64px, 12dvmin, 96px); height: auto; }
.cv-grown { position: fixed; left: 0; bottom: 0; z-index: 60; width: 44px; height: 44px; padding: 0; border: none; background: transparent; opacity: 0.35; cursor: pointer; touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.cv-grown svg { width: 100%; height: 100%; display: block; }
.cv-grown-ring { stroke-dasharray: 100; stroke-dashoffset: 100; }
.cv-grown--holding .cv-grown-ring { animation: cv-grown-fill 2s linear forwards; }
@keyframes cv-grown-fill { to { stroke-dashoffset: 0; } }
.cv-grown-sheet { position: fixed; inset: 0; z-index: 70; background: rgba(20, 30, 28, 0.55); display: flex; align-items: center; justify-content: center; padding: 2dvh 3%; }
.cv-grown-card { box-sizing: border-box; width: 100%; max-width: 640px; max-height: 100%; overflow-y: auto; background: #fdfcf7; border: 3px solid #decca6; border-radius: 16px; box-shadow: ${PAPER_CARD_SHADOW}; padding: 18px 20px; font: 16px/1.4 system-ui, sans-serif; color: #1e293b; -webkit-user-select: text; user-select: text; }
.cv-grown-card h2 { margin: 0 0 4px; font-size: 20px; }
.cv-grown-card p { margin: 4px 0 12px; font-size: 14px; color: #475569; }
.cv-grown-row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid #e7dcc0; }
.cv-grown-thumb { flex: none; width: 52px; height: 52px; box-sizing: border-box; border-radius: 16px; border: 3px solid; padding: 4px; }
.cv-grown-thumb svg { width: 100%; height: 100%; display: block; }
.cv-grown-key { display: flex; gap: 4px; }
.cv-grown-key span { width: 38px; height: 38px; display: block; background: #fff; border: 2px solid #decca6; border-radius: 8px; padding: 2px; box-sizing: border-box; }
.cv-grown-key svg { width: 100%; height: 100%; display: block; }
.cv-grown-actions { margin-left: auto; display: flex; gap: 8px; }
.cv-grown-btn { min-height: 44px; padding: 8px 14px; border-radius: 10px; border: 2px solid #94a3b8; background: #fff; font: inherit; font-weight: 600; cursor: pointer; color: #1e293b; }
.cv-grown-btn--danger { border-color: #b4322a; color: #b4322a; }
.cv-grown-btn--sure { background: #b4322a; border-color: #b4322a; color: #fff; }
@media (prefers-reduced-motion: reduce) { .cv-grown--holding .cv-grown-ring { animation-duration: 0.01s; } }
`

const INK = '#1e293b'

/** A drawn animal on its colour: the face of a profile everywhere it shows. */
export function AnimalFace({ animal }: { animal: ProfileAnimal }) {
  return <Puppet name={animal} still className="cv-pick-puppet" />
}

export function ColourSwatchStyle(id: ProfileColourId) {
  const c = colourOf(id)
  return { background: c.fill, borderColor: c.edge }
}

export function PlusIcon() {
  return (
    <svg viewBox="0 0 100 100" className="cv-pick-art" aria-hidden="true">
      <path d="M50 18 V82 M18 50 H82" stroke="#6b8a7a" strokeWidth="14" strokeLinecap="round" fill="none" />
    </svg>
  )
}

export function KeyIcon() {
  return (
    <svg viewBox="0 0 100 100" className="cv-pick-art" aria-hidden="true">
      <circle cx="32" cy="50" r="20" fill="none" stroke="#c9902a" strokeWidth="11" />
      <path d="M52 50 H88 M74 50 V66 M88 50 V62" stroke="#c9902a" strokeWidth="11" strokeLinecap="round" fill="none" />
    </svg>
  )
}

export function TickIcon() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="cv-ic">
      <path d="M18 54 L42 76 L84 26" stroke="#fff" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  )
}

export function BackIcon() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="cv-ic">
      <path d="M64 18 L30 50 L64 82" stroke={INK} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  )
}

export function EraseIcon() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="cv-ic">
      <path d="M36 24 H84 V76 H36 L12 50 Z" stroke={INK} strokeWidth="9" strokeLinejoin="round" fill="none" />
      <path d="M52 40 L70 60 M70 40 L52 60" stroke={INK} strokeWidth="9" strokeLinecap="round" />
    </svg>
  )
}

export function LockIcon() {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true">
      <circle className="cv-grown-ring" cx="22" cy="22" r="19" pathLength="100" fill="none" stroke="#3f8f4f" strokeWidth="4" transform="rotate(-90 22 22)" />
      <rect x="14" y="21" width="16" height="12" rx="2.5" fill={INK} />
      <path d="M17 21 V17 a5 5 0 0 1 10 0 V21" stroke={INK} strokeWidth="2.6" fill="none" />
    </svg>
  )
}

/** The Pulpito shrugging: tilted, with a question mark of its own. For a key that does not exist. */
export function ShrugCue() {
  return (
    <>
      <ArtImg art={ZOO_CARETAKER_ART} className="cv-key-shrug-octo" />
      <svg viewBox="0 0 60 80" aria-hidden="true">
        <ellipse cx="30" cy="38" rx="26" ry="32" fill="#fdfcf7" stroke="#decca6" strokeWidth="4" />
        <path d="M19 28 a11 11 0 1 1 18 8 c-5 4 -7 6 -7 12" stroke={INK} strokeWidth="7" strokeLinecap="round" fill="none" />
        <circle cx="30" cy="59" r="4.5" fill={INK} />
      </svg>
    </>
  )
}

/** A cloud with a slash across it: "no signal", for a server that cannot be reached. */
export function NoSignalIcon() {
  return (
    <svg viewBox="0 0 100 80" aria-hidden="true">
      <path d="M26 62 H72 a16 16 0 0 0 2 -31.8 A22 22 0 0 0 31 33 A15 15 0 0 0 26 62 Z" fill="#fdfcf7" stroke="#8a97a6" strokeWidth="6" strokeLinejoin="round" />
      <path d="M16 10 L86 74" stroke="#b4322a" strokeWidth="8" strokeLinecap="round" />
    </svg>
  )
}
