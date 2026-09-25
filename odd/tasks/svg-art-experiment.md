# SVG art experiment

## Objective

Redraw the most visible art as hand-authored SVG and compare it against the
current PNGs (generated with ChatGPT), with a small standalone demo that uses
only the new assets.

## Problem and why

The current art comes from an external image generator: it is hard to
iterate, several assets are placeholders (the monkey is a grey block with the
word MONO, `docs/18` A6), and the style drifts between batches. Vector art
written in code can be versioned, scaled without loss and corrected shape by
shape.

## Scope (authorized by the user on 2026-09-25)

- New assets live in `experiments/svg-art/assets/` as `.svg`. The app
  (`client/`) and `art-source/` are NOT touched.
- Assets: the Pulpito (caretaker and detective with the magnifier); the 10
  animals (duck, sheep, llama, snake, bee, dolphin, hedgehog, fish, turtle,
  monkey); the octopus footprint, the webbed footprint, a feather, a star; and
  three backgrounds (lagoon, forest, aquarium).
- `experiments/svg-art/compare.html`: every old PNG next to its new SVG.
- `experiments/svg-art/demo.html`: a small standalone demo (intro → one
  traceable duck trail → rescue closing) built only with the new assets.

## Constraints

- Follow `docs/09_GUIA_DE_ESTILO_VISUAL.md`: thick marker outline, flat fills,
  palette, the repeated-mark rule (§5) and the five-second checklist (§9).
- No `<pattern>`, `<mask>` or `url(#…)` references (`docs/09` §3; they
  rendered blank sheets on real devices).
- Plain HTML/JS with no build step, so the demo opens straight from the dev
  server or from a file.

## Tasks

- [x] T1 — Characters: Pulpito + 10 animals as SVG, with rendered previews reviewed visually.
- [x] T2 — Footprints, clues and three backgrounds as SVG.
- [x] T3 — `compare.html` with old vs new side by side, plus a captured screenshot.
- [x] T4 — `demo.html`: intro, one traceable trail, rescue closing, with screenshots at 1024×768.

## Checks

- Every SVG parses (it opens in Chromium without errors) and renders at 24 px and at 512 px.
- A visual review of each capture against the `docs/09` §9 checklist.
- `npm test` stays green (the app is not touched).
- TDD: not configured for this repository; ordinary checks only.

## Route

Delegated direct: one writer (2+ non-trivial files, visual iteration).

## Progress

Branch `exp/svg-art`, from `feat/promised-animals` (`a1b1eed`).

### T1 — characters (done)

Drawn: `octopus-caretaker.svg`, `octopus-detective.svg`, `duck.svg`,
`sheep.svg`, `llama.svg`, `snake.svg`, `bee.svg`, `dolphin.svg`,
`hedgehog.svg`, `fish.svg`, `turtle.svg`, `monkey.svg`.

Technique: bodies are single filled+stroked paths (`stroke="#1a1a1a"`, flat
`fill`); limbs/tentacles/necks are open paths stroked twice (a wider black
pass under a narrower colour pass) to fake a uniform-width outlined tube
without `url()`, masks or patterns. Reviewed at 512px, a 12-up repeat strip,
and 24-96px thumbnails (`renders/review-a.png`, `review-b.png`,
`review-e.png`, plus the dedicated `octopus-caretaker-check2.png` and
`sheep-check.png` iterations). The sheep's wool silhouette was reworked from
a quadratic 8-lobe outline (read as a faceted gem) to a Catmull-Rom-smoothed
9-lobe path (`renders/sheep-check.png`) after the first visual pass.

Honest verdicts, old PNG vs new SVG:
- octopus-caretaker / octopus-detective: similar-to-better — matches the
  approved character (orange, big eyes, cap+overalls / magnifier) and adds a
  cleaner, fully achromatic outline (the source PNGs have a saturated navy
  outline flagged as a defect in `docs/09` §4.2).
- duck: similar — close to the reference's readability and proportions.
- sheep: similar — reads well after the wool rework; less charming than the
  reference's tighter fluff clusters.
- llama: similar — identity (fluffy neck, muzzle patch, ears) reads, legs
  are plainer than the reference's fine leg-fluff.
- snake: better — alternating spots, a raised head with tongue, and no
  stray-hue outline (the source PNG's contour reads acceptably but the spots
  are flatter).
- bee: similar-to-better — rounder, chunkier silhouette than the source and
  reads well at 24px.
