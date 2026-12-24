// The adventure backdrop registry (duck-undulations-and-sector-backdrop
// design.md §3.3, re-keyed by design.md §2.3 of this change). One entry per
// ADVENTURE that has a drawn backdrop under its corridor. Pure, no React,
// keyed through the ADVENTURE rather than the sector: a level opts in only
// once its own adventure has actually been recut for the backdrop.
//
// The medusa's four garland levels used to be the standing example of a
// level with NO backdrop, kept on their scattered ground precisely because
// they carried no `ADVENTURES` row of their own to key an entry off of
// (`docs/13` §4 marked the medusa "Hecha — Nada"). `promised-animals` P2
// (`odd/tasks/promised-animals.md`) gives them the `fish` row below, which
// closes that gap: the pond's third and last stretch now shares the exact
// lagoon backdrop the duck and the dolphin already draw on, the same way
// `dolphin`'s own entry reuses `duck`'s literals rather than re-sampling
// them.
//
// Re-keyed from `SectorId` to `AdventureId` (not `SectorId`) because
// `montañas` needs TWO backdrops — the ladera under the sheep, the
// cordillera under the llama — and `Partial<Record<SectorId, …>>` cannot
// hold two values for one key.
import type { ArtImage } from '../detective/assets'
import { SECTOR_BACKGROUND_ART } from '../detective/assets'
import { ART_OUTLINE } from '../detective/palette'
import { adventureFor, type AdventureId } from './adventures'

export interface AdventureBackdrop {
  art: ArtImage
  /** The still colour of the band the drawing leaves quiet, hand-copied
   *  from the manifest. Fills the rect UNDER the art and the letterbox
   *  bars. */
  quiet: string
  /** The LIGHTEST colour anywhere the corridor is painted over, sampled at
   *  build time across `corridorRows`. `docs/09:158`'s luma law is asserted
   *  against THIS, never against `quiet` — the quiet colour alone would
   *  flatter it. */
  brightest: string
  /** The source rows a corridor **or a reveal grid** can reach, authored
   *  from the widest channel through `viewBoxToImage`, and asserted to
   *  cover every adventure level the backdrop owns. */
  corridorRows: { top: number; bottom: number }
  /** The channel's paint. ABSENT = `SHEET_PAPER` — what keeps the lagoon
   *  backdrop byte-identical to before this change. Forced dark rather than
   *  chosen for the two mountain backdrops (design.md §2.1): there is no
   *  admissible LIGHT channel against either mountain background, so a
   *  per-backdrop `channel` field is the only remaining move. */
  channel?: string
  /** The reveal veil's paint (`reveal-grid` capability). ABSENT = this
   *  adventure has no reveal grid, which is every row that predates this
   *  change. Forced DARK rather than chosen (design.md §2.2): there is no
   *  admissible light paint over either entrance backdrop, at any tint. */
  tile?: string
  /** The child's own line over `tile`, when the default slate cannot clear
   *  it. ABSENT = `INK_COLOR`, which is every row but the night's. */
  ink?: string
  /** `ink`'s off-path dim, `inkDimColor`'s own convention. ABSENT =
   *  `OFF_PATH_INK`. */
  inkDim?: string
  /** This adventure's corridor SURFACE is DRAWN ART rather than a painted
   *  band (`docs/13` §8 row E). The extremes are over the cutouts' BODIES;
   *  the head's eye white is carried separately because it is the reason
   *  the traced span stops behind the head (design.md §2.2 R3), not a
   *  colour the ink has to clear. ABSENT = this adventure paints its
   *  corridor, which is every row that predates this change. */
  corridorArt?: { brightest: string; darkest: string; headWhite: string }
  /** A marker outline stroked under the painted channel
   *  (`TraceBackdrop.edge`, `canvas/TraceCanvas.tsx`; T50). ABSENT = no
   *  outline, every row that predates T50. Declared only where the channel
   *  paint cannot clear the backdrop's own sampled extremes by the 55-luma
   *  law (`docs/09:158`): with the outline, the channel's boundary is the
   *  channel-vs-edge contrast, which `backdrops.test.ts` asserts instead. */
  edge?: string
  /** A flat veil laid over the whole backdrop art, under every play layer
   *  (`TraceBackdrop.dim`, `canvas/TraceCanvas.tsx`; T50). ABSENT = the art
   *  shows at full strength, every row that predates T50. For a level whose
   *  child's line is drawn straight on the art (no channel, no reveal veil
   *  to carry it), when the art's own sampled `brightest` is too light for
   *  that line: the veil pulls every pixel toward `color` by `opacity`, and
   *  `effectiveBrightest` is what the 55-luma law is then asserted on. */
  dim?: { color: string; opacity: number }
}

