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
- [ ] T2 — Footprints, clues and three backgrounds as SVG.
- [ ] T3 — `compare.html` with old vs new side by side, plus a captured screenshot.
- [ ] T4 — `demo.html`: intro, one traceable trail, rescue closing, with screenshots at 1024×768.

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