- dolphin: similar — the leaping pose reads at 512px; busier than the other
  assets at 24px, on par with how small the source PNG gets there too.
- hedgehog: similar — spikes read as a texture cue rather than individual
  quills, same tradeoff the source PNG makes.
- fish: similar — a plainer goldfish than the source but the silhouette and
  fin placement read the same.
- turtle: similar — four-panel shell, neck tube and legs all read; source
  PNG's outline is navy (the same §4.2 defect the octopus has).
- monkey: better — the source `mono.png` is a literal grey placeholder block
  with the word "MONO" (`docs/18` A6); this is a real character.

### T2 — clues and backgrounds (done)

Drawn: `footprint-octopus.svg` (fill-rule evenodd holes, no mask needed),
`footprint-webbed.svg`, `feather.svg`, `star.svg`, `lagoon-background.svg`,
`forest-background.svg`, `aquarium-background.svg` (1536×1024, opaque, flat
middle band with edge-only decoration per `docs/09` §9's background
variant). Reviewed in `renders/review-c.png` (clues, 512px + 14-up strip +
24px) and `renders/review-d.png` / `review-e.png` (backgrounds at 768×512).

Honest verdicts:
- footprint-octopus: better — clean 3-bubble mark, reads at 24px, and the
  source PNG has no colour-state pair to compare against structurally.
- footprint-webbed: similar — reads as a stylised paw/blackberry cluster
  rather than a literal 3-toe webbed print; the source PNG (a navy-outlined
  crown shape) is equally abstract, so this is a lateral move, not a
  regression.
- feather: similar — a plainer single-tone feather than the source's grey
  shading, but shape and "points up" rule both hold.
- star: better — hand-irregular points read as marker-drawn, no stray hue.
- lagoon-background: better — flat single-colour water band with edge-only
  reed/bush clumps and an organic (non-straight) transition, matching
  `docs/09` §9's background rule; the source PNG's middle band is flat too
  but the new one is deliberately built to keep it that way.
- forest-background: similar-to-better — canopy+trunks+sky-gap top edge and
  a flat grass field; the bottom tufts read as a simple zig-zag rather than
  grass blades.
- aquarium-background: worse on charm, better on the flat-band rule — seen
  side by side in `renders/compare.png` the source PNG is a much richer
  decorative tank scene (an ornate arch, columns, plants) than this flat
  glass-bezel-and-rocks version; what the new one has going for it is that
  the source's ripple/plant texture visibly crosses into the middle band,
  which `docs/09` §9's background rule says should stay one flat colour.

### T3 — compare.html (done)

`experiments/svg-art/compare.html`, a plain table, one row per asset, old
PNG (`../../client/public/art/...`) next to the new SVG. Captured full-page
at `renders/compare.png` (1100x4600) and read back row by row; confirmed
all 19 `client/public/art/` filenames referenced actually exist before
capturing. Seeing everything side by side changed one verdict above
(aquarium-background) from "better" to a more honest mixed call — the old
PNG's decorative richness only shows up next to the new flat one.

### T4 — demo.html (done)

`experiments/svg-art/demo.html`, plain HTML/CSS/JS, no build, no framework,
1024x768. Three screens (`display:none`/`.active` toggling):
1. Intro - lagoon background, `octopus-caretaker.svg`, a CSS speech bubble
   ("¡El pato se perdió! Seguí sus huellas."), a pulsing green ¡Jugar!
   button.
2. Level - the same S-curve corridor (`Path2D` + `ctx.isPointInStroke`,
   width 86) drawn twice as an SVG stroke pair (an `#1a1a1a` outline pass
   under a `#efe6d3` fill pass), `footprint-webbed.svg` marks alternating
   left/right along it (rotated to the local tangent), `octopus-detective`
   at the start, a dimmed/greyscale `duck` at the end. A `<canvas>` overlay
   draws ink on `pointermove`: `#1e293b` at full width while inside the
   corridor stroke, a dim translucent grey outside - no red, no error
   sound. 10 checkpoints are sampled along the spine with
   `getPointAtLength`; reaching the last one with >=70% of checkpoints
   covered undims the duck and auto-advances to the rescue screen after
   700ms. A ¡Otra vez! button clears the canvas and checkpoint state without
   leaving the screen.
3. Rescue - the duck bounces in (`@keyframes bounceIn`, restarts cleanly
   every time because the screen was `display:none`), two stars pop in
   staggered, "¡Encontraste al pato!", a Volver al inicio button that resets
   level state and returns to the intro.