/** `hex` seen through a `dim` veil: the straight per-channel mix the browser
 *  composites (`opacity` of `dim.color` over `hex`). Luma is linear in the
 *  channels, so the mixed colour's luma is the same mix of the two lumas. */
export function dimmedHex(hex: string, dim: { color: string; opacity: number }): string {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16)
  let out = '#'
  for (let i = 0; i < 3; i++) {
    const v = Math.round(ch(hex, i) * (1 - dim.opacity) + ch(dim.color, i) * dim.opacity)
    out += v.toString(16).padStart(2, '0')
  }
  return out
}

/** The lightest colour the child's line can actually land on: `brightest`,
 *  or `brightest` seen through the row's `dim` veil when it has one. */
export function effectiveBrightest(b: AdventureBackdrop): string {
  return b.dim ? dimmedHex(b.brightest, b.dim) : b.brightest
}

/** The quiet colour as the child sees it — `quiet` through `dim`, if any. */
export function effectiveQuiet(b: AdventureBackdrop): string {
  return b.dim ? dimmedHex(b.quiet, b.dim) : b.quiet
}

/** The mountains' dirt road: trodden earth, never the asphalt grey it used to be, which
 *  was the one cold flat strip in a paper meadow. design.md §2.1's luma window is `[95,
 *  133]` and this sits at its low end (luma 100): dark enough to clear both mountain
 *  backdrops and the chalk line drawn on it by the `docs/09:158` law. */
export const CHANNEL_STONE = '#7a6049'

/** Algae-grey on the inside of the aquarium pane (design.md §2.2). Luma 109
 *  — 14 above the ink-legibility floor (95) and, against the measured
 *  `brightest` 212 (design.md §2.3), 103 clear of `docs/09:158`'s 55-luma
 *  law. Wiping it away reveals the bright water underneath; it is dark by
 *  the law's construction, not taste — no light paint clears 212 by 55. */
export const GLASS_GRIME = '#64726b'

/** Wet, wind-piled sand over the entrance's dry path (design.md §2.2). Same
 *  luma 109 as `GLASS_GRIME`, for the same reason: the renewed background's
 *  measured `brightest` is 255, so no admissible light paint exists. */
export const SAND_DRIFT = '#7a6a58'

/** The dark itself. The authored night backdrop's brightest sampled blue
 *  clears this by 55 (a FLOOR, not a cap: amendment A3). */
export const NIGHT_VEIL = '#12161f'

/** The child's own line on the night level. `INK_COLOR`'s slate (luma 40)
 *  clears `NIGHT_VEIL` by only 18 — short of the law by 37 — so the night
 *  backdrop declares its own ink (design.md §2.4). Luma 239 clears the veil
 *  by 217 and the revealed backdrop (96) by 143. */
export const TORCH_CHALK = '#f2efe6'

/** `TORCH_CHALK` with the light down — the night-level analogue of
 *  `LevelPlay.tsx`'s `MUD_INK`/`MUD_INK_DIM` pairing: the same line, blended
 *  toward the backdrop it fades into (`NIGHT_VEIL`) by 40%, rather than
 *  toward an unrelated cold grey. Luma ≈152 — still legible against a
 *  partially-lit tile, which sits between the two terminal states the
 *  55-luma law is asserted on (design.md §2.4's named exception). */
export const TORCH_CHALK_DIM = '#989896'

/** The scooped hollow in the sand each snake lies in (design.md §2.3).
 *  Luma 52 clears the renewed sand's sampled `brightest` (255) by 203;
 *  default `SHEET_PAPER` (252) clears it by only 3, so this row still needs
 *  a dark channel. It also stays visibly above the art's near-black contour
 *  (26) rather than reading as another outline. */
export const SAND_HOLLOW = '#3b332b'

