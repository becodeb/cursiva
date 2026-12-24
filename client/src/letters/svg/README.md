# Hand-drawn letter SVGs

Drop a hand-drawn single-stroke SVG here and the app picks it up automatically
on reload — no code changes required. The path is **automatically normalized**
onto the ruled line, so the frame size or viewBox you export from Figma does not
matter. `a.svg` ships as the reference letter: open it alongside your own file
and mirror its structure (one `<path>`, no fill, stroke-only ductus).

## The ruled line (in a 1000 × 600 Figma frame)

Draw against these four horizontal guides. Coordinates are in the `0 0 1000 600`
viewBox, with Y growing **downward**:

| Line            | Y    | Distance from baseline |
| --------------- | ---- | ---------------------- |
| Top line        | 180  | 240px up               |
| Middle line     | 300  | 120px up               |
| Baseline        | 420  | 0 (rest here)          |
| Descender line  | 540  | 120px down             |

So: 120px from the baseline up to the middle line, 240px up to the top line, and
120px down to the descender line.

## Slant

Every letter leans 9 degrees: all the stems of a word must stand parallel. The shipped
letters are drawn with that lean already, and the pipeline keeps the lean of any glyph whose
mean slant is at or under 12 degrees. A drawing that leans more is straightened with one
horizontal shear (see `slant.ts`). Draw loops (l b h k f e, descenders of g y) generously: two
strands of a loop must stay at least ~60px apart, or the 46px corridor merges them.

## Shared shapes

The letters are one family, so redraw a letter with the pieces its neighbours use:

- **Entry**: leaves the baseline flat and curves up. **Baseline exit**: comes down the stem,
  turns in a round curve and ends flat on the baseline. Flat on both sides is what lets
  `buildWord` join two letters without a corner.
- **Round body** (a c d g o q): the same oval, 100 wide and 120 high.
- **Arch** (m n h): climbs back up its own stem before it opens. **Pointed top** (i j p r t u w y):
  the rise meets the stem at the tip and comes back down over it.
- **Tall loop** (b f h k l): the rise crosses the stem near the middle line, so the loop stays
  above it and leaves the arch of the h and the bowl of the k clear. And **descender loop** (g j y z to the left, f to the right).
- **High exit** (b o v w): a small dip and out to the right, just under the middle line.

## The two rules that matter

1. **Start every letter at the baseline-left entry anchor** (Y ≈ 420, left side
   of the stroke): the pen lifts off the baseline, rises, and returns.
2. **End the stroke on the line the table below says** — the exit connects the
   letter into the next one, so it is where pronunciation actually finishes.

| Letter | Zone | Exit anchor | Note |
|--------|------|-------------|------|
| a | media | baseline-right | |
| b | alta | mid-right | termina en la línea media con el gancho (lazo) hacia la derecha |
| c | media | baseline-right | |
| d | alta | baseline-right | |
| e | media | baseline-right | round loop (>= 60px between its strands), tongue sweeps out along the baseline |
| f | mixta | baseline-right | the school-cursive f spans ascender + descender; entry hook stays at the baseline |
| g | baja | baseline-right | |
| h | alta | baseline-right | |
| i | media | baseline-right | dot is a separate subpath |
| j | baja | baseline-right | dot is a separate subpath |
| k | alta | baseline-right | |
| l | alta | baseline-right | |
| m | media | baseline-right | |
| n | media | baseline-right | |
| o | media | top-right | ends at the top of the body |
| p | baja | baseline-right | |
| q | baja | baseline-right | straight stem, back up it and out; the short bar under the line is a separate subpath |
| r | media | baseline-right | el brazo queda a la altura media pero la salida baja a la línea base |
| s | media | baseline-right | |
| t | alta | baseline-right | crossbar is a separate subpath |
| u | media | baseline-right | |
| v | media | top-right | ends at the top of the body |
| w | media | top-right | ends at the top of the body |
| x | media | baseline-right | second diagonal is a separate subpath |
| y | baja | baseline-right | |
| z | baja | baseline-right | |

