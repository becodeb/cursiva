// Shared pieces of the profile screens: the animal card, the small drawn icons
// and the stylesheet. Nothing here needs reading: a child picks by picture.
import Puppet from '../puppet/Puppet'
import { ArtImg } from '../puppet/ArtFigure'
import { ZOO_CARETAKER_ART } from '../detective/assets'
import { colourDab, PAPER_ICONS } from '../puppet/chrome'
import { PaperFace, SIZED_BY_CLASS } from '../puppet/PaperButton'
import { PAPER_CARD_SHADOW, PAPER_EDGE } from '../puppet/rig'
import { ScenePicture } from '../puppet/scene/Scene'
import { WELCOME_PLACE } from '../puppet/scene/rooms'
import { colourOf, type ProfileAnimal, type ProfileColourId } from './animals'

export const PROFILE_CSS = `
.cv-prof { --cv-card: clamp(110px, 24dvmin, 190px); position: fixed; inset: 0; z-index: 40; display: flex; flex-direction: column; background: #bfe6ee; color: #22303a; overflow: hidden; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.cv-prof-place { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.cv-prof-top { position: relative; flex: none; display: flex; align-items: center; justify-content: space-between; padding: 1.4dvh 3%; min-height: var(--cv-tap-size, 64px); }
.cv-prof-body { position: relative; flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 1dvh 3% 3dvh; gap: 2dvh; }
.cv-prof-grid { width: 100%; max-width: 980px; display: flex; flex-wrap: wrap; justify-content: center; gap: clamp(10px, 2.4dvmin, 22px); }
/* The picker: a fixed number of columns so a child's card keeps its place when another child is
   added (four children or more; up to three use the large centred row, pickerLayout.ts). The
   shelf is anchored to the top and holds every place (MAX_PROFILES, free ones drawn as faint
   slots), so no count moves a card; past the maximum it only grows downward and the body
   scrolls. The + and key cards sit in a row of their own beneath it. */
.cv-prof--pick { --cols: 4; --gap: clamp(10px, 2.4dvmin, 22px); --cv-card: min(clamp(84px, 19dvmin, 160px), calc((90vw - (var(--cols) - 1) * var(--gap)) / var(--cols))); }
@media (orientation: landscape) { .cv-prof--pick { --cols: 6; } }
.cv-prof-body--shelf { justify-content: flex-start; gap: 0; padding-top: 2.5dvh; }
.cv-prof-shelf { flex: none; box-sizing: content-box; display: grid; grid-template-columns: repeat(var(--cols), var(--cv-card)); grid-auto-rows: var(--cv-card); gap: var(--gap); justify-content: center; align-content: start; padding: var(--gap); border-radius: 28px; width: max-content; max-width: 100%; background: #e9c58c; border: 3px solid #c98a4a; box-shadow: ${PAPER_CARD_SHADOW}; min-height: var(--cv-card); }
.cv-prof-shelf > .cv-pick { width: 100%; height: 100%; }
.cv-pick-slot { display: block; border-radius: 22%; background: #dcb273; }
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
.cv-pick--plain { background: #fdfcf7; border-color: ${PAPER_EDGE}; }
.cv-pick--dashed { background: #fff4d8; border: 4px dashed #c9ab74; }
.cv-pick--key { background: #fff4d8; border-color: ${PAPER_EDGE}; }
.cv-pick > svg.cv-pick-art { width: calc(var(--cv-card) * 0.66); height: calc(var(--cv-card) * 0.66); }
.cv-swatches { display: flex; flex-wrap: wrap; justify-content: center; gap: clamp(8px, 1.6dvmin, 16px); }
.cv-swatch2 { box-sizing: border-box; width: clamp(52px, 9dvmin, 72px); height: clamp(52px, 9dvmin, 72px); border: none; background: none; cursor: pointer; padding: 3px; border-radius: 50%; }
.cv-swatch2[aria-pressed="true"] { background: #fffdf6; outline: 5px solid #f2b632; }
.cv-swatch2[aria-pressed="true"] .cv-paper-face { transform: translate(6px, 10px); }
.cv-look { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 1.6dvh clamp(20px, 5vw, 60px); }
.cv-look-card { --cv-card: clamp(120px, 26dvmin, 220px); box-sizing: border-box; width: var(--cv-card); height: var(--cv-card); padding: 5%; border: 5px solid; border-radius: 22%; box-shadow: ${PAPER_CARD_SHADOW}; display: flex; align-items: center; justify-content: center; }
.cv-look-card > svg { width: 100%; height: 100%; display: block; }
.cv-look-animals { display: grid; grid-template-columns: repeat(8, var(--cv-card)); justify-content: center; gap: clamp(6px, 1.4dvmin, 14px); --cv-card: min(clamp(54px, 12dvmin, 100px), calc((94vw - 7 * 14px) / 8)); }
@media (orientation: portrait) { .cv-look-animals { grid-template-columns: repeat(4, var(--cv-card)); --cv-card: clamp(56px, 13dvmin, 110px); } }
@media (max-height: 520px) { .cv-look-card { display: none; } }
.cv-prof-go { flex: none; width: var(--cv-go-size, 96px); height: var(--cv-go-size, 96px); border: none; background: none; cursor: pointer; padding: 0; }
.cv-prof-round { flex: none; width: var(--cv-tap-size, 64px); height: var(--cv-tap-size, 64px); border: none; background: none; cursor: pointer; padding: 0; }
.cv-prof-round[disabled] { opacity: 0.45; cursor: default; }
.cv-prof-slots { display: flex; gap: clamp(6px, 1.6dvmin, 14px); justify-content: center; }
.cv-slot { box-sizing: border-box; width: clamp(54px, 11dvmin, 88px); height: clamp(54px, 11dvmin, 88px); border-radius: 18%; border: 3px dashed #c9ab74; background: #fff4d8; padding: 4px; display: flex; align-items: center; justify-content: center; }
.cv-slot--on { border: 3px solid #decca6; background: #fdfcf7; }
.cv-slot svg { width: 100%; height: 100%; display: block; }
.cv-keypad { --cv-card: clamp(56px, 12dvmin, 96px); width: 100%; max-width: 860px; display: flex; flex-wrap: wrap; justify-content: center; gap: clamp(6px, 1.4dvmin, 12px); }
.cv-keypad .cv-pick { padding: 4%; border-width: 3px; border-radius: 20%; }
.cv-prof-slots--shake { animation: cv-key-shake 0.55s ease-in-out 1; }
@keyframes cv-key-shake { 0%, 100% { transform: translateX(0); } 18% { transform: translateX(-12px); } 38% { transform: translateX(10px); } 58% { transform: translateX(-7px); } 78% { transform: translateX(4px); } }
.cv-key-cue { flex: none; display: flex; align-items: center; justify-content: center; height: clamp(72px, 15dvmin, 120px); }
.cv-key-cue svg, .cv-key-cue img { height: 100%; width: auto; display: block; }
.cv-key-cue[data-cue="shrug"] { animation: cv-key-pop 0.35s ease-out 1; gap: 4px; }
.cv-key-cue:not([data-cue="shrug"]) { box-sizing: border-box; align-self: center; padding: 8px 18px; border: 3px solid ${PAPER_EDGE}; border-radius: 22px; background: #fff4d8; box-shadow: ${PAPER_CARD_SHADOW}; }
.cv-key-shrug-octo { height: 100%; width: auto; transform: rotate(-7deg); transform-origin: 50% 100%; }
@keyframes cv-key-pop { from { transform: scale(0.6); opacity: 0; } to { transform: scale(1); opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .cv-prof-slots--shake, .cv-key-cue[data-cue="shrug"] { animation: none; } }
.cv-grown { position: fixed; left: 0; bottom: 0; z-index: 60; width: 44px; height: 44px; padding: 0; border: none; background: transparent; opacity: 0.75; cursor: pointer; touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.cv-grown > svg { position: absolute; inset: 0; }
.cv-grown > svg.cv-grown-lock { inset: 11px; width: 22px !important; height: 22px !important; }
.cv-grown-ring { stroke-dasharray: 100; stroke-dashoffset: 100; }
.cv-grown--holding .cv-grown-ring { animation: cv-grown-fill 2s linear forwards; }
@keyframes cv-grown-fill { to { stroke-dashoffset: 0; } }
.cv-grown-sheet { position: fixed; inset: 0; z-index: 70; background: rgba(20, 30, 28, 0.55); display: flex; align-items: center; justify-content: center; padding: 2dvh 3%; }
.cv-grown-card { box-sizing: border-box; width: 100%; max-width: 640px; max-height: 100%; overflow-y: auto; background: #fdfcf7; border: 3px solid #decca6; border-radius: 22px; box-shadow: ${PAPER_CARD_SHADOW}; padding: 18px 20px; font-size: 17px; line-height: 1.4; font-weight: 600; color: #22303a; -webkit-user-select: text; user-select: text; }
.cv-grown-card h2 { margin: 0 0 4px; font-size: 24px; font-weight: 800; }
.cv-grown-card p { margin: 4px 0 12px; font-size: 16px; color: #5f5a4c; }
.cv-grown-row > span { flex: 1 1 130px; min-width: 0; text-wrap: balance; }
.cv-grown-row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 10px 0; border-top: 2px dashed #e7dcc0; }
.cv-grown-thumb { flex: none; width: 52px; height: 52px; box-sizing: border-box; border-radius: 16px; border: 3px solid; padding: 4px; }
.cv-grown-thumb svg { width: 100%; height: 100%; display: block; }
.cv-grown-key { display: flex; gap: 4px; }
.cv-grown-key span { width: 38px; height: 38px; display: block; background: #fff; border: 2px solid #decca6; border-radius: 8px; padding: 2px; box-sizing: border-box; }
.cv-grown-key svg { width: 100%; height: 100%; display: block; }
.cv-grown-actions { margin-left: auto; display: flex; gap: 8px; }
@media (prefers-reduced-motion: reduce) { .cv-grown--holding .cv-grown-ring { animation-duration: 0.01s; } }
`

