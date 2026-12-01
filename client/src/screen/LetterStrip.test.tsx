// The letters in sight (kids-ready T5), under renderToString: wordless, own stroke, new ones grow.
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { auditCaptions } from '../detective/captionAudit'
import type { Writing } from '../zoo/notebookWriting'
import DetectiveNotebook from './DetectiveNotebook'
import LetterStrip from './LetterStrip'
import NotebookKeepsake from './NotebookKeepsake'
import { getLevel } from '../levels/catalog'

const stroke = (dx: number): [number, number][] => Array.from({ length: 12 }, (_, i): [number, number] => [dx + i * 8, 300 + Math.sin(i / 2) * 40])
const letter = (key: string, at: number, dx = 0): Writing => ({ key, strokes: [stroke(dx)], at })

describe('LetterStrip', () => {
  it('draws one chip per letter with the child\'s own path, and nothing when there are none', () => {
    const html = renderToString(<LetterStrip letters={[letter('m', 1), letter('a', 2, 40)]} />)
    expect(html.match(/data-cv-letter="/g)).toHaveLength(2)
    expect(html).toContain('data-cv-letter-strip="ma"')
    expect(html).toContain('<path')
    expect(renderToString(<LetterStrip letters={[]} />)).toBe('')
  })

  it('only fresh letters carry the grow class, delayed when asked', () => {
    const html = renderToString(<LetterStrip letters={[letter('m', 1), letter('a', 2)]} fresh={['a']} delay={3.1} />)
    expect(html.match(/cv-letter-chip--new/g)).toHaveLength(1)
    expect(html).toContain('--cv-letter-delay:3.1s')
  })
})

describe('letters in the notebook and the keepsake', () => {
  it('the notebook\'s first page shows the strip, and no strip without letters', () => {
    const withLetters = renderToString(<DetectiveNotebook records={{}} onClose={() => {}} writings={[letter('m', 1), letter('o', 2)]} freshLetters={['o']} />)
    expect(withLetters).toContain('data-cv-letter-strip="mo"')
    expect(withLetters).toContain('class="cv-letter-chip cv-letter-chip--new"')
    expect(auditCaptions(withLetters.replace(/<style>[\s\S]*?<\/style>/g, '')).uncaptioned).toEqual([])
    expect(renderToString(<DetectiveNotebook records={{}} onClose={() => {}} writings={[]} />)).not.toContain('data-cv-letter-strip')
  })

  it('a words-only notebook does not pretend to hold letters', () => {
    const word: Writing = { key: 'mano', strokes: [stroke(0)] }
    expect(renderToString(<DetectiveNotebook records={{}} onClose={() => {}} writings={[word]} />)).not.toContain('data-cv-letter-strip')
  })

  it('the closing of a letter grows that letter into the strip', () => {
    const m = letter('m', 1)
    const html = renderToString(<NotebookKeepsake level={getLevel('m-memoria')} onDone={() => {}} writing={m} />)
    expect(html).toContain('data-cv-letter-strip="m"')
    expect(html).toContain('class="cv-letter-chip cv-letter-chip--new"')
  })

  it('the closing page never nests a button in a button (the HTML parser would tear it apart)', () => {
    const html = renderToString(<NotebookKeepsake level={getLevel('m-memoria')} onDone={() => {}} writing={letter('m', 1)} />)
    expect(html).not.toMatch(/<button[^>]*>(?:(?!<\/button>)[\s\S])*<button/)
  })

  it('the closing of a word does not grow a letter', () => {
    const html = renderToString(<NotebookKeepsake level={getLevel('palabra-mano')} onDone={() => {}} writing={{ key: 'mano', strokes: [stroke(0)] }} />)
    expect(html).not.toContain('class="cv-letter-chip cv-letter-chip--new"')
  })
})
