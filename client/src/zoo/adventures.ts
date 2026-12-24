// The adventure registry (`docs/13_AVENTURAS_POR_ANIMAL.md` §2, §5;
// duck-undulations-and-sector-backdrop design.md §3.3-§5). One row per
// animal: which levels belong to it, in play order, which sector it lives
// in, and the two lines the Pulpito says about it — before it starts and
// once its animal is standing in the zoo. Rows C-H each add ONE entry here
// and change no code (`docs/13` §4 decision 2, "la unidad es la aventura").
//
// Pure, no React — the same convention `zoo/sectors.ts` and `zoo/stars.ts`
// already follow, so every decision here is testable with no DOM.
import type { ArtImage, ZooAnimalId } from '../detective/assets'
import {
  ANDEAN_HAT_ART,
  CLUE_ART,
  CARRIER_LENS_ART,
  CART_ART,
  HEDGEHOG_ART,
  OCTOPUS_ART,
  SECTOR_ADVENTURE_ART,
  SECTOR_BACKGROUND_ART,
  SIGN_ART,
  ZOO_ANIMAL_ART,
  ZOO_OCTOPUS_PRINT_ART,
  ZOO_SPEECH_BUBBLE_ART,
} from '../detective/assets'
import { CHAPTER_LEVEL_IDS, SIGN_LEVEL_IDS } from '../levels/notebookLevels'
import {
  animalPlacements,
  isFiled,
  overlapArea,
  PLAZA_CENTRE,
  type Records,
  type Rect,
  type SectorId,
  type ZooSector,
} from './sectors'

/** One id per adventure — the key `zoo/backdrops.ts`'s registry now uses,
 *  and what lets `montañas` carry two adventures where every earlier sector
 *  carried at most one. `peces`/`tortugas`/`monos`/`sendero`/`night` are the
 *  entrance's four enclosures (add-caretaker-prologue design.md D7, §3,
 *  replacing the old two-row `glass`/`sand` split) and the night sector
 *  (design.md §5, §6.1) — none of the five recovers an animal, which is
 *  what `AdventureSubject` below exists to represent. */
export type AdventureId =
  | 'duck'
  | 'sheep'
  | 'llama'
  | 'peces'
  | 'tortugas'
  | 'monos'
  | 'sendero'
  | 'night'
  | 'snake'
  | 'bee'
  | 'dolphin'
  | 'hedgehog'
  // The prologue's promise, kept (P2, `odd/tasks/promised-animals.md`):
  // the four garland levels the medusa's own goal art used to sit on
  // (`f2-guirnalda`..`f2-agua4`, `estanque`) get a real rescue adventure
  // instead of running with no `ADVENTURES` row at all.
  | 'fish'
  // The turtles' and monkeys' own rows (P3/P4, `odd/tasks/promised-
  // animals.md`) — the arena's and the bosque's own SECOND adventure each,
  // named in the plural to match `peces`/`tortugas`/`monos` above, but
  // distinct ids on purpose (this file's own header: those three are the
  // entrance's cleaning enclosures, which recover no animal at all).
  | 'turtles'
  | 'monkeys'
  // The letter chapters (`docs/25` 4.6): each follows its own family on the map.
  | 'letters-mn'
  | 'letters-u'
  | 'letters-oa'
  | 'letters-le'
  // Part 2: the rain erased the enclosure signs, one stop per sign (`zoo/signs.ts`).
  | 'signs-llama'
  | 'signs-mono'
  // Part 2, tramo 1: the box of new letters by the pond, then the duck's sign.
  | 'letters-tip'
  | 'signs-pato'
  // Tramos 2 to 6.
  | 'letters-dgr'
  | 'signs-tortuga'
  | 'letters-csf'
  | 'signs-delfin'
  | 'letters-vbj'
  | 'signs-oveja'
  | 'signs-abeja'
  | 'signs-vibora'
  | 'letters-hyz'
  | 'signs-erizo'
  | 'signs-pez'
  | 'letters-enie'
  | 'letters-qkxw'
  | 'signs-zoo'

/** Which bottom corner the Pulpito stands in on a narrative stage screen
 *  (`docs/19_PROPUESTA_HISTORIA_Y_MECANICAS.md` §4.1 rule 2: "en una esquina
 *  de abajo"), and therefore which side his speech bubble opens toward
 *  (`screen/pulpitoStance.ts`'s `stanceBubbleSide`: the bubble always
 *  extends from the corner TOWARD the centre of the screen, never further
 *  into the corner it would run off). */
export type PulpitoCorner = 'left' | 'right'

/** One line's stance (`docs/19` §4.1 rule 3: "del lado contrario a lo que
 *  nombra"). A bare `{ corner }` today — the placement math itself lives in
 *  `screen/pulpitoStance.ts`, kept out of this pure data registry the same
 *  way `zoo/backdrops.ts`'s own header explains for `AdventureBackdrop`.
 *  Declared here (not in `screen/`) so this file, which `screen/*.tsx`
 *  already imports FROM, never has to import back from `screen/` — the
 *  opposite dependency direction would create a cycle. */
export interface PulpitoStance {
  readonly corner: PulpitoCorner
}

/** One beat of an adventure's closing SCREEN (add-caretaker-prologue
 *  design.md D3). `figure` overrides the standing octopus for THIS beat
 *  only — absent means `ZOO_OCTOPUS_BACKPACK_ART`, which is every beat but
 *  the magnifier swap. No `signLabel` field: `AdventureClosing` renders
 *  exactly one `CaptionedArt` per beat, and its caption is always `line`
 *  (the docs/16 §9 sentence) — the sign's uppercase word lives IN the
 *  artwork `art` points at (`SIGN_ART.fish`/`.turtles`/`.monkeys`), drawn
 *  there by `scripts/art/make_placeholders.py`, never as a second label.
 *  `stance` is this beat's own corner (prewriting-stage-completion T18,
 *  `docs/19` §4) — absent means `screen/pulpitoStance.ts`'s
 *  `DEFAULT_PULPITO_STANCE`, so every beat authored before this task stays
 *  byte-unchanged in behaviour. */
export interface ClosingBeat {
  line: string
  art: ArtImage
  figure?: ArtImage
  stance?: PulpitoStance
}

/**
 * A declarative deduction gate inserted between two of an adventure's own
 * levels (`odd/tasks/prewriting-stage-completion.md` T21, `docs/19` §2.3:
 * "en una aventura A de cuatro niveles: niveles 1–2 pistas, deducción,
 * niveles 3–4 juntar"). `after` names the LAST pistas level — the case's own
 * last `trailIds` entry (`detective/cases.ts`) — so `GameScreen`'s routing
 * (`resolveNextAction`) can recognise the exact moment to detour into
 * `Deduction.tsx` instead of continuing straight to the next level.
 * `caseId` points at the case registry rather than duplicating its
 * `options`/`culprit`/`ruledOutBy` here: those already live in ONE place
 * (`detective/cases.ts`'s `DETECTIVE_CASES`, read by both `Deduction.tsx`
 * and this file) and restating them per-adventure would let the two drift.
 * Only the duck names one today; `docs/19` §2.3 reserves this same field for
 * night→hedgehog, fish and monkeys once their own cases are built.
 */
export interface AdventureDeduction {
  readonly after: string
  readonly caseId: string
}

/**
 * A tool handed to the child on THIS adventure's own entry screen, before it
 * starts (`odd/tasks/prewriting-stage-completion.md` T23, `docs/19` §5.1:
 * "antes de la aventura que la usa" — the hat before the llamas, the
 * linterna before the night). `zoo/backpack.ts`'s own `earnedWhen` for the
 * SAME tool already moves so the backpack/notebook show it received in
 * time; this is the visible, spoken HANDOFF on the entry screen itself.
 * Absent means no tool is handed on this screen — every row but the ones
 * this task moves.
 */
