// Control faces (design unit 12, Orchestrator Correction C1: "Controls become
// icon-only and keep the shipped 64px tap floor"). Every control is a small
// paper object that a press pushes onto its shadow (`puppet/PaperButton.tsx`,
// `ButtonArt` below); the other marks here (the notebook pad, the paw on a card,
// the pointing hand) are flat shapes drawn in code, no text, no `url(#...)`, no
// font, no `@font-face` — consistent with `PistasRail.tsx`'s drawn word.
import type { CSSProperties } from 'react'
import { SHEET_PAPER } from '../canvas/TraceCanvas'
import { ArtImg } from '../puppet/ArtFigure'
import { CHROME_INK, HAND, PAPER_ICONS } from '../puppet/chrome'
import { PaperFace, SIZED_BY_CLASS } from '../puppet/PaperButton'
import { paperPropFor } from '../puppet/props'
import { PAPER_SHADOW_FILL } from '../puppet/rig'
import { UI_BUTTON_ART, type ArtImage } from './assets'

/** The glyphs are aria-hidden on purpose: they carry no accessible name of
 * their own, because the BUTTON that wraps one carries it via aria-label. The
 * screen stays wordless for the child; the control stays named for anyone
 * using a screen reader. Those are not the same requirement.
 */
/** The shipped ink (`TraceCanvas.tsx`'s `INK_COLOR`): the same hand that draws the
 * child's own trace and the `PistasRail` word. */
const ICON_INK = CHROME_INK

/** A control's whole face, in paper (`puppet/chrome.ts`): the wrapping `<button>`
 * drops its own chrome and keeps its `aria-label` and its tap size. Sized by its
 * button (100% of the box), aria-hidden for the reason this file's header gives. */
export function ButtonArt({ art }: { art: ArtImage }) {
  const paper = paperPropFor(art)
  if (paper) return <PaperFace scene={paper} artHref={art.href} className="cv-btn-art-img" />
  return <ArtImg art={art} className="cv-btn-art-img" style={BUTTON_ART_STYLE} />
}

const BUTTON_ART_STYLE: CSSProperties = {
  display: 'block',
  width: '100%',
  height: '100%',
  pointerEvents: 'none',
}

/** Back ("‹ Volver"): the wooden arrow on its post. */
export function BackIcon() {
  return <ButtonArt art={UI_BUTTON_ART.back} />
}

/** Retry ("Borrar"): only the classic screens name it. */
export function RetryIcon() {
  return <ButtonArt art={UI_BUTTON_ART.retry} />
}

/** Watch again ("Ver de nuevo"): his arm drawing the dotted line. */
export function ReplayIcon() {
  return <ButtonArt art={UI_BUTTON_ART.replay} />
}

/** Next ("Siguiente"): the big gold arrow, the one thing meant to draw the eye
 *  first (`docs/23` D36). At most one per screen. */
export function ContinueIcon() {
  return <ButtonArt art={UI_BUTTON_ART.next} />
}

/** Leaves an overlay: the same arrow sign as going back, in the same corner, so a
 *  child has one way out to learn. */
export function CloseIcon() {
  return <ButtonArt art={UI_BUTTON_ART.close} />
}

/** The notebook's own title mark (`screen/DetectiveNotebook.tsx` T23
 *  follow-up, orchestrator screenshot review: "a title drawn as the
 *  Pulpito's lupa + a notebook icon — no reading needed"): a spiral-bound
 *  pad, drawn the same ink-outline way every other icon here is. No fixed
 *  `width`/`height` (unlike the old fixed-size control glyphs) — this one is sized by
 *  its caller's own CSS, next to the lupa picture at the top of the page,
 *  never at this file's fixed 26px control-icon size. */
export function NotebookPadIcon() {
  return <PaperFace scene={PAPER_ICONS.pad} style={SIZED_BY_CLASS} />
}

/** Stands in for a missing animal whose OWN colour art is a placeholder
 *  (`detective/assets.ts`'s `PLACEHOLDER_ZOO_ANIMALS` — today only `mono`,
 *  `docs/20_PEDIDOS_DE_ARTE_TANDA_3.md` B10): the derived silhouette of a
 *  flat sign block is a featureless black square, which read as broken art
 *  rather than "an animal not yet found" (orchestrator screenshot review).
 *  A paw print, drawn the same ink-outline way every other icon here is —
 *  never a photo, never new art. `data-cv-picture="true"` is what lets this
 *  count as the notebook card's own picture for `captionAudit.ts`'s
 *  invariant: that module only recognises an `<img>`/`<image href>` by
 *  default, because every other picture in this app is raster; this is the
 *  first drawn-in-code picture standing ALONE as a card's own image (not a
 *  control glyph beside an already-captioned picture, `icons.tsx`'s own
 *  header case), so the audit needs one explicit, narrow opt-in rather than
 *  treating every aria-hidden decorative glyph in the app as captioned art
 *  by accident. */
