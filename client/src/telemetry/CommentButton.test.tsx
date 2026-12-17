import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import CommentButton, { MAX_COMMENT_CHARS, commentData } from './CommentButton'
import { getLogContext, rememberAttempt, recentAttempts, resetLogContext, setLogContext, RECENT_ATTEMPTS_KEPT } from './context'
import type { AttemptSummary } from './events'

const summary = (n: number, levelId = 'l1'): AttemptSummary => ({
  levelId,
  approved: n % 2 === 0,
  failedPillar: null,
  accuracy: n,
  fluency: 80,
  directionOk: true,
  wrongDirection: false,
  extraLifts: 0,
  backAndForth: false,
  durationMs: 1000,
  spineRejection: null,
})

describe('CommentButton', () => {
  it('renders nothing for a child', () => {
    expect(renderToString(<CommentButton teacher={false} />)).toBe('')
  })

  it('renders nothing by default outside a browser (no teacher flag can exist)', () => {
    expect(renderToString(<CommentButton />)).toBe('')
  })

  it('renders the floating button in teacher mode, with the dialog closed', () => {
    const html = renderToString(<CommentButton teacher />)
    expect(html).toContain('data-comment-button')
    expect(html).toContain('Comentar')
    expect(html).not.toContain('data-comment-dialog')
  })
})

describe('commentData', () => {
  it('carries the text, where she was and at most the last 5 attempts', () => {
    resetLogContext()
    setLogContext({ screen: 'level', levelId: 'l1', adventure: 'duck', sector: 'estanque' })
    for (let i = 0; i < 8; i++) rememberAttempt(summary(i))
    rememberAttempt(summary(99, 'other'))
    const ctx = getLogContext()
    const data = commentData('  se traba  ', ctx, recentAttempts(ctx.levelId))
    expect(data).toMatchObject({ text: 'se traba', screen: 'level', levelId: 'l1', adventure: 'duck', sector: 'estanque' })
    expect(data.lastAttempts).toHaveLength(RECENT_ATTEMPTS_KEPT)
    expect(data.lastAttempts.map((a) => a.accuracy)).toEqual([3, 4, 5, 6, 7])
  })

  it('caps very long text', () => {
    const data = commentData('x'.repeat(MAX_COMMENT_CHARS + 50), getLogContext(), [])
    expect(data.text).toHaveLength(MAX_COMMENT_CHARS)
  })
})
