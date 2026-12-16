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

- [ ] T1: A new child does not hear "¡Hola de nuevo!" right after the prologue. Route: delegated (writer trigger).
- [ ] T2: The hedgehog closing shows the hedgehog with all its spines. Route: delegated, same writer.
- [ ] T3: Night levels: no bare orange tentacle floating on the black sheet. Route: delegated, same writer.
- [ ] T4: Deduction: a wrong pick reads and looks different from a hit (pose and wording), still without red. Route: delegated, same writer.
- [ ] T5: Profile picker: the rescued-animal thumbnails use the puppet art. Route: delegated, same writer.
- [ ] T6: Entrance: the three empty-room closings before the footprints are shorter and not repetitive. Route: delegated, same writer.
- [ ] T7: Map: lighter fog on the first view. Route: delegated, same writer.
- [ ] T8: Snake levels: no full LevelPlay re-render on every frame while a piece colours in. Route: delegated, same writer.
- [ ] T9: Parent checks: night light rings (video artefact or real), duck-trail3 by hand, captures of T1–T7.
- [ ] T10: Record and edit the video again.

## Progress

Started 2026-12-16 on branch `feat/video-findings` from `main` 89a270a.