/** The turtles' own corridor channel (N9, `docs/18` §7 / `odd/tasks/
 *  prewriting-stage-completion.md` T28): "el corredor de las tortugas es
 *  marrón casi negro sobre la arena […] parece huella de neumático". Unlike
 *  `snake`'s own `SAND_HOLLOW` — mostly hidden under the drawn snake body art
 *  — the turtles' corridor is a PLAIN painted band with nothing drawn over
 *  it, so its raw colour is what the child actually sees for the whole
 *  route: `SAND_HOLLOW`'s own luma (52) read as a tyre mark rather than wet
 *  sand. A separate constant (never touching `SAND_HOLLOW` itself, which
 *  `snake` still uses unchanged) — a warmer, lighter brown, measured against
 *  the SAME 55-luma law (`docs/09:158`): luma 116, clearing the sand's own
 *  `brightest` (255) by 139, clearing the arena's own `TORCH_CHALK` ink (239)
 *  by 123, and clearing the art's near-black contour (26) by 90 — comfortably
 *  above the noise floor either colour choice already stayed above, but
 *  bright and warm enough to read as damp sand rather than a dark stripe. */
export const WET_SAND_HOLLOW = '#8a6f52'

/** The leaf veil over the monos enclosure (add-caretaker-prologue design.md
 *  D6). Luma 113 clears the renewed background's sampled `brightest` (249)
 *  by 136 and `INK_COLOR` (40) by 73 — both past the 55-luma law.
 *  `SHEET_PAPER` (252) sits only 3 from that brightest sample, preserving
 *  the falsifiable reason this surface needs a dark veil. */
export const LEAF_LITTER = '#6e7a4a'

/** The mud veil over the sendero (design.md D6's worked arithmetic). Luma
 *  102, 99 clear of the base fill's 201 and 62 clear of `INK_COLOR`'s 40. */
export const PATH_MUD = '#75634c'

