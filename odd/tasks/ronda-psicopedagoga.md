# Ronda 2026-12-17: tools for the psychopedagogue, a linear journey, fixes and better letters

## Objective

Get the app ready for the psychopedagogue who asked for it to test with `/dev`: she can leave a comment on
any screen, and everything a child does is logged so her comments have context and real use can be evaluated
later. At the same time, make the journey linear, fix what the user saw in the 2026-12-16 video, and improve
how letters look and are taught.

## Problem and why

Requested by the user on 2026-12-17 (thread message with four screenshots). Their points, in their order of
weight for children of 1st and 2nd grade:

- The psychopedagogue needs a comment button per level and a log of everything (strokes, why a child passed
  or failed, whether the app accepted a bad drawing).
- Children should always have one single thing to do; the map must make the next stop obvious or be the only
  thing to touch.
- Deduction "tocá la que es igual" shows the same picture as clue and answer: no inference.
- The llama stone swings where the child barely goes; few levels have moving obstacles.
- Light levels should end as soon as both things are found, without waiting for the finger to lift.
- Old UI (the round completion check) was not redone in the paper style.
- Hedgehog closing: the spines float away from the body.
- Copy such as "mirala cuando quieras en la libreta" means nothing to a 6-year-old.
- The dolphin camera feels like the sheet moving under the finger.
- Letters look too slanted, the e is too thin, joins (o→l) are visible and ugly.
- Three sightings of a letter are too few; words like "luna" can lose a child; two-letter words first.
- The map in an upright tablet looks bad and the bubble does not come from the octopus.
- Then continue: the rest of the alphabet within the story, calligraphy-notebook practice, endless practice
  and motivators.

## Research used (2026-12-17)

- Berninger et al. 1997 (first graders): numbered arrow cues plus writing from memory beat every other
  treatment. Summary: https://www.washington.edu/news/1998/01/30/in-spite-of-computers-handwriting-instruction-is-important-because-of-carry-over-to-composition/
- Iowa Reading Research Center: visual cues first, then removed gradually; cover-copy-compare; the 2026
  cursive systematic review finds explicit instruction, memory retrieval, repeated practice and visual cues.
  https://irrc.education.uiowa.edu/sites/irrc.education.uiowa.edu/files/2023-05/how_to_make_handwriting_part_of_early_literacy_instruction.pdf
  and https://irrc.education.uiowa.edu/sites/irrc.education.uiowa.edu/files/2026-07/Cursive-Systematic-Review-Technical-Report.pdf
- Practitioner sources (no controlled studies): teach lowercase in families that share a start stroke.
  https://www.theottoolbox.com/cursive-letter-families/
- Gap: no study found on how many repetitions per letter, so the number below is a design choice.

## Decisions taken by Claude (the user asked Claude to decide)

- Logging runs for every child, not only in teacher mode. Profiles are already anonymous (animal and colour,
  no names). Events go to the existing Node server as JSONL under `/data/log`; if the server is down the app
  keeps working and retries later. Reading the logs needs a token from the environment (`REVIEW_TOKEN`); with
  no token the read endpoint is off.
- The comment button shows only in teacher mode (`?docente=pulpito`) so children never see it.
- Map: only the next stop answers a tap. Tapping another one makes Pulpito point to the next stop. Teacher
  mode keeps everything open.
- Comparison deductions become "who left this?": the clue stays and the options are the animals, not copies of
  the clue.
- Dolphin camera: removed. The dolphin levels fit in one sheet.
- Letter teaching, per letter: watch Pulpito with numbered arrows, trace a row of three, dotted row of three,
  copy, then write from memory and compare with the model. Help comes back after two misses; after four the
  child can go on. Two-letter words come before longer words.

## Scope and constraints

- Same constraints as `odd/tasks/kids-polish.md`: no `url(#)`, level ids are persisted (change content, never
  delete ids), child-facing copy in Spanish es-AR voseo, no red or failure language for children.
- Out of scope in this branch: deploying (the user decides), the full rest of the alphabet (planned in a doc
  first, see T12).

## Checks

- TDD: off, source `openspec/config.yaml` (`strict_tdd: false`); runner vitest.
- RDD: off, decided globally by the user.
- `npx vitest run --maxWorkers=2` in `client/`, `npm run test:server`, `npm run build`, and browser captures
  read by the parent.

## Delivery

- Strategy: `single-pr` style local branch; nothing is pushed until the user says so.

## Tasks