The pipeline warns (console, 80px tolerance) when a stroke does not start near
its entry anchor or does not end near its letter's exit corner — so a wrongly
drawn letter tells you before the app does. `o v w` (top), `b` (mid) and `r`
(baseline) ended at their table anchors never warn.

## Multi-subpath letters (i, j, t, f, q, x)

ALL strokes — body, dot, crossbar, both diagonals — MUST be combined into
**ONE `<path>` element** using several `M` subcommands. The pipeline reads
**only the first `<path>`** of the SVG, so any stroke in a second `<path>`
element is silently dropped.

- Inkscape: select all strokes, then **Path → Combine (Ctrl+K)**.
- Figma: select all strokes, then **flatten / combine** (the strokes merge into
  one path with multiple `M` subpaths).

Inside that single path:

- The **main stroke comes first** in the file — the pipeline classifies it
  automatically as the subpath starting nearest the baseline-left entry anchor,
  so a body that starts at the baseline wins even when the file lists the dot
  first. But the authoring rule is: **body first, pen-lift strokes after**.
- The dot (`i`/`j`), the crossbar (`t`/`f`) and the second diagonal (`x`) are
  **pen-lift strokes drawn AFTER the main path** ("finish the word"). Their jump
  away from the body is intentional and never warns.
- For `x`: the **first diagonal is the one starting at the entry anchor**
  (baseline-left); the second diagonal is the other one.

## Zone map

The normalization target is chosen by the letter's zone (see `LETTER_ZONES` /
`resolveBaselineZone` in `svgLetter.ts`):

| Zone     | Letters                            | Vertical span (where it rests)     |
| -------- | ---------------------------------- | ---------------------------------- |
| `media`  | `a c e i m n o r s u v w x`        | middle line (300) → baseline (420) |
| `semialta`| `t`                               | 3/4 of an ascender (240) → baseline (420) |
| `alta`   | `b d h k l`                        | top line (180) → baseline (420)    |
| `baja`   | `g j p q y z`                      | middle line (300) → descender (540)|
| `mixta`  | `f`                                | top line (180) → descender (540)   |

Note: `t` is `semialta`: school cursive writes it shorter than an `l`. The dot of an `i` or a `j`
floats above the body, so only the body sets its size on the line (`FIT_ON_MAIN_SPAN_CHARS`).
Unknown characters default to `media`.

á é í ó ú ñ have no file here: `../accents.ts` builds them from the plain letter's first stroke plus
one short mark, so they follow any change to the plain letter.

## Only the `d` matters

The letter is entirely defined by the `d` attribute of the **first `<path>`**
element. Everything else in the file is ignored or normalized away:

- The frame **size, width/height, or viewBox** — the pipeline fits the path's
  bounding box onto the ruled zone (uniform scale, centered at x = 500), so a
  tiny bbox-only viewBox (e.g. `0 0 154 54`) is scaled up correctly.
- **Group transforms** (`<g transform="translate(...)">`) — `a.svg` itself has
  one; the fit absorbs it. Do not rely on them: keep the path data self-contained.
- **Fills, strokes, opacity, metadata** — cosmetics only.

Checkpoints, the ideal scoring cloud, the animation timeline, and the
entry/exit anchors are all generated automatically by
`client/src/letters/svgLetter.ts`.

## Export checklist

1. In Figma, create a frame; draw with the pen tool (P), stroke only, no fill.
2. Bottom of the stroke rests on the baseline (Y ≈ 420); top reaches the line
   of its zone.
3. Starts at the baseline-left (Y ≈ 420); ends per the exit column of the table.
4. Multi-stroke letters: flatten/combine into ONE `<path>`; secondary strokes
   after the main one.
5. Export as SVG, save as `<char>.svg` (lowercase single character, e.g.
   `b.svg`, `x.svg`) in this folder.
6. Reload the app: demo + checkpoints render for the letter; open the console
   and fix any anchor/gap warnings the pipeline emits.

## Manual verification

The eager glob is evaluated at build/test time; `a.svg` ships with the repo, so
the loop is: drop `<char>.svg`, reload, check demo + checkpoints, read the
console for anchor warnings. `npm test -w client` runs the pipeline suites
(classification, diagnostics, zones, anchors) against the real `a.svg` and the
synthetic fixtures.