export const ADVENTURE_BACKDROP: Partial<Record<AdventureId, AdventureBackdrop>> = {
  duck: {
    art: SECTOR_BACKGROUND_ART.lagoon,
    quiet: '#80a2b9',
    brightest: '#ffffff',
    corridorRows: { top: 93, bottom: 931 },
    edge: ART_OUTLINE,
    // No `channel` — the lagoon keeps `SHEET_PAPER`, byte-identical to
    // before this change.
  },
  // The dolphin adventure — the duck row's own literals, reused rather than
  // re-sampled (design.md §3.1): at the two camera worlds (1560, 2120) the
  // visible source rows are a strict SUBSET of (135, 889), so `brightest`
  // over what actually renders cannot exceed the value measured over this
  // wider band. `backdrops.test.ts` asserts the containment at both widths,
  // so the claim is checked rather than assumed. No new `PASSTHROUGHS` row,
  // no `build_art.py` re-run, no new manifest literal.
  dolphin: {
    art: SECTOR_BACKGROUND_ART.lagoon,
    quiet: '#80a2b9',
    brightest: '#ffffff',
    corridorRows: { top: 93, bottom: 931 },
    edge: ART_OUTLINE,
    // No `channel` — the lagoon keeps `SHEET_PAPER`, exactly as the ducks do.
  },
  // The fish adventure (promised-animals P2) — the duck row's own literals,
  // reused rather than re-sampled, the same move `dolphin` above already
  // makes: the four garland levels' own channel never strays outside the
  // duck's own measured (135, 889) corridor rows (measured against the
  // real routes, not assumed — `f2-guirnalda` tops out at image row ≈266
  // and bottoms at ≈788, `f2-agua2` ≈435/≈773, `f2-agua3` ≈337/≈749,
  // `f2-agua4` ≈274/≈781, every one comfortably inside), so `brightest`
  // sampled over the wider band cannot be exceeded by what these four
  // actually render, the same containment argument `dolphin`'s own comment
  // makes for its camera worlds.
  fish: {
    art: SECTOR_BACKGROUND_ART.lagoon,
    quiet: '#80a2b9',
    brightest: '#ffffff',
    corridorRows: { top: 93, bottom: 931 },
    edge: ART_OUTLINE,
    // No `channel` — the lagoon keeps `SHEET_PAPER`, exactly as the ducks
    // and the dolphin do.
  },
  sheep: {
    art: SECTOR_BACKGROUND_ART.slope,
    quiet: '#abb84a',
    // Measured over the frozen corridor rows (220, 866) — `scripts/art/
    // build_art.py`'s rebuilt manifest, NOT the wider range design.md's
    // draft table guessed from: the ladera's brightest pixel over this
    // exact band is its own quiet modal colour.
    brightest: '#ffffff',
    corridorRows: { top: 187, bottom: 906 },
    channel: CHANNEL_STONE,
    edge: ART_OUTLINE,
  },
  llama: {
    art: SECTOR_BACKGROUND_ART.range,
    quiet: '#d9e0e2',
    // Measured over the corridor rows (127, 897) of the 2:1 art (T50).
    brightest: '#ffffff',
    corridorRows: { top: 127, bottom: 897 },
    channel: CHANNEL_STONE,
    edge: ART_OUTLINE,
  },
  // The entrance's four enclosures and the night sector's row (design.md
  // §2.5, re-keyed by add-caretaker-prologue design.md D6/§4). `peces`/
  // `tortugas` re-key the old `glass`/`sand` rows with their SAME `tile`
  // and luma literals, unchanged (`zoo-map` delta's own requirement);
  // `monos`/`sendero` are new rows, each satisfying the `trace-canvas`
  // delta's 55-luma law against both `INK_COLOR` and `SHEET_PAPER` (design
  // D6's worked arithmetic) — `quiet`/`brightest` read off the rebuilt
  // `manifest.json` (task 1.10), not hand-guessed.
  peces: {
    art: SECTOR_BACKGROUND_ART.aquarium,
    quiet: '#0f96d8',
    brightest: '#ffffff',
    corridorRows: { top: 0, bottom: 1023 },
    tile: GLASS_GRIME,
  },
  tortugas: {
    art: SECTOR_BACKGROUND_ART.sand,
    quiet: '#f9cf86',
    brightest: '#ffffff',
    corridorRows: { top: 51, bottom: 973 },
    tile: SAND_DRIFT,
  },
  monos: {
    art: SECTOR_BACKGROUND_ART.monkeys,
    quiet: '#f8be64',
    brightest: '#f7fdea',
    corridorRows: { top: 51, bottom: 973 },
    tile: LEAF_LITTER,
  },
  sendero: {
    art: SECTOR_BACKGROUND_ART.path,
    quiet: '#e19f4f',
    brightest: '#ffffff',
    corridorRows: { top: 0, bottom: 1023 },
    tile: PATH_MUD,
  },
  night: {
    art: SECTOR_BACKGROUND_ART.nightZoo,
    quiet: '#1e4175',
    brightest: '#fbf4b6',
    corridorRows: { top: 51, bottom: 973 },
    tile: NIGHT_VEIL,
    ink: TORCH_CHALK,
    inkDim: TORCH_CHALK_DIM,
  },
  // The arena — "en la arena" is the sand itself, so this reuses the
  // entrance's own sand background (no new art commissioned): same file,
  // same measured `quiet`/`brightest`/`corridorRows`, a DIFFERENT adventure
  // row because the corridor here is a drawn cutout, not a painted band
  // (`docs/13` §8 row E). `ink`/`inkDim` reuse the night row's own two
  // fields (design.md §2.1): a dark ink is undrawable over the snakes' own
  // black spots (R1, gap 14), so `TORCH_CHALK` is the only admissible line.
  snake: {
    art: SECTOR_BACKGROUND_ART.sand,
    quiet: '#f9cf86',
    brightest: '#ffffff',
    corridorRows: { top: 51, bottom: 973 },
    channel: SAND_HOLLOW,
    ink: TORCH_CHALK,
    inkDim: TORCH_CHALK_DIM,
    // The small snake's own measured extremes (task 1.3/1.4): `bodyBrightest`
    // #7b9b6e (luma 140.3, the brightest of the three bodies), `bodyDarkest`
    // #1a1a1a (the author's spots, all three snakes alike), `headWhite`
    // #f5f5f5 (the eye, luma 245 — R3's `TORCH_CHALK` gap of 6).
    corridorArt: { brightest: '#7b9b6e', darkest: '#1a1a1a', headWhite: '#f5f5f5' },
  },
  // The turtles adventure (`promised-animals` P3) — a SECOND, plain-channel
  // row on the exact same sand art `tortugas`/`snake` already draw on: same
  // file, same measured `quiet`/`brightest`, same `corridorRows`, DIFFERENT
  // adventure because this one is a painted band (`ovals()`, no drawn
  // corridor art) rather than the snake's own cutout pieces. `channel:
  // WET_SAND_HOLLOW` (N9, T28 — that constant's own header has the full
  // measurement and the "tyre mark" rationale) rather than `snake`'s own
  // `SAND_HOLLOW`: `SHEET_PAPER` already fails the sand's own `brightest`
  // (255) by the exact "goes red" proof `backdrops.test.ts` runs for
  // `tortugas`, so SOME dark-enough channel is still required — `ink`/
  // `inkDim` still reuse `TORCH_CHALK`/`TORCH_CHALK_DIM` for hue consistency
  // with the rest of the arena (the snake's own reason), though at
  // `WET_SAND_HOLLOW`'s own lighter luma the default slate ink would
  // ALSO clear the law now (measured directly in `backdrops.test.ts`) — the
  // override is kept for a consistent line colour across the sector, not
  // because it is the only admissible one any more.
  turtles: {
    art: SECTOR_BACKGROUND_ART.sand,
    quiet: '#f9cf86',
    brightest: '#ffffff',
    corridorRows: { top: 51, bottom: 973 },
    channel: WET_SAND_HOLLOW,
    ink: TORCH_CHALK,
    inkDim: TORCH_CHALK_DIM,
  },
  // The forest — paso F's own row (`free-trail-waypoints`, design.md §3.1).
  // The first backdrop that needs no channel (a bee level draws no corridor
  // at all — `docs/13` §4 decision 3) and no veil (no `reveal` field
  // either): `quiet`/`brightest` are hand-copied from the rebuilt
  // `manifest.json` and are EQUAL — the band is flat over the whole range
  // (`artManifest.test.ts` guards the parity).
  bee: {
    art: SECTOR_BACKGROUND_ART.forest,
    quiet: '#a3c03d',
    brightest: '#ffffff',
    corridorRows: { top: 155, bottom: 973 },
  },
  // The monkeys adventure (`promised-animals` P4) — the SAME forest art and
  // measured `quiet`/`brightest` `bee` already draws on, a different
  // adventure because this one DOES draw a routed corridor (`loops()`,
  // `ovals()`'s own sibling generator) where the bee's own waypoint level
  // draws none at all. No `channel` — default `SHEET_PAPER` already clears
  // the forest's own `brightest` (151 luma) by 101, comfortably past the
  // 55-luma law, so unlike the sand-backed `turtles` row above this one
  // needs no override — and no `ink` override for the identical reason: the
  // child's line is drawn ON the (light) channel, not directly on the
  // forest pixels, so only the channel's own luma (`SHEET_PAPER`, 252) has
  // to clear the default slate ink, which it does trivially. `corridorRows`
  // reuses `bee`'s own band rather than a freshly sampled one: every
  // authored `monkey1..4` route's own real vertical extent (measured
  // against the real geometry, not assumed) sits inside `bee`'s (191, 926)
  // with margin at every step — image rows 223-800 at their widest,
  // narrowing at each smaller level — so `bee`'s own already-verified
  // containment bounds this row too, the identical reuse argument
  // `dolphin`'s and `fish`'s own entries above make for `duck`'s.
  monkeys: {
    art: SECTOR_BACKGROUND_ART.forest,
    quiet: '#a3c03d',
    brightest: '#ffffff',
    corridorRows: { top: 155, bottom: 973 },
    edge: ART_OUTLINE,
  },
  // The hedgehog adventure keeps the established low-contrast night backdrop;
  // the renewed discovery scene is scoped to night1..4 so this existing ink
  // contract does not change. No `tile` — a spines level draws no reveal veil at all — and no
  // `channel` — it draws no corridor either, the bee row's own precedent.
  // `ink`/`inkDim` reuse the night row's own two fields: the 55-luma law is
  // one law over one backdrop, asserted once (design.md §2 D4, docs/09 §4).
  hedgehog: {
    art: SECTOR_BACKGROUND_ART.night,
    quiet: '#1a325a',
    brightest: '#fffbb5',
    corridorRows: { top: 0, bottom: 1023 },
    // T50: the redrawn night (`docs/23` D29) has a moon, stars, a lit
    // lantern and a glowing dome — `brightest` #fffbb5 (luma 244) — and the
    // chalk line is drawn straight on it, with no channel or veil of its
    // own. A 30% `NIGHT_VEIL` brings that brightest down to luma 177, which
    // `TORCH_CHALK` (239) clears by 62. The scene stays a night scene; the
    // moon just glows less.
    dim: { color: NIGHT_VEIL, opacity: 0.3 },
    ink: TORCH_CHALK,
    inkDim: TORCH_CHALK_DIM,
  },
}