export interface AdventureTool {
  /** A short, single-word caption under the tool's own picture — the ONLY
   *  new visible text this adds to `AdventureIntro`, so `CaptionedArt`'s own
   *  required `label` stays satisfied without touching the screen's
   *  carefully-tuned speech-bubble geometry (`bubbleFit.ts`) at all. */
  label: string
  art: ArtImage
  /** Appended to `adventure.intro` in the SAME spoken utterance
   *  (`AdventureIntro.tsx`'s `introSpokenLine`) — never a second
   *  `useNarration` call on the same mount. */
  line: string
}

/** What a closing finale does with the child's own line
 *  (`screen/strokeFinale.ts` composes each one). One kind per family: adding an
 *  adventure's finale is this one field. */
export type FinaleKind = 'water' | 'leap' | 'hills' | 'shell' | 'lianas' | 'slither' | 'route' | 'bubbles' | 'spines'

export interface AdventureFinale {
  readonly kind: FinaleKind
  /** Paper colours of the scene's big shapes, nearest first. */
  readonly tint?: readonly string[]
  /** The picture the line completes, when it is not the adventure's own animal. */
  readonly art?: ArtImage
  /** The way its art looks: it must walk the line head first. Absent is right. */
  readonly faces?: 'left' | 'right'
}

interface AdventureBase {
  id: AdventureId
  /** Absent: this adventure's closing plays no finale (nothing to replay on the
   *  enclosures and the night, which leave no line). */
  finale?: AdventureFinale
  /** In play order. `levelIds[0]` is where the narrative entry shows
   *  (`introLevel`). */
  levelIds: readonly string[]
  /** Present only for a recipe-A adventure (`docs/19` §2.3) — absent means
   *  every level of `levelIds` continues straight to the next, byte-for-byte
   *  the pre-T21 behaviour every other row keeps. */
  deduction?: AdventureDeduction
  sector: SectorId
  /** The Pulpito's line on the entry screen, before the adventure starts. */
  intro: string
  /** The entry screen's own stance (T18, `docs/19` §4) — absent means
   *  `DEFAULT_PULPITO_STANCE`. See `ClosingBeat.stance`'s own comment. */
  introStance?: PulpitoStance
  /** A tool handed to the child on this SAME entry screen, before the
   *  adventure starts (T23, `docs/19` §5.1) — see `AdventureTool`'s own
   *  header. Absent on every row but the one whose tool this task moves
   *  earlier. */
  introTool?: AdventureTool
  /** [T49, `docs/20` B17] The picture inside the entry screen's bubble when
   *  it is not the adventure's own animal or icon (`introBubbleArt`). The
   *  snakes' entry shows the skin they shed. Every row with a `deduction`
   *  shows its case's first clue instead (review batch 2, `docs/25` P2-2):
   *  the animal stays a mystery until the deduction (`caseMystery.test.ts`). */
  introArt?: ArtImage
  /** His line on the map once this adventure's animal is standing in the
   *  zoo (`zoo-map` spec, "Octopus Phrase Reads as a Closing"). */
  closing: string
  /** The once-per-adventure closing SCREEN (`docs/13` §5 item 6; design.md
   *  §6.2), now an ORDERED, non-empty beat list (add-caretaker-prologue
   *  design.md D3) rendered in sequence by `AdventureClosing`. Distinct
   *  from `closing` above, which is the map bubble's own FALLBACK label
   *  (`mapBubble`, below) and stays exactly what it is: a caption cannot
   *  carry a transformation. Every shipped row carries one as of
   *  adventure-flow-and-map-guidance T8 (docs/18 §4.7 item 1: "recovering an
   *  animal has to be seen") — an animal row's own beat repeats `closing`
   *  verbatim with the animal's art, and `night`'s repeats its own `closing`
   *  with the linterna's flashlight art; the field stays optional only
   *  because a future adventure-less fixture (this file's own tests build
   *  a few) is still free to omit it. A non-empty TUPLE, not
   *  `ClosingBeat[]`: an empty array is truthy, and `closingLevel`'s
   *  `if (!adventure.closingBeat)` guard needs the empty case
   *  unrepresentable to stay byte-unchanged. */
  closingBeat?: readonly [ClosingBeat, ...ClosingBeat[]]
  /** The picture of the place its closing line says the animal went back to, when it is
   *  not where the adventure happened: the fish are found in the lagoon and go home to
   *  their tank. Absent is the adventure's own place. */
  home?: ArtImage
  /** What a clean enclosure says when it is played again after its animals came back. The
   *  story moved on, so "no hay ni un pez" would no longer be true. `animal` absent means
   *  once anyone at all is back (`closingBeats`). */
  afterRescue?: { readonly animal?: ZooAnimalId; readonly beats: readonly [ClosingBeat, ...ClosingBeat[]] }
  /** A chapter of letters: it ends on the map, where the story picks up. Without
   *  this it would chain, as an animal-less row does, into its sector's next
   *  adventure (the duck's letters into the fish, past the sheep). */
  chapter?: boolean
}

/** An adventure recovers an animal, or it carries a picture of its own.
 *  Exactly one, enforced by the union rather than by a test: the entrance
 *  and the night sector recover NO animal (the erizo is paso H's), and
 *  `mapBubble` keys a sector's closing line on an animal standing in the
 *  zoo, so an animal-less adventure has to say what picture travels with
 *  its two lines. `npm run build` is what catches a row with neither, the
 *  same mechanism `FogPatch.rot: 0` uses (design.md §6.1). */
type AdventureSubject =
  | { animal: ZooAnimalId; icon?: undefined }
  | { animal?: undefined; icon: ArtImage }

export type Adventure = AdventureBase & AdventureSubject

/** Total by construction — the union above is what makes the `else` branch
 *  reachable only when `icon` is present (design.md §6.1). */
export function adventureIcon(a: Adventure): ArtImage {
  return a.animal ? ZOO_ANIMAL_ART[a.animal] : a.icon
}

/** The picture in an adventure's entry bubble (`screen/AdventureIntro.tsx`):
 *  its own `introArt`, else its icon. */
export function introBubbleArt(a: Adventure): ArtImage {
  return a.introArt ?? adventureIcon(a)
}

/** The notebook line every chapter closes on: the closings have promised it all
 *  along (`docs/25` 4.5), now said as what the child did. */
const CHAPTER_CLOSING = '¡Mirá qué lindas te salieron! Las hiciste vos.'

