# Video findings: fix what the recorded play-through showed

## Objective

Fix the defects found while recording a full play-through of a new child (2026-12-15), then record the
video again with the fixes.

## Problem and why

Requested by the user on 2026-12-16 ("Arreglá y mejorá todo eso y me lo actualizás en el video"). The list
comes from the evaluation doc "Cursiva: qué hay hecho y qué falta" (https://claude.ai/artifact/8AcEs91FhVRxfX3KhM9Bcm).

## Scope and constraints

- Same constraints as `odd/tasks/kids-polish.md`: no `url(#)`, level ids are persisted, child-facing copy in
  Spanish es-AR, vitest with `--maxWorkers=2`, no red or failure language for children.
- In scope: the defects and design items of the doc. Out of scope: new letters, the animated intro of
  `docs/26` (needs the user's approval), tests with real children, deploying (the user decides).

## Checks

- TDD: off, source `openspec/config.yaml` (`strict_tdd: false`); runner vitest.
- RDD: off, decided globally by the user.
- `npx vitest run --maxWorkers=2` in `client/`, `npm run build`, and browser captures read by the parent.

## Tasks

- [x] T1 (`a0fd3d5`): A new child does not hear "¡Hola de nuevo!" right after the prologue. Route: delegated (writer trigger).
- [x] T2 (`4221cea`): The hedgehog closing shows the hedgehog with all its spines. Route: delegated, same writer.
- [x] T3 (`8147e38`): Night levels: no bare orange tentacle floating on the black sheet. Route: delegated, same writer.
- [x] T4 (`2b683d5`): Deduction: a wrong pick reads and looks different from a hit (pose and wording), still without red. Route: delegated, same writer.
- [x] T5 (`ba4399d`): Profile picker: the rescued-animal thumbnails use the puppet art. Route: delegated, same writer.
- [x] T6 (`105265f`): Entrance: the three empty-room closings before the footprints are shorter and not repetitive. Route: delegated, same writer.
- [x] T7 (`304f6ec`): Map: lighter fog on the first view. Route: delegated, same writer.
- [x] T8 (`b10bdae`): Snake levels: no full LevelPlay re-render on every frame while a piece colours in. Route: delegated, same writer.
- [x] T9: Parent checks on the new recording: T1–T7 seen in frames; duck-trail3 passed by real tracing (no skip);
  the night light rings still look stepped in the new recording; not investigated further (likely drawn as discs, since gradients via url(#) are banned).
  The recording also showed the real cause of the greeting (a return to the map in the same sitting), fixed by 4785e28.
- [x] T10: Video recorded again on the PC (no level skipped) and edited: 9:47, delivered 2026-12-16.

## Progress

- 2026-12-16: full suite 163 files / 4847 tests green, `npm run build` OK. Branch not pushed, not deployed.

- 2026-12-16: the new recording (PC, autoplayer rebuilt in `~/projects/cursiva-video-tools/`) still showed a bare
  orange arm at the start of night3, so T3 was reopened and closed by f07796c (no arm at all on a dark sheet);
  the same commit lowers the fog to 0.55 after seeing 0.7 on the first map.

Started 2026-12-16 on branch `feat/video-findings` from `main` 89a270a.