/** The bee row alone, kept split from the three groups above by
 *  `backdrops.test.ts`'s law loop: the inherited `tile ?? channel ??
 *  SHEET_PAPER` assertion is VACUOUS for it — a waypoint level passes no
 *  `corridor` prop at all and paints no veil, so there is no channel/tile
 *  claim to make. The group's own real law (W1-W3, design.md §3.4) is
 *  two-sided over `bee.brightest`: the dormant flower must be findable
 *  AND the child's own trail (after A1's repair) must be legible. */
// A chapter of letters starts in its family's place, on the bridge level; the
// letters themselves are on the notebook page (`LevelPlay`).
ADVENTURE_BACKDROP['letters-mn'] = ADVENTURE_BACKDROP.duck
ADVENTURE_BACKDROP['letters-u'] = ADVENTURE_BACKDROP.fish
ADVENTURE_BACKDROP['letters-oa'] = ADVENTURE_BACKDROP.turtles
ADVENTURE_BACKDROP['letters-le'] = ADVENTURE_BACKDROP.monkeys
// Part 2's signs are written on the board (`LevelPlay`), whose backdrop is its own.
ADVENTURE_BACKDROP['letters-tip'] = ADVENTURE_BACKDROP.duck
ADVENTURE_BACKDROP['signs-llama'] = ADVENTURE_BACKDROP.llama
ADVENTURE_BACKDROP['signs-mono'] = ADVENTURE_BACKDROP.monkeys
ADVENTURE_BACKDROP['signs-pato'] = ADVENTURE_BACKDROP.duck
ADVENTURE_BACKDROP['letters-dgr'] = ADVENTURE_BACKDROP.turtles
ADVENTURE_BACKDROP['signs-tortuga'] = ADVENTURE_BACKDROP.monkeys
ADVENTURE_BACKDROP['letters-csf'] = ADVENTURE_BACKDROP.dolphin
ADVENTURE_BACKDROP['signs-delfin'] = ADVENTURE_BACKDROP.dolphin
ADVENTURE_BACKDROP['letters-vbj'] = ADVENTURE_BACKDROP.bee
ADVENTURE_BACKDROP['signs-oveja'] = ADVENTURE_BACKDROP.sheep
ADVENTURE_BACKDROP['signs-abeja'] = ADVENTURE_BACKDROP.bee
ADVENTURE_BACKDROP['signs-vibora'] = ADVENTURE_BACKDROP.snake
ADVENTURE_BACKDROP['letters-hyz'] = ADVENTURE_BACKDROP.night
ADVENTURE_BACKDROP['signs-erizo'] = ADVENTURE_BACKDROP.hedgehog
ADVENTURE_BACKDROP['signs-pez'] = ADVENTURE_BACKDROP.fish
ADVENTURE_BACKDROP['letters-enie'] = ADVENTURE_BACKDROP.night
ADVENTURE_BACKDROP['letters-qkxw'] = ADVENTURE_BACKDROP.monkeys
ADVENTURE_BACKDROP['signs-zoo'] = ADVENTURE_BACKDROP.monkeys

