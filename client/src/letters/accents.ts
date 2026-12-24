// The accented vowels and the ñ, built from the plain letters already drawn: the body is the
// letter's own first stroke and the mark is one short stroke above it, in the frame of
// `svg/README.md` (middle line 300, baseline 420). Nothing is redrawn, so a change to the
// plain letter carries over by itself.
import { ACCENT_BASE } from './anchors'
import { buildLetterConfig } from './svgLetter'
import type { LetterConfig } from './types'

/** Where the middle of the mark sits over each letter's body. */
const MARK_X: Readonly<Record<string, number>> = { á: 424, é: 412, í: 392, ó: 422, ú: 430, ñ: 428 }

/** The acute accent, written downward: from the top right to the letter. */
const acute = (x: number): string => `M ${x + 20},226 C ${x + 8},240 ${x - 6},254 ${x - 20},266`
/** The tilde of the ñ, one small wave from left to right. */
const wave = (x: number): string =>
  `M ${x - 44},262 C ${x - 30},238 ${x - 14},238 ${x},250 C ${x + 14},262 ${x + 30},262 ${x + 44},238`

/** The first stroke of a path: the `i` loses its dot when it takes an accent. */
const bodyOf = (d: string): string => 'M' + d.trim().slice(1).split('M')[0].trimEnd()

/** One letter per accent whose plain letter is in `drawn` (raw path data, by character). */
export function accentedLetters(drawn: Readonly<Record<string, string>>): Record<string, LetterConfig> {
  const out: Record<string, LetterConfig> = {}
  for (const [char, base] of Object.entries(ACCENT_BASE)) {
    const d = drawn[base]
    if (!d) continue
    out[char] = buildLetterConfig(char, `${bodyOf(d)} ${char === 'ñ' ? wave(MARK_X[char]) : acute(MARK_X[char])}`)
  }
  return out
}