export const ADVENTURES: readonly Adventure[] = [
  {
    id: 'duck',
    finale: { kind: 'water' },
    // [T40] Play order, not id order: one clue per level, so the two new
    // pistas levels (`duck-trail5`, `duck-trail6`) sit between the old ones.
    levelIds: ['duck-trail1', 'duck-trail5', 'duck-trail2', 'duck-trail6', 'duck-trail3', 'duck-trail4'],
    // [T21, `docs/19` §2.3] Recipe A's first, binding case (the user's
    // decision 3, `odd/tasks/prewriting-stage-completion.md`): after
    // `duck-trail6` — the case's own last pistas level
    // (`detective/cases.ts`'s `duck.trailIds`) — the flow detours into the
    // `duck` case's deduction before continuing to `duck-trail3` (the duck
    // family, `LevelConfig.collect`).
    deduction: { after: 'duck-trail6', caseId: 'duck' },
    sector: 'estanque',
    animal: 'pato',
    introArt: CLUE_ART.puddle.art.earned,
    intro: 'Alguien se fue por la laguna. ¿Lo seguimos?',
    closing: '¡Encontramos al pato! Ya está en su laguna.',
    // The rescue closing (adventure-flow-and-map-guidance T8, docs/18 §4.7
    // item 1): ONE beat, `closing`'s own line verbatim (approved copy) with
    // the animal's own art — the moment "recovering an animal" finally gets
    // to be SEEN, rather than only ever surfacing in the map bubble (D27).
    // No `figure` override: the standing octopus (`ZOO_OCTOPUS_BACKPACK_ART`,
    // `AdventureClosing`'s own default) is the caretaker simply presenting
    // what was found, the same figure every map screenshot already shows
    // him as — nothing in the registry's three octopus assets reads as "the
    // Pulpito celebrating" better than that. The magnifier figure
    // (`OCTOPUS_ART`, sendero's own beat 2) is reserved for "starting to
    // search", the opposite moment.
    closingBeat: [{ line: '¡Encontramos al pato! Ya está en su laguna.', art: ZOO_ANIMAL_ART.pato }],
  },
  {
    id: 'sheep',
    finale: { kind: 'hills', tint: ['#9ccb78', '#7dae5c'], faces: 'left' },
    // [T45, `docs/21` N5] Recipe A since the author's decision 1 (`docs/21`
    // §6, 2026-10-02): the fence posts' wool first (`sheep-lana`), then
    // "¿Quién deja lana?", then the sheep gathered on the hills.
    levelIds: ['sheep-lana', 'sheep-hill1', 'sheep-hill2', 'sheep-hill3', 'sheep-hill4'],
    deduction: { after: 'sheep-lana', caseId: 'sheep' },
    sector: 'montanas',
    animal: 'oveja',
    introArt: CLUE_ART.wool.art.earned,
    intro: 'Alguien dejó lana enganchada en el alambrado de la ladera. ¿Vamos a ver?',
    closing: '¡Juntamos las ovejas! Ya están en su ladera.',
    // Rescue closing (T8) — the duck row's own reasoning, restated: one
    // beat, `closing` verbatim, the animal's own art, default figure.
    closingBeat: [{ line: '¡Juntamos las ovejas! Ya están en su ladera.', art: ZOO_ANIMAL_ART.oveja }],
  },
  {
    id: 'llama',
    finale: { kind: 'hills', tint: ['#d2a668', '#ae8247'] },
    levelIds: ['llama-peak1', 'llama-peak2', 'llama-peak3', 'llama-peak4'],
    sector: 'montanas',
    animal: 'llama',
    intro: 'Las llamas están en los picos. ¿Subimos a buscarlas?',
    // [T23, `odd/tasks/prewriting-stage-completion.md`, `docs/19` §5.1] The
    // hat is earned at the end of the SHEEP adventure (`zoo/backpack.ts`'s
    // own `earnedWhen: ['sheep-hill4']`) but used in THIS one — handed here,
    // on the entry screen, rather than silently sitting in the backpack
    // with no moment of its own. A separate badge from the speech bubble
    // (`AdventureIntro.tsx`'s own `.cv-intro-tool`), never inside it — the
    // bubble's placement math is tuned for exactly one picture and one
    // caption (`bubbleFit.ts`'s own header) and this task has no standing
    // to re-tune it for a second image.
    introTool: {
      label: 'Gorro',
      art: ANDEAN_HAT_ART,
      line: 'Antes de subir, ponete el gorro de pastor.',
    },
    closing: '¡Encontramos a la llama! Ya está en la cumbre.',
    // Rescue closing (T8) — the duck row's own reasoning, restated.
    closingBeat: [{ line: '¡Encontramos a la llama! Ya está en la cumbre.', art: ZOO_ANIMAL_ART.llama }],
  },
  // The entrance's four enclosures (add-caretaker-prologue design.md D7,
  // §3; docs/16 §9's script, verbatim). Four rows in place of the two
  // `glass`/`sand` rows this change replaces. Narrowed from two levels to
  // ONE per enclosure by adventure-flow-and-map-guidance T1 ("levels that
  // must be done twice" — the same erase gesture on the same picture,
  // played back to back): each row below keeps only the EASIER of its
  // original pair (`glass1`/`sand1`/`glass3`/`sand3`); the harder twin
  // (`glass2`/`sand2`/`glass4`/`sand4`) is never deleted from the catalog —
  // level ids are persisted keys — but belongs to no adventure and no
  // sector any more, reachable only through the dev `?nivel=` deep link.
  // None recovers an animal — `icon` carries the picture that travels with
  // their two lines, the same convention the old rows used. The FLAT play
  // order these four rows are met in is decided by `zoo/sectors.ts`'s
  // `entrada.adventureIds` (design.md D7), not by this array's order.
  // The three empty rooms close with ONE screen each and their lines escalate: nobody here,
  // still nobody, and then the sendero itself looks odd, which hands over to the footprints.
  // Three alike "clean room, no one" lines read as the same screen three times (video findings T6).
  {
    id: 'peces',
    levelIds: ['glass1'],
    sector: 'entrada',
    // The intro names the SURFACE, never the missing animal: showing
    // `SIGN_ART.fish` here would announce PECES before the child cleans the
    // glass, and the discovery of the absence is the whole point of the
    // prologue (`docs/16` §1). The sign is the CLOSING's art, earned by the
    // cleaning, not spent on the way in. Same reasoning on the other three.
    icon: SECTOR_ADVENTURE_ART.chest,
    intro: 'El vidrio de la pecera está todo empañado. ¿Lo limpiamos?',
    closing: 'El vidrio quedó limpito.',
    closingBeat: [
      {
        line: '¡Las algas, el cofre, las piedras… pero no hay ni un pez!',
        art: SIGN_ART.fish,
      },
    ],
    afterRescue: { animal: 'pez', beats: [{ line: '¡Qué limpito! Y los peces nadan contentos.', art: SIGN_ART.fish }] },
  },
  {
    id: 'tortugas',
    levelIds: ['sand1'],
    sector: 'entrada',
    icon: SECTOR_ADVENTURE_ART.stone,
    intro: 'La arena tapó todo el recinto. Barrámosla.',
    closing: 'La arena quedó reluciente.',
    closingBeat: [
      {
        line: 'Las piedras, el tronco… ¡y tampoco hay ni una tortuga!',
        art: SIGN_ART.turtles,
      },
    ],
    afterRescue: { animal: 'tortuga', beats: [{ line: '¡Qué limpito! Y las tortugas toman sol.', art: SIGN_ART.turtles }] },
  },
  {
    id: 'monos',
    levelIds: ['glass3'],
    sector: 'entrada',
    icon: SECTOR_ADVENTURE_ART.leaf,
    intro: 'Cayeron un montón de hojas. ¿Las sacamos?',
    closing: 'El aviario quedó limpito.',
    closingBeat: [
      {
        line: 'Las sogas, las frutas… ¡y nadie! Algo raro hay en el sendero.',
        art: SIGN_ART.monkeys,
      },
    ],
    afterRescue: { animal: 'mono', beats: [{ line: '¡Qué limpito! Y los monos ya se cuelgan de las sogas.', art: SIGN_ART.monkeys }] },
  },
  {
    id: 'sendero',
    levelIds: ['sand3'],
    sector: 'entrada',
    // The caretaker's own cart, not the footprints: the footprints are what
    // the child is about to FIND at the end of this enclosure, and putting
    // them on the way in gives away the one surprise the prologue exists to
    // deliver (`docs/16` §2, beat 4). The cart says "there is cleaning to
    // do", which is all the intro should say.
    icon: CART_ART,
    intro: 'El sendero quedó lleno de barro.',
    closing: 'El sendero quedó reluciente.',
    // Two beats (design.md D4): the footprints appear, then the caretaker
    // becomes the detective in place — a transformation of WHO is standing
    // there, not a second sentence. Beat 1's line is the game's
    // pre-existing (and, before this change, only) `closingBeat` line,
    // carried forward character-for-character from the old `sand` row.
    closingBeat: [
      {
        line: '¡Mirá! ¿Y esto? ¡Son huellas!',
        art: ZOO_OCTOPUS_PRINT_ART,
      },
      {
        line: '¡Se fueron todos los animales! Agarrá la lupa: los vamos a buscar.',
        art: CARRIER_LENS_ART,
        figure: OCTOPUS_ART,
      },
    ],
    afterRescue: { beats: [{ line: 'El sendero quedó reluciente.', art: CART_ART }] },
  },
  {
    id: 'night',
    // [T44, `docs/21` N2] `night-rastro`, the hedgehog's trail by torchlight,
    // is the case's last clue: the deduction follows it.
    levelIds: ['night1', 'night2', 'night3', 'night-rastro', 'night4'],
    // [T25, `docs/19` §2.3/§3.2] "La noche y el erizo son un solo caso
    // repartido en dos aventuras": after `night3` — the case's own last
    // pistas level (`detective/cases.ts`'s `night.trailIds`) — the flow
    // detours into the `night` case's deduction (erizo/pato/oveja, the two
    // distractors resolved from progress) before continuing to `night4`,
    // where the curled erizo is the reveal-grid's own find.
    deduction: { after: 'night-rastro', caseId: 'night' },
    sector: 'nocturna',
    icon: SECTOR_ADVENTURE_ART.flashlight,
    intro: 'De noche hay cosas escondidas. ¿Las buscamos con la luz?',
    closing: '¡Ahí está el erizo, hecho una bolita!',
    // Rescue-shaped closing, animal-less (adventure-flow-and-map-guidance
    // T8, docs/18 §4.7 item 1): ONE beat, `closing`'s own line verbatim,
    // with the curled erizo's own art (`night4`'s reveal-grid find) — T25
    // (`docs/19` §3.2) replaces the earlier generic "encontramos todo en la
    // oscuridad" line with one that names what was actually found, so this
    // closing and `hedgehog`'s own intro (below) read as ONE story instead
    // of two unrelated beats. [Superseding history: an earlier design
    // (design.md §6.2) tried assigning `night` a `closingBeat` and was
    // reverted because the then-current `main-screen` spec named `night` BY
    // NAME among the adventures that must exit ordinarily — see
    // `apply-progress.md`'s Phase 6 section. T8 (docs/18 §4.7) explicitly
    // asks for this row to carry a closing after all; that spec's scoping
    // is now superseded by this change, not contradicted by an oversight.]
    // Animal-less, so `resolveAfterAdventure` (`screen/GameScreen.tsx`)
    // still chains this closing's own fall-off straight into `hedgehog`'s
    // narrative entry (T2 amendment) — `advanceClosing('night4', 0, …)`
    // is asserted against that exact chain in `GameScreen.test.tsx`.
    closingBeat: [{ line: '¡Ahí está el erizo, hecho una bolita!', art: HEDGEHOG_ART.curled }],
  },
  {
    id: 'snake',
    finale: { kind: 'slither' },
    levelIds: ['snake1', 'snake2', 'snake3', 'snake4'],
    sector: 'arena',
    animal: 'vibora',
    // T20 (`odd/tasks/prewriting-stage-completion.md`, docs/19 §3.1): the
    // víboras' own story — cold-blooded, grey with the cold, warmed back to
    // colour by the child's own finger — replaces the old "ordenamos y las
    // llevamos a su lugar" framing, which described the drag/arrange step
    // this task removes.
    intro: 'Las víboras están grises del frío. Acaricialas y les vuelve el color.',
    // [T49, `docs/20` B17] The skin a snake left behind, so the entry
    // shows a trace of the snakes rather than a snake already in colour
    // (the story's snakes are grey until the child warms them).
    introArt: SECTOR_ADVENTURE_ART.shedSkin,
    closing: '¡Las víboras recuperaron su color!',
    // Rescue closing (T8) — the duck row's own reasoning, restated: one
    // beat, `closing` verbatim, the animal's own art, default figure. Before
    // T8, an animal's rescue was told ONLY by the map bubble
    // (`mapBubble`'s `a.animal !== undefined` selector, still true today for
    // the FALLBACK case) — which is exactly D27/D28's complaint (`docs/18`
    // §4.7): recovering an animal had no on-screen MOMENT, only a line that
    // sometimes appeared on a screen the child was not necessarily looking
    // at right then.
    closingBeat: [{ line: '¡Las víboras recuperaron su color!', art: ZOO_ANIMAL_ART.vibora }],
  },
  {
    id: 'turtles',
    finale: { kind: 'shell' },
    // [T45, `docs/21` N6] Recipe A: the tail furrow and its prints first
    // (`turtle-huellas`), then "¿De quién es esta huella?", then the rings.
    levelIds: ['turtle-huellas', 'turtle1', 'turtle2', 'turtle3', 'turtle4'],
    deduction: { after: 'turtle-huellas', caseId: 'turtles' },
    sector: 'arena',
    animal: 'tortuga',
    // T28 (`docs/19` §3, recipe B): the canonical story line for this row —
    // "se escondieron en su caparazón, demos la vuelta a cada una" — sets up
    // the loop mechanic directly (no deduction in recipe B, the place
    // already says who it is), matching `collect: { items: 'loops' }` on
    // every `turtle1..4` level.
    // [T45] The entry now opens on the prints, the case's first step; the
    // rings ("demos la vuelta a cada una") come after the deduction.
    introArt: CLUE_ART.turtlePrint.art.earned,
    intro: 'Alguien dejó huellas y un surco en la arena. ¿Las seguimos?',
    closing: '¡Asomaron la cabeza! Ya volvieron a su recinto.',
    // Rescue closing (T8) — the snake row's own reasoning, restated: one
    // beat, `closing` verbatim, the animal's own art, default figure.
    //
    // Placed HERE, right after `snake`, matching the arena's own real play
    // order (`zoo/sectors.ts`'s `arena.adventureIds`: snake, then turtles)
    // — the same readability-only convention `fish`'s own comment explains
    // for `estanque`, with the identical consequence: `mapBubble`'s
    // `.filter(...).at(-1)` cannot actually see this row's position, since
    // the turtle's own placement lives in `entrada` (`zoo/sectors.ts`'s
    // `entrada.animals`), not `arena` — the whole "each rescued animal goes
    // back to ITS OWN enclosure" rule, restated a second time.
    closingBeat: [{ line: '¡Asomaron la cabeza! Ya volvieron a su recinto.', art: ZOO_ANIMAL_ART.tortuga }],
  },
  {
    id: 'bee',
    finale: { kind: 'route' },
    levelIds: ['bee1', 'bee2', 'bee3', 'bee4'],
    sector: 'bosque',
    animal: 'abeja',
    intro: 'La abeja se perdió entre las flores. ¿La ayudamos a volver al panal?',
    closing: '¡La abeja volvió a su panal!',
    // Rescue closing (T8) — the snake row's own reasoning, restated.
    closingBeat: [{ line: '¡La abeja volvió a su panal!', art: ZOO_ANIMAL_ART.abeja }],
  },
  {
    id: 'monkeys',
    finale: { kind: 'lianas' },
    // [T44, `docs/21` N4] `monkey-lianas` is the case's last clue.
    levelIds: ['monkey1', 'monkey2', 'monkey-lianas', 'monkey3', 'monkey4'],
    // [T27, `docs/19` §2.3/§3 monos row] Recipe A's fourth and last complete
    // case (duck, night, fish, monkeys — `docs/19` §2.3's own binding
    // decision): after `monkey2` — the case's own last pistas level
    // (`detective/cases.ts`'s `monkeys.trailIds`) — the flow detours into
    // the `monkeys` case's deduction before continuing to `monkey3`, where
    // the recovered monkey family is gathered (`LevelConfig.collect`).
    deduction: { after: 'monkey-lianas', caseId: 'monkeys' },
    sector: 'bosque',
    animal: 'mono',
    introArt: CLUE_ART.handprint.art.earned,
    intro: 'Alguien se fue colgado de las lianas. ¿Seguimos sus vueltas?',
    closing: '¡Encontramos a los monos! Ya volvieron a sus sogas.',
    // Rescue closing (T8) — the bee row's own reasoning, restated. Placed
    // right after `bee`, matching the bosque's own real play order — see
    // the `turtles` row's own comment above for why `mapBubble`'s registry
    // position is unaffected either way (the monkey's own placement lives
    // in `entrada`, not `bosque`).
    closingBeat: [{ line: '¡Encontramos a los monos! Ya volvieron a sus sogas.', art: ZOO_ANIMAL_ART.mono }],
    home: SECTOR_BACKGROUND_ART.monkeys,
  },
  {
    id: 'fish',
    finale: { kind: 'bubbles' },
    // [T44, `docs/21` N3] `f2-buceo` is the case's last clue.
    levelIds: ['f2-guirnalda', 'f2-agua2', 'f2-buceo', 'f2-agua3', 'f2-agua4'],
    // [T26, `docs/19` §2.3] Recipe A's third case: after `f2-agua2` — the
    // fish case's own last pistas level (`detective/cases.ts`'s
    // `fish.trailIds`) — the flow detours into the `fish` case's deduction
    // before continuing to `f2-agua3` (the fish family, `LevelConfig.collect`).
    // Unlike `duck`/`night`, this case's lineup is not three animal
    // silhouettes: it is the prólogo's own three empty-enclosure SIGNS
    // (`docs/19` §2.3's third form of deducing, "los carteles de los
    // recintos vacíos del prólogo") — `detective/cases.ts`'s `fish.optionArt`
    // carries that override.
    deduction: { after: 'f2-buceo', caseId: 'fish' },
    sector: 'estanque',
    animal: 'pez',
    introArt: CLUE_ART.bubble.art.earned,
    intro: 'Alguien se escondió en la laguna y dejó burbujas. ¿Las seguimos?',
    closing: '¡Encontramos a los peces! Ya volvieron a su pecera.',
    // Rescue closing (T8) — the duck row's own reasoning, restated: one
    // beat, `closing` verbatim, the animal's own art, default figure.
    //
    // Placed HERE, between `duck` and `dolphin`, matching the sector's own
    // REAL play order (duck → fish's own four garland levels → dolphin,
    // `zoo/sectors.ts`'s `estanque.adventureIds`) for readability, even
    // though `mapBubble`'s own `.filter(...).at(-1)` (above) cannot
    // actually see this row move: its filter requires BOTH `a.sector ===
    // sector.id` AND the animal to already be STANDING in that same
    // sector (`animalPlacements(sector, records)`), and the fish's own
    // placement lives in `entrada` (`zoo/sectors.ts`'s `entrada.animals`
    // row), not `estanque` — the whole point of "each rescued animal goes
    // back to ITS OWN enclosure at the entrance" (`docs/18` §4.5). So
    // `fish` can never contend with `duck`/`dolphin` for `estanque`'s own
    // fallback bubble line, at ANY registry position, and it can equally
    // never win `entrada`'s (its `sector` field there is `'estanque'`, not
    // `'entrada'`) — a real, accepted gap: once rescued, the fish has no
    // sector whose non-spotlight fallback bubble will ever announce it.
    // That is not this row's OWN closing screen's problem — `AdventureClosing`
    // already shows this exact line once, the instant `f2-agua4` is filed
    // (T8, docs/18 §4.7 item 1) — only the SECOND, lower-priority surface
    // `mapBubble` offers once the journey itself is exhausted.
    closingBeat: [{ line: '¡Encontramos a los peces! Ya volvieron a su pecera.', art: ZOO_ANIMAL_ART.pez }],
    home: SECTOR_BACKGROUND_ART.aquarium,
  },
  {
    id: 'dolphin',
    finale: { kind: 'leap' },
    levelIds: ['dolphin1', 'dolphin2', 'dolphin3', 'dolphin4'],
    sector: 'estanque',
    animal: 'delfin',
    intro: 'Los delfines saltan en fila. ¿Pasamos entre ellos sin tocarlos?',
    closing: '¡Pasamos entre los delfines! Ya están tranquilos en el estanque.',
    // Rescue closing (T8) — the snake/bee rows' own reasoning, restated.
    // Appended at the END of the registry, matching every prior row (C-H
    // each added one entry here) — and `mapBubble`'s `.at(-1)` (its
    // FALLBACK branch only, `isSpotlightTarget` false — see that function's
    // own header) still needs `dolphin` only to come AFTER `duck` in array
    // order for filing `dolphin4` to surface its own line over the duck's,
    // which appending trivially satisfies.
    closingBeat: [{ line: '¡Pasamos entre los delfines! Ya están tranquilos en el estanque.', art: ZOO_ANIMAL_ART.delfin }],
  },
  {
    id: 'hedgehog',
    finale: { kind: 'spines', art: HEDGEHOG_ART.curled },
    levelIds: ['hedgehog1', 'hedgehog2', 'hedgehog3', 'hedgehog4'],
    sector: 'nocturna',
    animal: 'erizo',
    // T25 (`docs/19` §3.2, "recipe C" table row): continues the SAME beat
    // `night`'s own closing just ended on ("¡Ahí está el erizo, hecho una
    // bolita!") rather than re-introducing him as if for the first time —
    // the two adventures are one case split in two, and the line has to
    // read that way. Replaces the earlier "Al erizo le faltan las espinas.
    // ¿Se las dibujamos?", which opened as a fresh scene instead.
    intro: 'Del susto se hizo bolita. Si le acomodamos las espinas, se anima a salir.',
    // He is a ball in this line, so he is a ball in the bubble.
    introArt: HEDGEHOG_ART.curled,
    closing: '¡El erizo tiene todas sus espinas!',
    // Rescue closing (T8) — the snake/bee/dolphin rows' own reasoning,
    // restated. Appended at the END of the registry (amendment 9's rule for
    // `ADVENTURES` — only relative order matters here, unlike `catalog.ts`'s
    // real ascending-phase ordering constraint, design.md §2 D6).
    closingBeat: [{ line: '¡El erizo tiene todas sus espinas!', art: ZOO_ANIMAL_ART.erizo }],
  },
  {
    id: 'letters-mn',
    chapter: true,
    levelIds: CHAPTER_LEVEL_IDS.mn,
    sector: 'estanque',
    icon: ZOO_ANIMAL_ART.pato,
    intro: '¿Te acordás de los puentes del pato? ¡Ahora los hacemos chiquitos en la hoja!',
    closing: CHAPTER_CLOSING,
    closingBeat: [{ line: CHAPTER_CLOSING, art: ZOO_ANIMAL_ART.pato }],
  },
  {
    id: 'letters-u',
    chapter: true,
    levelIds: CHAPTER_LEVEL_IDS.u,
    sector: 'estanque',
    icon: ZOO_ANIMAL_ART.pez,
    intro: '¿Te acordás de la guirnalda de los peces? ¡Ahora la hacemos chiquita en la hoja!',
    closing: CHAPTER_CLOSING,
    closingBeat: [{ line: CHAPTER_CLOSING, art: ZOO_ANIMAL_ART.pez }],
  },
  {
    id: 'letters-oa',
    chapter: true,
    levelIds: CHAPTER_LEVEL_IDS.oa,
    sector: 'arena',
    icon: ZOO_ANIMAL_ART.tortuga,
    intro: '¿Te acordás de las vueltas de la tortuga? ¡Ahora las hacemos chiquitas en la hoja!',
    closing: CHAPTER_CLOSING,
    closingBeat: [{ line: CHAPTER_CLOSING, art: ZOO_ANIMAL_ART.tortuga }],
  },
  {
    id: 'letters-le',
    chapter: true,
    levelIds: CHAPTER_LEVEL_IDS.le,
    sector: 'bosque',
    icon: ZOO_ANIMAL_ART.mono,
    intro: '¿Te acordás de los rulos del mono? ¡Ahora los hacemos chiquitos en la hoja!',
    closing: CHAPTER_CLOSING,
    closingBeat: [{ line: CHAPTER_CLOSING, art: ZOO_ANIMAL_ART.mono }],
  },
  // Part 2: the rain erased the enclosure signs, and the child writes each name back.
  // One stop per sign, in the sector of the animal it belongs to.
  {
    id: 'signs-llama',
    chapter: true,
    levelIds: SIGN_LEVEL_IDS.llama,
    sector: 'montanas',
    icon: ZOO_ANIMAL_ART.llama,
    intro: '¡Volvieron todos! Pero la lluvia borró los carteles de las casas. ¡Escribamos el nombre de cada uno!',
    closing: '¡La llama ya tiene su cartel!',
    closingBeat: [{ line: '¡La llama ya tiene su cartel!', art: ZOO_ANIMAL_ART.llama }],
  },
  {
    id: 'signs-mono',
    chapter: true,
    levelIds: SIGN_LEVEL_IDS.mono,
    sector: 'entrada',
    icon: ZOO_ANIMAL_ART.mono,
    intro: '¡Ahora el cartel del mono! Escribí su nombre para que todos lo encuentren.',
    closing: '¡El mono ya tiene su cartel!',
    closingBeat: [{ line: '¡El mono ya tiene su cartel!', art: ZOO_ANIMAL_ART.mono }],
  },
  // Tramo 1: Pulpito finds a box of letters by the pond, and with them the duck's sign
  // can be written.
  {
    id: 'letters-tip',
    chapter: true,
    levelIds: CHAPTER_LEVEL_IDS.tip,
    sector: 'estanque',
    icon: ZOO_ANIMAL_ART.pato,
    intro: '¡Mirá! Una caja con letras nuevas. ¿Las aprendemos?',
    closing: CHAPTER_CLOSING,
    closingBeat: [{ line: CHAPTER_CLOSING, art: ZOO_ANIMAL_ART.pato }],
  },
  {
    id: 'signs-pato',
    chapter: true,
    levelIds: SIGN_LEVEL_IDS.pato,
    sector: 'estanque',
    icon: ZOO_ANIMAL_ART.pato,
    intro: '¡Ahora sí! Con las letras nuevas escribimos el cartel del pato.',
    closing: '¡El pato ya tiene su cartel!',
    closingBeat: [{ line: '¡El pato ya tiene su cartel!', art: ZOO_ANIMAL_ART.pato }],
  },
  // Tramos 2 to 6: the rest of the alphabet (`docs/30`).
  {
    id: 'letters-dgr',
    chapter: true,
    levelIds: CHAPTER_LEVEL_IDS.dgr,
    sector: 'arena',
    icon: ZOO_ANIMAL_ART.tortuga,
    intro: '¡Otra caja de letras, medio tapada por la arena! ¿La abrimos?',
    closing: CHAPTER_CLOSING,
    closingBeat: [{ line: CHAPTER_CLOSING, art: ZOO_ANIMAL_ART.tortuga }],
  },
  {
    id: 'signs-tortuga',
    chapter: true,
    levelIds: SIGN_LEVEL_IDS.tortuga,
    sector: 'entrada',
    icon: ZOO_ANIMAL_ART.tortuga,
    intro: 'La tortuga espera su cartel. ¡Ya sabés todas sus letras!',
    closing: '¡La tortuga ya tiene su cartel!',
    closingBeat: [{ line: '¡La tortuga ya tiene su cartel!', art: ZOO_ANIMAL_ART.tortuga }],
  },
  {
    id: 'letters-csf',
    chapter: true,
    levelIds: CHAPTER_LEVEL_IDS.csf,
    sector: 'estanque',
    icon: ZOO_ANIMAL_ART.delfin,
    intro: '¡El delfín trajo una caja flotando! ¿Qué letras habrá?',
    closing: CHAPTER_CLOSING,
    closingBeat: [{ line: CHAPTER_CLOSING, art: ZOO_ANIMAL_ART.delfin }],
  },
  {
    id: 'signs-delfin',
    chapter: true,
    levelIds: SIGN_LEVEL_IDS.delfin,
    sector: 'estanque',
    icon: ZOO_ANIMAL_ART.delfin,
    intro: '¿Le escribimos el cartel al delfín? Lleva una tilde: esa rayita de arriba.',
    closing: '¡El delfín ya tiene su cartel!',
    closingBeat: [{ line: '¡El delfín ya tiene su cartel!', art: ZOO_ANIMAL_ART.delfin }],
  },
  {
    id: 'letters-vbj',
    chapter: true,
    levelIds: CHAPTER_LEVEL_IDS.vbj,
    sector: 'bosque',
    icon: ZOO_ANIMAL_ART.abeja,
    intro: '¡Hay una caja de letras colgada de un árbol! ¿La bajamos?',
    closing: CHAPTER_CLOSING,
    closingBeat: [{ line: CHAPTER_CLOSING, art: ZOO_ANIMAL_ART.abeja }],
  },
  {
    id: 'signs-oveja',
    chapter: true,
    levelIds: SIGN_LEVEL_IDS.oveja,
    sector: 'montanas',
    icon: ZOO_ANIMAL_ART.oveja,
    intro: '¡Tres carteles para escribir! Empezamos por la oveja.',
    closing: '¡La oveja ya tiene su cartel!',
    closingBeat: [{ line: '¡La oveja ya tiene su cartel!', art: ZOO_ANIMAL_ART.oveja }],
  },
  {
    id: 'signs-abeja',
    chapter: true,
    levelIds: SIGN_LEVEL_IDS.abeja,
    sector: 'bosque',
    icon: ZOO_ANIMAL_ART.abeja,
    intro: 'Ahora le toca a la abeja. ¡Bzzz! ¿Lo escribimos?',
    closing: '¡La abeja ya tiene su cartel!',
    closingBeat: [{ line: '¡La abeja ya tiene su cartel!', art: ZOO_ANIMAL_ART.abeja }],
  },
  {
    id: 'signs-vibora',
    chapter: true,
    levelIds: SIGN_LEVEL_IDS.vibora,
    sector: 'arena',
    icon: ZOO_ANIMAL_ART.vibora,
    intro: 'Falta la víbora. Su cartel también lleva una tilde.',
    closing: '¡La víbora ya tiene su cartel!',
    closingBeat: [{ line: '¡La víbora ya tiene su cartel!', art: ZOO_ANIMAL_ART.vibora }],
  },
  {
    id: 'letters-hyz',
    chapter: true,
    levelIds: CHAPTER_LEVEL_IDS.hyz,
    sector: 'nocturna',
    icon: ZOO_ANIMAL_ART.erizo,
    intro: 'El erizo encontró una caja en la oscuridad. ¿Qué letras tendrá?',
    closing: CHAPTER_CLOSING,
    closingBeat: [{ line: CHAPTER_CLOSING, art: ZOO_ANIMAL_ART.erizo }],
  },
  {
    id: 'signs-erizo',
    chapter: true,
    levelIds: SIGN_LEVEL_IDS.erizo,
    sector: 'nocturna',
    icon: ZOO_ANIMAL_ART.erizo,
    intro: '¡El erizo quiere su cartel! ¿Se lo escribimos?',
    closing: '¡El erizo ya tiene su cartel!',
    closingBeat: [{ line: '¡El erizo ya tiene su cartel!', art: ZOO_ANIMAL_ART.erizo }],
  },
  {
    id: 'signs-pez',
    chapter: true,
    levelIds: SIGN_LEVEL_IDS.pez,
    sector: 'entrada',
    icon: ZOO_ANIMAL_ART.pez,
    intro: 'Los peces no tienen cartel. Es cortito: ¡pez!',
    closing: '¡Los peces ya tienen su cartel!',
    closingBeat: [{ line: '¡Los peces ya tienen su cartel!', art: ZOO_ANIMAL_ART.pez }],
  },
  {
    id: 'letters-enie',
    chapter: true,
    levelIds: CHAPTER_LEVEL_IDS.enie,
    sector: 'nocturna',
    icon: ZOO_ANIMAL_ART.erizo,
    intro: '¡En el fondo de la caja quedó una letra con sombrerito! Es la eñe.',
    closing: CHAPTER_CLOSING,
    closingBeat: [{ line: CHAPTER_CLOSING, art: ZOO_ANIMAL_ART.erizo }],
  },
  {
    id: 'letters-qkxw',
    chapter: true,
    levelIds: CHAPTER_LEVEL_IDS.qkxw,
    sector: 'entrada',
    icon: ZOO_ANIMAL_ART.mono,
    intro: '¡La última caja! Son las letras más raras de todas. ¿Las vemos?',
    closing: CHAPTER_CLOSING,
    closingBeat: [{ line: CHAPTER_CLOSING, art: ZOO_ANIMAL_ART.mono }],
  },
  {
    id: 'signs-zoo',
    chapter: true,
    levelIds: SIGN_LEVEL_IDS.zoo,
    sector: 'entrada',
    icon: ZOO_ANIMAL_ART.mono,
    intro: '¡Ya sabés todas las letras! Falta un solo cartel: el de la entrada.',
    closing: '¡Escribiste todos los carteles! ¡El zoológico abre otra vez!',
    closingBeat: [{ line: '¡Escribiste todos los carteles! ¡El zoológico abre otra vez!', art: ZOO_ANIMAL_ART.mono }],
  },
]