Nunito is loaded from `../../client/public/fonts/nunito.woff2` via
`@font-face` with a rounded system-font fallback stack; both resolve
correctly once the repo root (not `experiments/svg-art/`) is the http
server's document root, since the CSS/HTML both reach up with `../../`.

Verified with Playwright (`experiments/svg-art/tools/verify-demo.js`, run
via `node experiments/svg-art/tools/verify-demo.js` against
`python3 -m http.server` from the repo root) driving `/usr/bin/chromium`
with `--disable-gpu`: intro -> `click("#btn-play", {force:true})` (the
button pulses continuously, so a plain click is flagged unstable) -> a real
mouse-drag trace along the corridor's own curve from start to end -> waits
for the rescue screen to appear on its own -> `#btn-home` -> replay ->
partial trace -> `#btn-restart`. All navigation-level HTTP responses were
2xx (favicon.ico's browser-automatic 404 is the only non-OK response and is
filtered out). Screenshots: `renders/demo-1-intro.png`,
`demo-2-level-empty.png`, `demo-3-level-tracing.png` (ink visibly drawn
inside the corridor mid-drag), `demo-4-rescue.png`, `demo-5-restart.png`
(confirms the ink and duck state both reset). Looked at all five.

Honest verdict: the traced ink and the checkpoint completion both work as
specified and read clearly in the captures; the footprint marks along the
corridor are legible as trail marks but (like `footprint-webbed.svg`
itself, noted under T2) don't read as distinctly "webbed" at this size - a
plausible next iteration would enlarge them or simplify to a bolder
two-toe silhouette.

## Final checks

- Every SVG opened cleanly in Chromium across all render/review passes (no
  broken-image icons, no console parse errors) at 24px, 96px, 512px and in
  the 1024x768 demo.
- `npm test` (client vitest): 87 test files, 2143 tests, all passed, after
  every commit on this branch.
- `client/` and `art-source/` have zero diff against the branch point
  (`git diff --stat a1b1eed..HEAD -- client/ art-source/` is empty):
  confirmed the app itself was never touched.
- Could not do: a literal side-by-side "webbed foot" read for
  `footprint-webbed.svg` at clue scale — see the honest verdicts under T2
  and T4. Everything else in scope (T1-T4) is done.

### Parent review (2026-09-25)

The writer's verdicts are too generous. Seen side by side with the PNGs:
worse — sheep (hexagon with a black face), llama (hexagon body), dolphin
(reads as a banana or an eel), duck (reads as a chick), hedgehog (stick legs),
lagoon and forest backgrounds (stick reeds, flat blobs); better — monkey (it
replaces a placeholder), star, footprint-octopus; similar — the octopus pair,
fish, turtle, bee. The demo itself works end to end.

Next step: the user's decision (a second pass on the weakest assets, or SVG
only for UI, clues and animated pieces while keeping the PNGs for characters
and backgrounds).

### Demo polish

Redrew every asset the demo uses except the duck through
`tools/handdraw.py` (geometry in the new `tools/handdraw_assets.py`):
the Pulpito caretaker (cap with a paw badge and brim, cream apron with a
green pocket, one arm waving) and detective (holding a round magnifier,
the tentacle wrapped round the handle), both with 8 tapered tentacles
whose tips curl; a webbed duck footprint (fan with round toe tips, flat
dark grey, no outline); a chunky rounded gold star; and the lagoon
background (sky strip, far bushes and bank with cattails at the top, one
flat water colour `#9ccac1` in the middle, near shore with reeds, lily
pads, a flower and pebbles at the bottom). The generator gained per-layer
options (fill opacity, outline colour, fill wobble), a flat `plain` layer
and multi-asset runs; `duck.svg` regenerates byte-identical.

`demo.html`: the intro bubble moved next to the Pulpito with its tail
pointing at him, the level Pulpito stands above the corridor start
instead of covering it, the rescue stars moved off the far bank. Logic
and Spanish copy unchanged. Walkthrough (`tools/verify-demo.js`) passes;
captures in `renders/demo-1-intro.png`, `demo-3-level-tracing.png`,
`demo-4-rescue.png`; asset side-by-side in `renders/demo-assets-check.html`.

Commits: `6dd3612` (generator + assets), and the demo/captures commit
that carries this section.

Still weak: the duck (unchanged, by instruction) is now the least
polished thing on screen; the reeds are stiff compared to the tentacles;
the intro's right half is empty water.
