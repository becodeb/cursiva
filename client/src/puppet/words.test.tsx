import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CLUE_ART } from '../detective/assets'
import CaptionedArt from '../detective/CaptionedArt'
import { ArtImg } from './ArtFigure'
import { markReach, markSizeIn, paperMarkFor } from './marks'
import { paperPropFor } from './props'
import { WORD_PICTURE_ART } from './words'

describe('the picture of each word', () => {
  it.each(Object.entries(WORD_PICTURE_ART))('%s is paper: whole on its sheet, no picture file, no url(#)', (_, art) => {
    const scene = paperPropFor(art)!
    for (const piece of scene.layers.flatMap((l) => l.pieces)) {
      expect(piece.left).toBeGreaterThanOrEqual(-6.01)
      expect(piece.right).toBeLessThanOrEqual(206.01)
      expect(piece.top).toBeGreaterThanOrEqual(-6.01)
      expect(piece.bottom).toBeLessThanOrEqual(206.01)
    }
    const html = renderToString(<ArtImg art={art} />)
    expect(html).not.toContain('<img')
    expect(html).not.toContain('url(#')
  })
})

describe('a clue mark alone in a speech bubble', () => {
  it.each(Object.entries(CLUE_ART).filter(([, pair]) => paperMarkFor(pair.art.earned)))('%s shows whole, nothing cut off', (_, pair) => {
    const art = pair.art.earned
    const mark = paperMarkFor(art)!
    const height = 76
    const width = (height * art.w) / art.h
    const size = markSizeIn(mark, width, height)
    const [rx, ry] = markReach(mark)
    expect(2 * rx * mark.scale * size).toBeLessThanOrEqual(width + 0.01)
    expect(2 * ry * mark.scale * size).toBeLessThanOrEqual(height + 0.01)
    const k = Number(/scale\(([\d.]+)/.exec(renderToString(<CaptionedArt art={art} label="x" size={height} />))![1])
    expect(k).toBeCloseTo(size * mark.scale, 2)
  })
})
