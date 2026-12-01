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
- [x] T2 — Profiles on the device: namespaced storage for every key, animal-and-colour picker, grown-up delete, migration of the anonymous progress. Route: delegated (one writer, with T3).
- [x] T3 — Picture-key sync: Node server for static plus `/api`, compose volume, pure merge of snapshots, fail-soft client. Route: delegated (same writer as T2).
- [x] T4 — Offline and hardening: manifest, service worker, dev links behind a teacher flag. Route: delegated (one writer).
- [x] T5 — Learning path and engagement: the journey leads into every letter chapter, a welcome back, and the letters learned in sight. Route: delegated after T2.
- [x] T6 — Full suite, build, a headless play-through of a new child, captures, docs. Route: parent plus a verifier.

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

### T2/T3 — profiles and picture-key sync (branch `feat/kids-profiles`)

Route: delegated, one writer. Doc for teachers and maintainers: `docs/27_PERFILES_Y_LLAVE.md`.

- Storage: every per-child key goes through `client/src/profiles/active.ts` (`activeStorageOrNull()`), prefixed `cursiva.p.<id>.`. Device-level keys stay global: the voice mute and the test-drive flag. Legacy keys are copied (never moved) into a first profile once (`cursiva.profiles.migrated.v1`), idempotent.
- UI: `ProfileGate` wraps the game in `App.tsx`; the picker shows at every open; creator (16 animals, 8 colours); key entry (5 taps); grown-up area behind a 2 s long press on a corner lock (delete with confirmation, key, "copy on server" status, back to the picker).
- Server: `server/` (Node 22, no dependencies, 18 `node:test` tests, `npm run test:server`). One container serves static files and `/api`; listens on 80 like the old nginx.
- Merge: `profiles/merge.ts`, a join (commutative, associative, idempotent; property tests over 200 random triples). `at` stamps added to traced lines, writings and the look to order keepsakes.
- Sync: `profiles/sync.ts`, `syncRuntime.ts`. ETag-guarded rounds, debounced single flight, never awaited by the game.
- Decisions taken without asking, safest for a child's progress:
  - Legacy keys are left in place after the copy, so an interrupted migration loses nothing.
  - `?nivel=` and `?dev` skip the picker and use the device (legacy) keys; T4 will gate them.
  - `LevelProgressStore.persist` folds in what storage already holds (best-of), so a sync landing while a level is open is not overwritten. `reset()` writes `{}` directly.
  - Merge takes the max of attempts and approvals (never the sum), so merging twice never inflates counts.
  - Two children drawing the same key: the later one silently gets a new key (identified by a random `origin` id in the snapshot); progress is never merged across origins.
  - Deleting a profile does not delete the server copy (documented in the grown-up area).
  - Server rate limits are per address and generous (600 reads, 120 writes per minute) because a school can sit behind one address; `MAX_KEYS` 20000.
- Verification: client tests for `src/profiles`, `src/zoo`, `src/game`, `src/App.test.tsx`; `npm run test:server`; `tsc --noEmit`; `vite build`; two headless Chromium profiles against the real server (device A registers a key, device B enters it, a wrong key says "missing" and resets); runtime image built and run in Docker as the unprivileged user on port 80, data surviving a restart.
- Not verified: a real tablet, the long press on a touch screen (logic is unit-tested, not driven), the live Coolify deploy.

### T5 — learning path and engagement (branch `feat/kids-engage`)

Route: delegated (one bounded writer), four commits, one per unit.