/** The adventure a level belongs to, or `undefined` for a level no
 *  adventure has claimed yet — today everything but the four duck ids. */
export function adventureFor(levelId: string): Adventure | undefined {
  return ADVENTURES.find((a) => a.levelIds.includes(levelId))
}

/** True only for `levelIds[0]` of SOME adventure — the narrative entry
 *  belongs to the ADVENTURE, not to each challenge (`docs/13` §5 item 1). A
 *  level that belongs to no adventure, or that belongs to one but is not
 *  its first level, resolves `undefined`. */
export function introLevel(levelId: string): Adventure | undefined {
  const adventure = adventureFor(levelId)
  return adventure && adventure.levelIds[0] === levelId ? adventure : undefined
}

/** The adventure whose LAST `levelIds` entry this is, if it carries a
 *  closing beat — the mirror of `introLevel` (design.md §6.3), and pure for
 *  the same reason. `undefined` for every level that is not an adventure's
 *  own last level — every SHIPPED row carries a `closingBeat` as of T8
 *  (see that field's own header), so the only way to resolve `undefined`
 *  today is via a level belonging to no adventure at all, or to one but not
 *  its own last level; the guard on `adventure.closingBeat` itself stays
 *  general, for a hand-built fixture with none (`GameScreen.test.tsx`,
 *  `AdventureClosing.test.tsx`). */