/** The notebook's other page: what the child has written. */
export function PencilIcon() {
  return <PaperFace scene={PAPER_ICONS.pencil} picture />
}

/** The way back to the animals from that page. */
export function PaperPawIcon() {
  return <PaperFace scene={PAPER_ICONS.paw} picture />
}

export function PawPrintIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
      data-cv-picture="true"
      className={className}
    >
      <PawGlyph />
    </svg>
  )
}

/** The four shapes `PawPrintIcon` draws, factored out so
 *  {@link PlaceholderAnimalBadge} (below) can frame the SAME glyph inside its
 *  own circle rather than a second, hand-copied set of coordinates that could
 *  drift from this one. */
function PawGlyph() {
  return (
    <>
      <ellipse cx="50" cy="64" rx="24" ry="20" fill={ICON_INK} />
      <circle cx="24" cy="36" r="11" fill={ICON_INK} />
      <circle cx="50" cy="23" r="11" fill={ICON_INK} />
      <circle cx="76" cy="36" r="11" fill={ICON_INK} />
    </>
  )
}

/**
 * [T27 follow-up, orchestrator screenshot review 2026-09-27] The SAME
 * placeholder-animal stand-in as {@link PawPrintIcon}, framed for a spot that
 * carries no card of its own behind it — the level canvas (a collect item
 * standing on the corridor), the closing's big rescue animal, and the map's
 * own rescue-flight overlay. `Deduction.tsx`'s lineup and
 * `DetectiveNotebook.tsx`'s grid already sit their picture on a paper CARD
 * (`.animal-btn`/`.cv-notebook-card`), so the bare `PawPrintIcon` reads fine
 * there without a second circle drawn around it; everywhere else, a
 * left-over `<image>` box would draw is either a floating ink mark with
 * nothing to read it against, or (worse) `PLACEHOLDER_ZOO_ANIMALS`'s own
 * ACTUAL colour art — a featureless grey sign block, exactly the "meaningless
 * box" defect this whole family exists to avoid. This is that ONE drawn
 * picture, reused at every such spot (`detective/assets.ts`'s
 * `isPlaceholderArt` is the ONE decision of WHEN to reach for it).
 *
 * `x`/`y`/`width`/`height` are the SVG root's own positioning attributes —
 * present only for a caller nesting this inside another `<svg>` (a level's
 * own `TraceCanvas`, which owns one coordinate system and cannot place an
 * HTML-positioned child inside it); a caller in ordinary HTML flow
 * (`AdventureClosing.tsx`, `ZooMap.tsx`) instead sizes this exactly like an
 * `<img>` would be, through `className`/`style`, and leaves these four unset.
 */
export function PlaceholderAnimalBadge({
  className,
  style,
  x,
  y,
  width,
  height,
}: {
  className?: string
  style?: CSSProperties
  x?: number
  y?: number
  width?: number
  height?: number
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
      data-cv-picture="true"
      className={className}
      style={style}
      x={x}
      y={y}
      width={width}
      height={height}
    >
      {/* A paper disc, the same language as every other card in the game, so a badge
          with no HTML card around it does not read as a bare doodle. */}
      <circle cx="52" cy="53" r="46" fill={PAPER_SHADOW_FILL} />
      <circle cx="50" cy="50" r="46" fill={SHEET_PAPER} />
      <PawGlyph />
    </svg>
  )
}

/** [T46] The fingertip of {@link PointingHandIcon}, in its own viewBox
 *  units — where a caller lands it to make the hand point AT something. */
export const POINTING_HAND_TIP = { x: 16, y: 80 } as const
/** {@link PointingHandIcon}'s own viewBox size. */
export const POINTING_HAND_VIEWBOX = { w: 64, h: 84 } as const

/**
 * [T46] A hand pointing DOWN — a cuff, a fist with three curled fingers and
 * the index finger straight down — in the same marker style as every other
 * glyph here (paper fill, thick ink outline, plain rounded rects). The
 * deduction screen draws it in its "Tocá quién fue" pill (`picture`: there
 * it is the picture those words stand beside, `captionAudit.ts`'s
 * `data-cv-picture` opt-in) and, bigger, over the first open card as the
 * idle nudge.
 */
export function PointingHandIcon({ height, picture = false }: { height: number; picture?: boolean }) {
  const { w, h } = POINTING_HAND_VIEWBOX
  return <PaperFace scene={HAND} picture={picture} style={{ width: (height * w) / h, height }} />
}
