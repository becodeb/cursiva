import { describe, expect, it } from 'vitest'
import type { Writing } from './notebookWriting'
import { learnedLetters, loadSeenLetters, markLettersSeen, strokeBox, unseenLetters } from './letterStrip'

const w = (key: string, at?: number, extra = 0): Writing => ({
  key,
  strokes: [[[10 + extra, 20], [60 + extra, 80], [110 + extra, 20]]],
  ...(at ? { at } : {}),
})

function fakeStorage(seed: Record<string, string> = {}) {
  const data = new Map(Object.entries(seed))
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
}

describe('learnedLetters', () => {
  it('keeps single letters only, in the order they were written', () => {
    const all = { a: w('a', 300), m: w('m', 100), mano: w('mano', 50), 'duck-puente': w('duck-puente', 10), l: w('l', 200) }
    expect(learnedLetters(all).map((x) => x.key)).toEqual(['m', 'l', 'a'])
  })
  it('breaks ties and missing stamps by letter', () => {
    expect(learnedLetters({ o: w('o'), a: w('a') }).map((x) => x.key)).toEqual(['a', 'o'])
  })
  it('is empty with nothing written', () => {
    expect(learnedLetters({})).toEqual([])
  })
})

describe('seen letters', () => {
  it('reports only the letters not yet opened in the notebook', () => {
    const letters = [w('m'), w('a'), w('l')]
    expect(unseenLetters(letters, ['m'])).toEqual(['a', 'l'])
    expect(unseenLetters(letters, ['m', 'a', 'l'])).toEqual([])
  })
  it('round-trips, merges and survives corrupt or throwing storage', () => {
    const s = fakeStorage()
    expect(loadSeenLetters(s)).toEqual([])
    markLettersSeen(['m'], s)
    markLettersSeen(['a', 'm'], s)
    expect(loadSeenLetters(s)).toEqual(['m', 'a'])
    expect(loadSeenLetters(fakeStorage({ 'cursiva.letters-seen.v1': '{oops' }))).toEqual([])
    const boom = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') } }
    expect(loadSeenLetters(boom)).toEqual([])
    expect(() => markLettersSeen(['m'], boom)).not.toThrow()
    expect(() => markLettersSeen(['m'], null)).not.toThrow()
  })
})

describe('strokeBox', () => {
  it('frames the ink with a margin and scales the pen with the letter', () => {
    const small = strokeBox(w('a'))
    const big: Writing = { key: 'a', strokes: [[[0, 0], [500, 600]]] }
    const [x, y, bw, bh] = small.viewBox.split(' ').map(Number)
    expect(x).toBeLessThan(10)
    expect(y).toBeLessThan(20)
    expect(bw).toBeGreaterThan(100)
    expect(bh).toBeGreaterThan(60)
    expect(strokeBox(big).strokeWidth).toBeGreaterThan(small.strokeWidth)
  })
})