export function closingLevel(levelId: string): Adventure | undefined {
  const adventure = adventureFor(levelId)
  if (!adventure || !adventure.closingBeat) return undefined
  return adventure.levelIds[adventure.levelIds.length - 1] === levelId ? adventure : undefined
}

/**
 * The story's own ending condition (`promised-animals` task B, `docs/18` §4
 * "cumplir la promesa del prólogo" — the same directive the `fish`/`turtles`/
 * `monkeys` rows above exist to satisfy): true once every adventure's every
 * level is filed. Derived by walking `ADVENTURES` itself, never a second
 * hardcoded id list — the same registry-driven guarantee `adventureFor` and
 * `mapBubble` already rely on, so a future row (a `docs/13` letter G) needs
 * no matching edit here to keep the finale correct.
 *
 * Deliberately over EVERY row, not only the animal-recovering ones: "every
 * animal is back" is the child-facing framing (`screen/ZooMap.tsx`'s own
 * finale line), but the entrance's four cleanup enclosures
 * (`peces`/`tortugas`/`monos`/`sendero`) and `night` are still open loops
 * until they are filed too — the finale is "nothing is left to do in the
 * whole zoo", which the prologue's cleanup is as much a part of as any
 * rescue.
 *
 * `nextJourneyStep` (`zoo/journey.ts`) returning `null` is a WEAKER
 * condition than this one — it can also go `null` while a later `JOURNEY`
 * stop's sector has simply never opened, which is not the same claim as
 * "filed". Today's registry happens to make the two coincide (`JOURNEY`
 * covers every `ADVENTURES` row's own entry level, `journey.test.ts`'s own
 * guard test proves it), but `screen/ZooMap.tsx`'s finale checks THIS
 * function explicitly rather than leaning on that coincidence, so a future
 * change to either registry cannot silently make the ending fire early.
 */
