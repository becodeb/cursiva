# Ready for real children

## Objective

Children aged 5 to 7 play cursiva for real, at school on shared tablets and at home, and can pick up
where they left off at any moment. They understand what to do, they learn the letters, and progress
keeps them engaged.

## Problem and why

Requested by the user on 2026-11-30 ("arrancá a hacer todo"). Mapping of `main` at `10bf67a` found:

- Progress is one anonymous record per browser, spread over 8 `localStorage` keys. A shared school
  tablet mixes every child's progress, and nothing carries over from school to home.
- A correct letter drawn narrower, flatter or shifted is judged wrong without the guide:
  `alignFreehand` (`game/freehand.ts`) normalises position and one uniform scale but not aspect, and
  one stray dot skews the bounding box. Reported by the user on 2026-11-08.
- `?dev` and `?nivel=` work in production, so a bookmarked link can wipe progress or skip the story.
- No service worker or manifest: a weak school wifi can stop the game from loading.
- A returning child lands on the map with no welcome and no visible record of the letters learned.

## Scope and decisions taken without asking

- **Profiles on the device.** Each child picks their own animal and colour; no names are stored.
  A grown-up area (long press) deletes a profile. Existing anonymous progress becomes the first profile.
- **Continue on another device with a picture key.** Each profile has a key of animal pictures that a
  child or teacher taps on another device. The server stores only anonymous progress under that key
  (no names, see the `datos-anonimos-escuela` memory). The game works fully without the server: sync
  is best effort and never blocks play.
- **One container** serves the static bundle and `/api`, with a compose volume for the data.
- **Letter scoring** normalises aspect within limits and ignores stray ink, so a dot or a line still fails.
- **Dev links** only work behind an explicit teacher flag, not a plain `?dev`.
- **Offline**: manifest plus a hand-written service worker; the network wins for `index.html`.

## Constraints

- Artifacts in English; the game's child-facing copy stays in Spanish (es-AR), as it is today.
- Keep the render decisions in `TraceCanvas.tsx` and `ink.ts` (no `<mask>`, no perfect-freehand).
- Level ids are persisted keys: never rename or delete one.
- At most 3 writers at once on the Pi; vitest with `--maxWorkers=2`.
- TDD: not configured for this repository; ordinary checks (tests for new pure logic, build, browser captures).

## Tasks

- [x] T1 — Letter scoring: aspect normalisation within limits and stray-ink robustness, with tests built from narrow, flat, shifted, dot and line strokes. Route: delegated (one writer).
- [ ] T2 — Profiles on the device: namespaced storage for every key, animal-and-colour picker, grown-up delete, migration of the anonymous progress. Route: delegated (one writer, with T3).
- [ ] T3 — Picture-key sync: Node server for static plus `/api`, compose volume, pure merge of snapshots, fail-soft client. Route: delegated (same writer as T2).
- [x] T4 — Offline and hardening: manifest, service worker, dev links behind a teacher flag. Route: delegated (one writer).
- [ ] T5 — Learning path and engagement: the journey leads into every letter chapter, a welcome back, and the letters learned in sight. Route: delegated after T2.
- [ ] T6 — Full suite, build, a headless play-through of a new child, captures, docs. Route: parent plus a verifier.

## Acceptance

- Two children on one tablet keep separate progress; a third device restores one of them with the key.
- With the server down, the game plays and saves locally exactly as before.
- A correct `m`, `a` or `l` drawn 30% narrower, flatter or shifted passes copy and memory; a dot, a straight line and a scribble fail.
- A plain `?dev` or `?nivel=` link in production does nothing for a child.
- `npm test` and `npm run build` pass.

## Progress

Branch `feat/kids-ready` from `main` (`10bf67a`), integration worktree `~/projects/cursiva-wt/kids`.

### T1

Done on `feat/kids-scoring`. Reproduced on the real `m a l e o` copy and memory levels (wobbly stroke
from the model route, 60 Hz touch). Before: narrow (x 0.7) failed on `m a l o` and squat (y 0.7) on `l`,
all on the direction pillar (zones missed at the full-width arc positions; accuracy stayed 83 to 95); a
stray tap failed on `m a l e o`, a stray flick on `m a l e o` too (`e`: accuracy 19). After:
`alignFreehand` fits each axis on its own (each clamped to 0.55-1.6, one axis at most 1.7 times the
other) over a box measured on arc-even ink with 3% trimmed per end, and `dropStrayInk` removes a stroke
shorter than 20% of the longest, both from judging and from the fluency lift count. Thresholds are
untouched; guided steps (`freehand` off) are bit-identical. Every variant above passes; a lone dot, a
horizontal line, a vertical line, a zigzag and a wrong letter still fail (`l` on `e` passed before too:
the `e` route is an `l` plus a loop). Tests: `game/freehandScoring.test.ts`, `game/freehand.test.ts`.
`npm run build` fails here only because `polygon-clipping` is not installed in this worktree.

### T4

Branch `feat/kids-offline`. Route: delegated (one writer).

- `3162411` fix(dev): `?dev` and `?nivel=` need the teacher flag (`cursiva.teacher.v1`, set by `?docente=pulpito`, cleared by `?docente=off`); pure logic in `canvas/teacherMode.ts` with tests; note in `docs/28_MODO_DOCENTE.md`.
- feat(pwa): manifest, icons, hand-written `public/sw.js`, build-time `precache-manifest.json` (`scripts/precacheManifest.mjs`), nginx `no-cache` for entry points.
- Verified in Chromium against `client/dist`: after first load the cache held 218 files; offline reload rendered the game. A plain `?dev` / `?nivel=mapa&dev` showed no dev button; after `?docente=pulpito`, `?dev` showed it; `?docente=off` cleared it.

## Next step

Launch the writers for T1, T2+T3 and T4.