/** A drawn animal on its colour: the face of a profile everywhere it shows. */
export function AnimalFace({ animal }: { animal: ProfileAnimal }) {
  return <Puppet name={animal} still className="cv-pick-puppet" />
}

export function ColourSwatchStyle(id: ProfileColourId) {
  const c = colourOf(id)
  return { background: c.fill, borderColor: c.edge }
}

export function PlusIcon() {
  return <PaperFace scene={PAPER_ICONS.plus} className="cv-pick-art" style={SIZED_BY_CLASS} />
}

export function KeyIcon() {
  return <PaperFace scene={PAPER_ICONS.key} className="cv-pick-art" style={SIZED_BY_CLASS} />
}

export function EraseIcon() {
  return <PaperFace scene={PAPER_ICONS.erase} />
}

/** The padlock, and the ring that fills while a grown-up holds it down. */
export function LockIcon() {
  return (
    <>
      <PaperFace scene={PAPER_ICONS.lock} className="cv-grown-lock" />
      <svg viewBox="0 0 44 44" aria-hidden="true" className="cv-grown-hold">
        <circle className="cv-grown-ring" cx="22" cy="22" r="19" pathLength="100" fill="none" stroke="#3e9a7f" strokeWidth="5" transform="rotate(-90 22 22)" />
      </svg>
    </>
  )
}

/** The Pulpito wondering, with a question mark of his own. For a key that does not exist. */
export function ShrugCue() {
  return (
    <>
      <ArtImg art={ZOO_CARETAKER_ART} className="cv-key-shrug-octo" />
      <PaperFace scene={PAPER_ICONS.question} style={SIZED_BY_CLASS} />
    </>
  )
}

/** A cloud with a strip taped across it: "no signal", for a server that cannot be reached. */
export function NoSignalIcon() {
  return <PaperFace scene={PAPER_ICONS.noSignal} style={SIZED_BY_CLASS} />
}

/** One colour to choose, as a dab of paper. */
export function ColourDab({ id }: { id: ProfileColourId }) {
  const c = colourOf(id)
  return <PaperFace scene={colourDab(c.fill, c.edge)} />
}

/** The zoo's gate, behind every profile screen: the first place a child sees. */
export function ProfilePlace() {
  return <ScenePicture scene={WELCOME_PLACE} still className="cv-prof-place" />
}