export function everyAdventureFiled(records: Records): boolean {
  return ADVENTURES.every((a) => a.levelIds.every((id) => isFiled(records, id)))
}

/**
 * True once EVERY level of the `ADVENTURES` row that recovers `animal` is
 * filed — `everyAdventureFiled`'s own per-row test, generalised to one
 * animal. `false` for an animal no row recovers (`gallina`/`vaca`/`gato`,
 * the duck/hen cases' own barnyard decoys, and every `ZooAnimalId` no
 * `Adventure.animal` names yet) since there is no row to check.
 *
 * What `detective/cases.ts`'s night case uses to discard an option only once
 * the child has genuinely met it (`odd/tasks/prewriting-stage-completion.md`
 * T25, `docs/19` §2.3/§3.2: "¿El pato? No: el pato ya está en su laguna") —
 * `screen/GameScreen.tsx` is the one caller, passed as a bound predicate to
 * `resolveCase`/`resolveNightDiscards` so `detective/cases.ts` itself never
 * has to import `zoo/adventures.ts` (keeps the case registry a leaf module,
 * the same layering `cases.ts`'s own header already follows).
 */
export function isRescued(records: Records, animal: ZooAnimalId): boolean {
  const adventure = ADVENTURES.find((a) => a.animal === animal)
  return !!adventure && adventure.levelIds.every((id) => isFiled(records, id))
}