export const WAYPOINT_BACKDROPS = { bee: ADVENTURE_BACKDROP.bee! }

/** The hedgehog row alone, split out for the same reason `WAYPOINT_BACKDROPS`
 *  is: `backdrops.test.ts`'s completeness guard loop would otherwise fall
 *  back to the vacuous `tile ?? channel ?? SHEET_PAPER` check — no paper is
 *  painted on a backdrop level with neither. This group asserts the
 *  SUBSTANTIVE ink law instead (design.md §11.1 item 6): `TORCH_CHALK`
 *  against `quiet`/`brightest`, both anchor mark states, and the
 *  body-crossing undrawability. */
export const SPINE_BACKDROPS = { hedgehog: ADVENTURE_BACKDROP.hedgehog! }

/** The backdrop a LEVEL is drawn on: its adventure's backdrop, or
 *  `undefined`.
 *
 *  Keyed through `adventureFor(levelId).id`, not through the sector —
 *  `estanque.adventureIds` (`zoo/sectors.ts`) holds EIGHT ids, the duck's
 *  four AND the medusa's four, and `montanas.adventureIds` holds the
 *  sheep's four AND the llama's four, each pair needing its OWN backdrop.
 *  Routing through `ADVENTURES` means a level opts in only when its own
 *  adventure has been recut for the backdrop (design.md §2.3). */
export function backdropFor(levelId: string): AdventureBackdrop | undefined {
  const adventure = adventureFor(levelId)
  return adventure ? ADVENTURE_BACKDROP[adventure.id] : undefined
}