- [x] T1: Activity log (done: ef6f78c server, 05abfd9 client; docs/29_REGISTRO_Y_COMENTARIOS.md; reads need `REVIEW_TOKEN`). Client logger with an offline queue; server `POST /api/log` (JSONL per day, own rate
  limit and size cap) and `GET /api/log` behind `REVIEW_TOKEN`. Events: session start, screen and level
  start, every attempt with the outcome, the failed pillar, scores, duration and a downsampled stroke, resets
  by obstacles or leaving the path, help shown, skips, deduction picks, map taps. Route: delegated (writer
  trigger, server and client).
- [x] T2: Comment button (done: 8f191d2; button bottom-right, teacher flag only, event kind `comment`). Comment button in teacher mode on every screen, sent with the current screen, level and last
  attempts; stored with the log. Route: delegated, same writer.
- [x] T3: Linear map: only the next stop answers; other taps make Pulpito point to it. Route: delegated.
  Done in 73140c6.
- [x] T4: Quick fixes: comparison deductions ask "who left this?"; light levels finish when everything is found;
  the completion check redone in the paper style; hedgehog spines rooted in the body; child copy without
  "libreta" abstractions; llama stone crosses the path; more levels with moving obstacles. Route: delegated.
  Done: 18bb320 deduction, 0d68a23 light levels, bde87c2 check style, a3c46b6 hedgehog, cfd00a5 copy,
  4161990 stones (llama-peak3 on the valley turn, sheep-hill3 recentred, new stones on sheep-hill1 and
  llama-peak2; only two new levels because no other mid level has a valid placement under the catalog
  invariants: f2-agua3 is its adventure's narrowest, monkey/turtle/snake/dolphin have no room or a clue).
- [x] T5: Dolphin camera removed; dolphin levels fit one sheet. Route: delegated.
  Done in 3b01bb1 (dolphin3: 4 cycles, dolphin4: 5 cycles, both on 1000 wide).
- [x] T6: Letter shapes: more upright, a rounder e, cleaner joins (o→l first). Route: delegated, checked with
  renders. Commits e40e0ad (deskew to ~9 deg, e/loops/g/y redrawn, render script) and d14866a (joins drop the
  lead-in, no dips). j p q s t z not redrawn; mano sheet is 1130 wide (cap raised to 1160).
- [x] T7 (done: 3c1d057 data and words, 70c4ee8 screen, 6e35380 docs; calco/punteado rows of three via `notebook.repeat` + `NotebookRow`, numbered start and chevrons, 1.5 s model compare after memory, help already applies to words, `un`/`no`/`la`/`el` added, `u` and `e` now end a sitting): Letter teaching: rows of three, numbered arrows, memory and compare; help after two misses and skip
  after four, also in words; two-letter words before "ola" and "luna". Route: delegated.
- [x] T8: Upright tablet map: layout for portrait and the bubble attached to Pulpito. Route: delegated, checked
  with captures at 800x1280 and 768x1024. (done: a421728; upright map zooms ~1.6x onto Pulpito + the next stop, bubble placed in the window by the overlay logic, tail at Pulpito, 22 px text; landscape/phone unchanged)
- [x] T9: Parent checks: tests, build, captures of every changed screen.
  Integrated branch: vitest 169 files / 4939 tests passed; `npm run test:server` 25 passed; `npm run build` exit 0.
  Production build served by the Node server: no comment button in child mode, one in teacher mode; a comment and
  the log events reached `GET /api/log` with the token; captures of deduction, hedgehog closing, completion check,
  llama stone, dolphins, portrait map, letter rows, memory compare and the word `no` read by the parent.
  Merge fix: taps on a non-next stop are logged as `map-tap` with `isNextStop: false`.
- [x] T12: Plan doc for the rest of the alphabet, the story, notebook practice, endless practice and
  motivators (Claude Doc for the user): https://claude.ai/artifact/S8EguozGxC1awQ4eUmUfTQ

## Progress

- 2026-12-17: branch `feat/ronda-psicopedagoga` created from `feat/video-findings` (b50655f).
- 2026-12-17: all writer branches merged into `feat/ronda-psicopedagoga`; not pushed, not deployed.
- Open: untaught glyphs j, t, s, r, x, z still look rough (they get redrawn with their tramo); only two new
  moving-obstacle levels fit the catalog invariants; nothing checked on a real tablet; the Engram mirror is pending
  (the memory server refused writes this session).

## Next step

The user decides whether to deploy for the psychopedagogue (needs `REVIEW_TOKEN` set in Coolify), then tramo 1
of the plan (t, i, p and the duck's sign).