/** The beats a closing plays right now. Played again after the story moved on, a line about
 *  what is missing must not be said in front of what came back. */
export function closingBeats(adventure: Adventure, records: Records): readonly ClosingBeat[] {
  const after = adventure.afterRescue
  if (after) {
    const back = after.animal ? isRescued(records, after.animal) : ADVENTURES.some((a) => a.animal && isRescued(records, a.animal))
    if (back) return after.beats
  }
  return adventure.closingBeat ?? []
}

/** What the Pulpito says about the sector the huellas point at, and the
 *  picture that goes with it — the word never travels alone (`docs/12`
 *  §3). The constant onward-pointing line the map already shipped; also
 *  what an animal's own rescue used to CLOSE into (`docs/13` §5 item 6)
 *  before T8 gave every rescue its own closing screen — see `mapBubble`'s
 *  own header for why that branch is now the FALLBACK, not the default. */
const ONWARD = {
  art: ZOO_OCTOPUS_PRINT_ART,
  label: '¡Mirá! Las huellas van hacia allá. ¿Vamos?',
} as const

/**
 * `isSpotlightTarget` true and `sector` non-null means the map's own
 * spotlight (`nextJourneyStep`, `screen/ZooMap.tsx`) is pointing at
 * `sector` right now, and `false` is the FALLBACK the map falls back to
 * once the journey is done. Adventure-flow-and-map-guidance T8 (docs/18
 * §4.7 item 1, D27/D28) moves each rescue's own moment onto its adventure's
 * `closingBeat` — the closing screen the child sees the instant they finish
 * that adventure — so the ONGOING map bubble no longer needs to (or should)
 * repeat an old rescue: doing so was T4's own found defect (`docs/18`
 * "2026-09-23" progress note), where finishing the bee still announced the
 * duck, found long ago, because the spotlight had moved on to the estanque
 * for an unrelated reason (its medusa block) and the bubble's own
 * most-recently-recovered lookup does not know how long ago "recently" was.
 * While there is still a journey stop ahead, the bubble ALWAYS reads
 * onward — never a rescue, however recent. Only once the journey itself is
 * exhausted (`isSpotlightTarget` false, the no-more-stops fallback,
 * `screen/ZooMap.tsx`'s own `discovered` source) does this keep its
 * pre-T8 behaviour of surfacing the sector's own most-recently-recovered
 * animal — a real, still-reachable state (every sector fully filed) that
 * predates any closing screen and has no ongoing journey stop left to talk
 * about instead.
 */