- Welcome back (`zoo/welcomeBack.ts`, `ZooMap.tsx`): a child with at least one filed level is greeted once per session and per profile through the map's own bubble and voice ("¡Hola de nuevo! Hoy vamos al Estanque."); the destination comes from `nextJourneyStep`. A first-time child keeps the prologue; a pending gift still wins the bubble.
- Letters in sight (`zoo/letterStrip.ts`, `screen/LetterStrip.tsx`): single-letter writings, in the order learned, drawn with the child's own stroke. They show as a strip on the notebook's first page and as a small badge with the newest letter on the map's notebook button. The button pulses until the notebook is opened with an unseen letter (`cursiva.letters-seen.v1`, now a per-child key). The closing of a sitting-end letter (`NotebookKeepsake`) shows the strip and grows the new letter into it after its ink dries. Only `m`, `o` and `l` end a sitting, so the other letters grow in the notebook, not at their own closing.
- Picker (`profiles/progressSign.ts`, `screens.tsx`): each card with progress shows the rescued animals and the letters written, as pictures; a new child's card is unchanged.
- Tap the animal (`zoo/mapTap.ts`, `AnimalHit`): an animal standing in the highlighted sector reacts and enters the same level as the green button; animals elsewhere only react, and a locked sector stays inert.
- Verified in Chromium (dev build, seeded profiles): map welcome at 1280x800 and 800x1280, notebook strip, closing page of a letter in both orientations (static render of the real component), picker with three cards, and a real click on the duck entering the level while the sheep, outside the highlight, did not.
- Not verified: a real tablet, the spoken welcome (speech needs a gesture, the line is the bubble text), the grow-in animation as motion (only its end state was captured).

### Verifier follow-ups

An independent browser check of the production build found three defects; one commit each on `feat/kids-ready`.

- D1 `a82b921`: the prologue replayed until a level was filed. It is now marked seen (per-child key `cursiva.prologue-seen.v1`, in `PER_CHILD_KEYS` so a profile delete wipes it) when it ends or is skipped with "Ir al mapa". Children with records still skip it. Not synced: a record-less child restored by key may see it once more, which is harmless.
- D2 `c8798c4`: `profiles/keyNotice.ts` (pure) separates "key not found" (slots shake, Pulpito shrug with a "?", "No encontré esa llave. Probá de nuevo.") from "server unreachable" (crossed-out cloud, no shake, "Ahora no me puedo conectar. Probá más tarde.").
- D3 (this commit): the grown-up lock shows only on the picker. The map had no way back to the picker, so a small paper button with the current child's animal face now sits in the map HUD next to the sound toggle (top right, away from the animals); one tap reloads to the picker. Hidden on `?nivel=`/`?dev` links (no profile). `docs/27_PERFILES_Y_LLAVE.md` updated.
- Verified in Chromium against the production build on port 5181 at 1280x800 and 800x1280: no lock on prologue or map, lock on the picker, reload after the prologue then card tap lands on the map, the change-child button returns to the picker, both key cues render. Not verified: a real touch long press, real speech.

### T6 — verification (2026-12-01)

- Full client suite on the integrated branch: 155 files, 4739 tests passed (`npx vitest run --maxWorkers=2`,
  260 s). An earlier run had one load-induced timeout in `levelOctopus.test.tsx` that passes alone, as on `main`.
- `node --test` in `server/`: 18 passed. `npm run build` passes.
- Independent verifier on the production build with the real server: fresh child to map to first levels,
  second child isolated, picture key restored on a new context (wrong key handled), server down still playable,
  offline reload renders, `?dev`/`?nivel=` gated, no page errors; `DATA_DIR` holds only levels, traced lines,
  face and origin. Its defects D1 (prologue replay), D2 (silent wrong key) and D3 (lock over the game) are fixed
  above. Not driven end to end: a full adventure to a rescue, a letter chapter with a real freehand attempt.
- Open: D5 portrait map is small with ~11 px bubble text; D4 picker cards shift as profiles are added.
- Not verified anywhere: real children, real tablets, real speech, the live Coolify deploy (server now on port
  80 like nginx was; compose adds the `cursiva-data` volume).

## Next step

The user tries it on `http://192.168.1.37:5181/` and decides on the deploy (fast-forward `main`, Coolify
deploys on push; then check the domain still routes and the volume exists).
