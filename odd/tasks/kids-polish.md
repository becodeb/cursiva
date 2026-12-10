# Kids polish: the rough edges left after "ready for children"

## Objective

Close the defects that `odd/tasks/kids-ready.md` left open, plus those found by a full play-through
as a fresh child, before the game reaches real children.

## Problem and why

Requested by the user on 2026-12-10 ("sigamos mejorando y avanzando"). Known at the start:

- D5: with a tablet held upright (800x1280) the map is 800x480 in the middle of the screen and the
  bubble text is about 11 px, because the bubble is sized in map units (`screen/ZooMap.tsx`).
- D4: the picker cards live in a centred wrapping flex row, so every card moves when a profile is
  added, and a child who finds their card by place loses it.
- A full adventure and a letter chapter with real strokes were never driven end to end.

## Scope and constraints

- Same constraints as `odd/tasks/kids-ready.md` (no `url(#)`, level ids are persisted, child-facing
  copy in Spanish es-AR, at most 3 writers on the Pi, vitest with `--maxWorkers=2`).
- Out of scope: deploying (the user decides) and the animated intro of `docs/26`, whose script still
  needs the user's approval.

## Checks

- TDD: off, source `openspec/config.yaml` (`strict_tdd: false`); runner vitest.
- RDD: off, decided globally by the user (recorded in `odd/tasks/papel-world.md`).
- `npx vitest run --maxWorkers=2` in `client/`, `npm run build`, and browser captures read by the parent.

## Tasks

- [x] T1: Upright map: the whole map at full width, with Pulpito's bubble in the free band and text
  of at least 22 px at 800x1280. Landscape stays as it is. Route: delegated (writer trigger).
- [x] T2: Picker cards keep their place when a profile is added. Route: delegated, same writer.
- [x] T3: Play-through of a fresh child, read by the parent. Its findings are T4 to T7.
- [x] T4: The copy and memory steps tell a child, without sound, what happened. A rejected stroke today gets
  a wave, the same gesture as a greeting, and its ink stays as dark as the model. Also: the model is drawn in the
  child own ink, and the green start dot touches the end of the model. Route: delegated (writer trigger).
- [x] T5: Map text: the caption sits in a button and falls back to the system font instead of Nunito, and it is
  9 px at 844x390. The footprints cover the keepsake line. Route: delegated, same writer as T4.
- [x] T6: Deduction cards: the feather reads as a leaf, the footprint is a black shape, and the animal silhouettes
  are still PNG. Route: delegated, isolated worktree.
- [x] T7: Quiet console in production: the svgLetter authoring warnings. Route: delegated, with T6.

## Delivery

Branch `feat/kids-polish` from `feat/kids-ready` (`723be5c`). Strategy: `ask-on-risk`; the forecast for
T1 and T2 is under 300 authored lines. Push, merge and deploy are the user's decisions.

## Progress

- T1 done (`0fee05b`, `89c3327`): `screen/mapLayout.ts` decides the layout. Upright, the bubble leaves the map
  units, its tail points at the plaza Pulpito, and its text measures 28 px at 800x1280 (was 12). Landscape
  measured unchanged. The first version had a loose Pulpito head beside the bubble; the parent review removed it.
- T2 done (`8b01056`, `5b61b73`): `profiles/pickerLayout.ts`. Up to 3 profiles keep the large centred row; from 4
  a 12-place shelf where no card moves. The one move, from 3 to 4, is accepted.
- Evidence: `npx tsc --noEmit` clean; `npx vitest run --maxWorkers=2 src/screen src/profiles src/zoo src/canvas`
  96 files, 2406 tests (writer); parent re-ran the new tests, 8 files, 79 passed, and read the captures.

- T4 done (`8fd4a7b`, `a73675d`, `3251f6c`, `d7a2d83`, `2bcc62a`, `cf87e26`, `2794b47`): a rejected letter fades and clears and
  Pulpito points at the start with his own arm; the model has its own brown ink and stands clear of the start dot; an
  approved letter is alone on the page; on a phone held sideways a tall letter clears the bar.
- T5 done (`f06cd0b`, `8854da7`, `6646d04`): Nunito in every control, 14 px floor for the map bubble, the keepsake line clear.
- T6 done on `feat/kids-deduction`, merged: clue marks redrawn, suspects drawn from their puppets, prints in mud, scenery
  off the speaker. The parent redrew the duck print, the wool and the cat tail (`4477d5c`) after two delegated rounds.
- T7 done (`059888a`).
- The delivery budget of 400 lines was passed while working on this one local branch; slicing is for the user to decide
  together with the push.
- Evidence on the merge: `npx tsc --noEmit` clean, the full client suite (162 files, 4829
  tests), `npm run build` and `npm run test:server` (18 tests, after fixing its script, which failed on Node 24), all run by
  the parent on the merged branch; captures read by the parent.
- Not verified: real children, real tablets, real speech; the demo stroke drawn by the new arm.

## Next step

The user tries it and decides on the deploy. Then the animated intro (`docs/26`), whose script needs approval.
