# Tramo 1: the erased signs, t i p, and the detective's daily page

## Objective

Start part 2 of the story from the plan doc "Cursiva: cómo sigue después de las primeras letras"
(https://claude.ai/artifact/S8EguozGxC1awQ4eUmUfTQ), approved by the user on 2026-12-17 ("Me parece bien el
plan ... comenzá a implementarlo"): the rain erased the enclosure signs; the child writes each animal's name on
its sign. This round covers the plan's step 3: the sign mechanic, the signs writable with today's letters
(llama, mono), tramo 1 (t, i, p, short words, the duck's sign) and a short daily page of the detective's notebook.

## Decisions (Claude's, the user delegated them)

- Animals already on the map stay where they are (no regression for children who rescued them). An enclosure
  sign appears next to each animal when part 2 starts: erased (blank, smudged) until written, then it shows the
  child's own ink; writing it makes the animal celebrate.
- Part 2 stops are `chapter: true` adventure rows appended after `monkey-puente` in `JOURNEY`, so the finale of
  part 1 gives way to part 2 by itself. The finale line is rewritten for "all signs written so far".
- A sign level is a word level (persisted ids `cartel-llama`, `cartel-mono`, `cartel-pato`) drawn on a wooden
  board; dotted guide with demo, help after two misses and "Seguir" after four, as other words.
- Tramo 1 chapter: t (row calco, row punteado, copia, memoria), i as second letter, words tu, ti; p with its
  steps, words pan, tapa, pino; then the duck's sign. Sittings of at most five levels.
- Daily page: when a child who learned at least two letters comes back on a new calendar day, the first stop is
  a page of three existing levels: the weakest learned letter (copy step), a two-letter word and a longer word,
  then the journey continues. Per-child day stamp in a new per-child key.

## Scope and constraints

- Same constraints as before: no `url(#)`, level ids persisted (only add), child copy es-AR voseo, no red or
  failure language, vitest `--maxWorkers=2`.
- Out of scope: tramos 2 to 6, animal letters, capitals, visitors on the map, deploying.

## Checks

- TDD: off (`openspec/config.yaml`), runner vitest. RDD: off globally.
- `npx vitest run --maxWorkers=2` in `client/`, `npm run test:server`, `npm run build`, captures read by the parent.

## Tasks

- [x] T1: Part 2 structure and signs: sign level kind (wooden board), `cartel-llama` and `cartel-mono` stops,
  blank and written signs on the map with the child's ink, the animal celebrates, part 2 intro line, new finale
  line. Route: delegated (writer trigger).
  Done in cb247d1 (code) and 4780cf1 (docs/30): `notebook.surface: 'sign'`, `SIGNS` table, stops `signs-llama`
  (montañas) and `signs-mono` (entrada) after `monkey-puente`, `zoo/signs.ts` + `screen/MapSigns.tsx`; resolveAfterAdventure
  never chains into a sign. Full vitest 4958 passed, build ok.
- [x] T2: Tramo 1: letters t, i, p in the curriculum (t glyph redrawn if rough), words tu, ti, pan, tapa, pino,
  `cartel-pato`. Route: delegated, after T1.
  Done in 35dc815 (glyphs, `semialta` zone, pen-lift strokes resampled apart), 2102f15 (chapter `letters-tip`,
  `tip-puente` peaks, multi-stroke levels with `strokeCount`, `cartel-pato`, tests) and 15abbc4 (docs/30). Full vitest 5010
  passed, build ok; captures in the scratchpad read.
- [x] T3: Daily page of the detective's notebook. Route: delegated, parallel to T2. Commits 68f1e8d (selector, per-child
  day stamp in snapshot/merge, `?debug=pagina`) and 4b981c2 (map offer on Pulpito, page runner in `GameScreen`, header,
  celebration, `docs/31_PAGINA_DEL_CUADERNO.md`). Full vitest: 2 load timeouts, both pass alone; build ok; captures read.
- [x] T4: Parent checks: tests, build, captures.
  vitest 172 files / 5010 tests (writer run on the final tree), `npm run test:server` 25 passed, `npm run build`
  exit 0. Production build: map at the duck's sign stop with blank signs (seeded progress stores no ink),
  landscape and portrait read by the parent; renders of pato and ti read. Known: the footprint trail is drawn
  over the duck's sign; a real child has not tried the i dot or t cross after the body.

## Progress

- 2026-12-17: branch `feat/tramo-1-carteles` from `feat/ronda-psicopedagoga` (5977bce).
- 2026-12-17: tramo 1 done (T1–T4). Not pushed, not deployed. Next: tramo 2 (r, g, d; signs tortuga and gallina).
