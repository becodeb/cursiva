import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import RescueBoundary, { RESCUE_LINE, RETRY_WINDOW_MS, RescueScreen, rescueAction } from './RescueBoundary'

describe('the rescue screen', () => {
  it('says one line, can say it aloud, and has one way on', () => {
    const html = renderToStaticMarkup(<RescueScreen onGo={vi.fn()} />)
    expect(html).toContain(RESCUE_LINE)
    expect(html).toContain('aria-label="Seguir"')
  })

  it('goes on in place first, and opens the app again if that did not help', () => {
    expect(rescueAction(null, 1000)).toBe('continue')
    expect(rescueAction(1000, 1000 + RETRY_WINDOW_MS - 1)).toBe('reload')
    expect(rescueAction(1000, 1000 + RETRY_WINDOW_MS)).toBe('continue')
  })

  it('stays out of the way while nothing is broken', () => {
    expect(renderToStaticMarkup(<RescueBoundary>{(n) => <p>{n}</p>}</RescueBoundary>)).toBe('<p>0</p>')
  })
})
