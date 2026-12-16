// The hedgehog of the closing: the SAME one the child drew in `hedgehog4`, every spine on.
// The rescue closing used `ZOO_ANIMAL_ART.erizo`, a puppet with eight short ticks, while
// Pulpito says "¡El erizo tiene todas sus espinas!". This derives the picture from the
// level's own spine config (`levels/spines.ts`), so what the child sees at the end is the
// hedgehog they finished, not another drawing. Pure: the component only paints it.
import type { ArtBox } from '../canvas/placeArt'
import { getLevel } from '../levels/catalog'
import { spineAnchors, spineBody, spineSpikeLength, spineSpikePaths, type SpineConfig } from '../levels/spines'
import { HEDGEHOG_ART } from '../detective/assets'

/**
 * T19 follow-up (orchestrator screenshot review of `hedgehog1-04-all-but-
 * last.png`/`hedgehog4-04-all-but-last.png`): the accepted spike's own fill
 * used to be `INK_COLOR` (`#1e293b`, near-black slate) — indistinguishable
 * from `SPINE_BACKDROPS.hedgehog`'s own night band (`quiet` `#2a3346`/
 * `brightest` `#526083`, both dark navy too). A warm brown reads as
 * "hedgehog spine", not generic ink, and this exact value clears the
 * repo's own 55-luma law (`docs/09`, `MIN_BACKDROP_CONTRAST` in
 * `zoo/backdrops.test.ts`) against ALL THREE surfaces a spike can sit in
 * front of — measured, not eyeballed (`LevelPlay.test.tsx`'s own contrast
 * test holds this): `quiet` (luma 50, gap 106), `brightest` (luma 96, gap
 * 60), and the body's own measured brightest pixel (luma 213, gap 57 — the
 * spike reads as darker fur, not a hole in it). The outline stays
 * `TORCH_CHALK` (design.md's existing "earned" chalk), which already clears
 * every backdrop surface by over 140 luma — together, a spike reads at a
 * glance against sky, band, and body alike.
 */
export const SPINE_SPIKE_FILL = '#c79165'
/** The outline a closing spine gets on paper: the fill, darker. */
export const SPINED_HEDGEHOG_EDGE = '#8a5a35'

/** The level whose drawn hedgehog the closing shows. */
export const SPINED_HEDGEHOG_LEVEL = 'hedgehog4'

export interface SpinedHedgehog {
  readonly art: typeof HEDGEHOG_ART.profile
  /** The body, in the same units as `spikes` and `view`. */
  readonly box: ArtBox
  /** One clean spike per anchor, every anchor filled. */
  readonly spikes: readonly string[]
  /** What to show: the body and every spike tip, with a little air. */
  readonly view: ArtBox
}

const AIR = 10

export function spinedHedgehog(cfg: SpineConfig = getLevel(SPINED_HEDGEHOG_LEVEL).spines!): SpinedHedgehog {
  const { box } = spineBody(cfg)
  const anchors = spineAnchors(cfg)
  const len = spineSpikeLength(cfg.rules)
  let minX = box.x
  let minY = box.y
  let maxX = box.x + box.width
  let maxY = box.y + box.height
  for (const a of anchors) {
    const tx = a.x + a.nx * len
    const ty = a.y + a.ny * len
    minX = Math.min(minX, tx)
    minY = Math.min(minY, ty)
    maxX = Math.max(maxX, tx)
    maxY = Math.max(maxY, ty)
  }
  return {
    art: HEDGEHOG_ART.profile,
    box,
    spikes: spineSpikePaths(cfg, { filled: new Set(anchors.map((_, i) => i)), aiming: null }),
    view: { x: minX - AIR, y: minY - AIR, width: maxX - minX + 2 * AIR, height: maxY - minY + 2 * AIR },
  }
}