export function mapBubble(
  sector: ZooSector,
  records: Records,
  isSpotlightTarget = false,
): { art: ArtImage; label: string } {
  if (isSpotlightTarget) return ONWARD
  // `.filter(...).at(-1)`, not `.find(...)`: a sector with more than one
  // adventure (`montañas`: sheep, then llama) must surface the MOST
  // RECENTLY recovered one, in registry order — `.find` always returns the
  // FIRST match, which would keep saying the sheep's closing line forever
  // once the sheep are home and never surface the llama's (`zoo-map` spec,
  // "Octopus Phrase Reads as a Closing Once the Sector's Animal Is
  // Recovered"). `a.animal !== undefined &&` excludes the entrance's and the
  // night sector's animal-less adventures from ever resolving this branch
  // (design.md §6.1, `zoo-map` spec "Animal-less Adventures Are Excluded
  // From the Animal-Keyed Closing Phrase") — filing `sand4`/`night4` never
  // changes `entrada`'s/`nocturna`'s bubble.
  const recovered = ADVENTURES.filter(
    (a): a is Adventure & { animal: ZooAnimalId } =>
      a.animal !== undefined &&
      a.sector === sector.id &&
      animalPlacements(sector, records).some((p) => p.art === ZOO_ANIMAL_ART[a.animal!]),
  ).at(-1)
  return recovered ? { art: ZOO_ANIMAL_ART[recovered.animal], label: recovered.closing } : ONWARD
}

/**
 * Where the map bubble sits (`screen/ZooMap.tsx`), one of four fixed
 * quadrants around the Pulpito's own `PLAZA_CENTRE` — the same corners a
 * tooltip picks from. `docs/18` D4: the bubble used to have exactly ONE
 * placement (above-left of the Pulpito), which is why it read as clipped at
 * 844×390 and why it could sit on top of the very sector it was pointing at.
 */
export type BubbleAnchor = 'above-left' | 'above-right' | 'below-left' | 'below-right'

export interface BubbleBox extends Rect {
  anchor: BubbleAnchor
}

/** ≈24% of the 1000-unit stage width — smaller than the single fixed
 *  placement's old 27% (`screen/ZooMap.tsx`'s pre-T4 `ZOO_CSS`), which
 *  leaves the four anchors below room to move without ever spilling off a
 *  1000×600 stage (`bubblePlacement`'s own `insideStage` check, proven for
 *  every sector hit in `adventures.test.ts`). Height follows the source
 *  file's own aspect ratio, the same convention `Footprint`/`placeArt`
 *  already use — never a second, independently-guessed number. */
const BUBBLE_WIDTH = 240
const BUBBLE_HEIGHT = (BUBBLE_WIDTH * ZOO_SPEECH_BUBBLE_ART.h) / ZOO_SPEECH_BUBBLE_ART.w

/** How far the box's own near corner sits from `PLAZA_CENTRE` — small
 *  enough that the mirrored/flipped tail (design.md's own ~10%/~91%-of-file
 *  position) still reads as touching the Pulpito, large enough that the box
 *  never overlaps his own standing art (150-unit tall, `ZooMap.tsx`). */
export const BUBBLE_GAP = 20

const BUBBLE_ANCHORS: readonly BubbleAnchor[] = ['above-left', 'above-right', 'below-left', 'below-right']

function bubbleBoxFor(anchor: BubbleAnchor): Rect {
  const left = PLAZA_CENTRE.x - BUBBLE_GAP - BUBBLE_WIDTH
  const right = PLAZA_CENTRE.x + BUBBLE_GAP
  const above = PLAZA_CENTRE.y - BUBBLE_GAP - BUBBLE_HEIGHT
  const below = PLAZA_CENTRE.y + BUBBLE_GAP
  const onLeft = anchor === 'above-left' || anchor === 'below-left'
  const onTop = anchor === 'above-left' || anchor === 'above-right'
  return { x: onLeft ? left : right, y: onTop ? above : below, w: BUBBLE_WIDTH, h: BUBBLE_HEIGHT }
}

function insideStage(box: Rect): boolean {
  return box.x >= 0 && box.y >= 0 && box.x + box.w <= 1000 && box.y + box.h <= 600
}

/**
 * The bubble's own box and chosen anchor, so it never sits on top of
 * `targetHit` (the spotlight's own destination, `screen/ZooMap.tsx`) and
 * stays fully on-screen at every measured viewport (`docs/18` D4, D7). The
 * four anchors (`BUBBLE_ANCHORS`, in that order) are tried in turn; the
 * first that both fits the stage and does not intersect `targetHit` OR any
 * of `avoid` wins. If every anchor intersects something (a target hit large
 * or central enough to reach every quadrant, or enough `avoid` boxes
 * scattered around the plaza), the one with the SMALLEST TOTAL overlap area
 * wins instead of leaving the choice undefined — a corner still has to be
 * picked, and the least-bad one reads better than an arbitrary fixed
 * default. Pure: no randomness, no DOM, so `adventures.test.ts` asserts it
 * directly against every sector's own hit rect.
 *
 * `avoid` (T32, `odd/tasks/prewriting-stage-completion.md`, N1 — `docs/18`
 * §7: "el globo del mapa esquiva el lugar destacado, pero puede tapar un
 * animal ya rescatado de otro sector, por ejemplo el pato, cuando el foco
 * está en el bosque") defaults to `[]`, so every pre-T32 call — including
 * `finaleBubblePlacement` below — stays byte-identical: `targetHit` alone is
 * still the only obstacle unless a caller hands in more. `screen/ZooMap.tsx`
 * is the one caller that does, passing every currently-standing animal's own
 * box alongside the spotlight target.
 */
export function bubblePlacement(targetHit: Rect, avoid: readonly Rect[] = []): BubbleBox {
  const obstacles = [targetHit, ...avoid]
  const totalOverlap = (box: Rect) => obstacles.reduce((sum, o) => sum + overlapArea(box, o), 0)
  const candidates = BUBBLE_ANCHORS.map((anchor) => ({ anchor, box: bubbleBoxFor(anchor) }))
  const clear = candidates.find((c) => insideStage(c.box) && totalOverlap(c.box) === 0)
  const chosen = clear ?? candidates.reduce((min, c) => (totalOverlap(c.box) < totalOverlap(min.box) ? c : min))
  return { ...chosen.box, anchor: chosen.anchor }
}

/**
 * The bubble's own placement for the finale (`everyAdventureFiled` above):
 * once every animal is back there is no spotlight `targetHit` left to keep
 * clear of (`screen/ZooMap.tsx`'s `spotlightSector` is `null` in exactly
 * this state), so `bubblePlacement` has nothing to avoid — which is also the
 * literal answer to "place it where it covers least": nothing on the stage
 * is left for it to compete with for space.
 *
 * Rather than hand-picking one of the four anchors, this feeds
 * `bubblePlacement` a ZERO-AREA rect centred on `PLAZA_CENTRE`: `overlapArea`
 * against a `w: 0, h: 0` target is exactly zero by construction for every
 * candidate (an empty rectangle intersects nothing), so its `clear` branch
 * picks the FIRST anchor in `BUBBLE_ANCHORS` order that still fits the
 * stage — `'above-left'`, the same single position this bubble shipped with
 * before the four-anchor system existed at all (`bubblePlacement`'s own
 * header). Reusing the real function, rather than hardcoding that anchor
 * name here, keeps this placement automatically correct if `BUBBLE_ANCHORS`
 * or the stage geometry ever change.
 */
export function finaleBubblePlacement(avoid: readonly Rect[] = []): BubbleBox {
  return bubblePlacement({ x: PLAZA_CENTRE.x, y: PLAZA_CENTRE.y, w: 0, h: 0 }, avoid)
}

/** Over the forest's trees, between the bee and the entrance pens, its tail up at his
 *  head: on the finished zoo every corner around the plaza holds someone, and at a
 *  phone's 844x390 the corners also ran over the entrance's pens. */
const FINISHED_ZOO_BOX: BubbleBox = { x: 204, y: 236, w: BUBBLE_WIDTH, h: BUBBLE_HEIGHT, anchor: 'below-left' }

/** Where the closing line goes once every animal is home: the clear spot while it is
 *  clear, and the corner that covers the least if it ever stops being. */
export function finishedZooBubble(avoid: readonly Rect[]): BubbleBox {
  return avoid.every((box) => overlapArea(FINISHED_ZOO_BOX, box) === 0) ? FINISHED_ZOO_BOX : finaleBubblePlacement(avoid)
}
