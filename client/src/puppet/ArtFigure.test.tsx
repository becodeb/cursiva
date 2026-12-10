import { isValidElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ANIMAL_ART, ANIMAL_SILHOUETTE_ART, ZOO_ANIMAL_SILHOUETTE_ART, CLUE_ART, OCTOPUS_ART, OCTOPUS_EMPTY_HANDED_ART, PULPITO_POSE_ART, SIGN_ART, ZOO_ANIMAL_ART, ZOO_OCTOPUS_BACKPACK_ART } from '../detective/assets'
import { stageSpeechTarget } from '../screen/pulpitoStance'
import { ArtImg, ArtInSvg, lineupArt, LINEUP_SILHOUETTE, puppetFigureFor, puppetSilhouetteFor, standingFigure } from './ArtFigure'
import { silhouetteAspect } from './silhouette'
import { puppetView } from './characters'

const BOX = { x: 10, y: 20, width: 80, height: 100 }

describe('the seam', () => {
  it('names a puppet for the cast, and nothing for a prop or a silhouette', () => {
    expect(puppetFigureFor(ZOO_ANIMAL_ART.pato)?.name).toBe('pato')
    for (const art of [OCTOPUS_ART, OCTOPUS_EMPTY_HANDED_ART, ZOO_OCTOPUS_BACKPACK_ART, ...Object.values(PULPITO_POSE_ART)]) {
      expect(puppetFigureFor(art)?.name, art.href).toBe('pulpo')
    }
    expect(puppetFigureFor(SIGN_ART.fish)).toBeUndefined()
    // The deduction's "who is it?" stays a silhouette until it is answered.
    for (const art of Object.values(ANIMAL_SILHOUETTE_ART)) expect(puppetFigureFor(art!), art!.href).toBeUndefined()
  })

  it('only the drawing that holds the lens gets the lens', () => {
    expect(puppetFigureFor(OCTOPUS_ART)?.accessories?.lens).toBe(true)
    expect(puppetFigureFor(OCTOPUS_EMPTY_HANDED_ART)?.accessories?.lens).toBeFalsy()
    expect(puppetFigureFor(PULPITO_POSE_ART.cheers)?.accessories?.lens).toBeFalsy()
  })

  it('renders the PNG when there is neither a puppet nor paper, in both worlds', () => {
    const noPaper = { href: '/art/no-paper-for-this.png', w: 100, h: 100 }
    const img = renderToString(<ArtImg art={noPaper} className="x" />)
    expect(img).toContain(`src="${noPaper.href}"`)
    const image = renderToString(<svg><ArtInSvg art={noPaper} box={BOX} /></svg>)
    expect(image).toContain(`href="${noPaper.href}"`)
    expect(image).toContain('width="80"')
    expect(image).not.toContain('data-puppet')
  })

  it('renders the puppet when there is one, and no request for the PNG', () => {
    const svg = renderToString(<ArtImg art={ANIMAL_ART.pato} className="x" />)
    expect(svg).toContain('data-puppet="pato"')
    expect(svg).toContain('class="cv-puppet x"')
    expect(svg).not.toContain('src=')
    const embedded = renderToString(<svg><ArtInSvg art={ANIMAL_ART.pato} box={BOX} /></svg>)
    expect(embedded).toContain('data-puppet="pato"')
    expect(embedded).not.toContain('<image')
  })

  it('a puppet fills the very aspect of the PNG it replaces', () => {
    for (const art of [ANIMAL_ART.pato, OCTOPUS_ART, PULPITO_POSE_ART.points]) {
      const name = puppetFigureFor(art)!.name
      const view = puppetView(name, art.w / art.h)
      expect(view.w / view.h, art.href).toBeCloseTo(art.w / art.h, 6)
    }
  })
})

describe('standingFigure, for the trace canvas', () => {
  it('stays still: nothing moves on a trace screen unless the finger causes it', () => {
    const node = standingFigure(OCTOPUS_ART)!(BOX)
    expect(isValidElement(node)).toBe(true)
    expect((node as { props: { still: boolean } }).props.still).toBe(true)
  })

  it('leaves the canvas its <image> for a picture with no puppet', () => {
    expect(standingFigure(SIGN_ART.fish)).toBeUndefined()
  })

  it('keeps one function per picture across renders', () => {
    expect(standingFigure(OCTOPUS_ART)).toBe(standingFigure(OCTOPUS_ART))
  })
})

describe('the speech bubble on the puppet', () => {
  it('the intro tail lands to the right of the cap brim, on empty air', () => {
    const art = PULPITO_POSE_ART.points
    const box = { x: 0, y: 0, w: art.w, h: art.h }
    const target = stageSpeechTarget(art, box, 'left')!
    const view = puppetView('pulpo', art.w / art.h)
    const x = view.x + (target.x / box.w) * view.w
    const y = view.y + (target.y / box.h) * view.h
    // In the drawing the brim ends at x 296, the head at x 284, and the highest
    // arm on that side starts below y 180.
    expect(x).toBeGreaterThan(296)
    expect(y).toBeLessThan(180)
  })
})

describe('the line-up silhouettes are the puppets own', () => {
  const flats = [...Object.entries(ANIMAL_SILHOUETTE_ART), ...Object.entries(ZOO_ANIMAL_SILHOUETTE_ART)].filter(([, art]) => art)

  it('every silhouette picture of the registry has a puppet that is the same animal', () => {
    for (const [id, art] of flats) {
      const figure = puppetSilhouetteFor(art!)
      expect(figure, `${id}: ${art!.href}`).toBeDefined()
      expect(figure!.name, id).toBe(puppetFigureFor(ZOO_ANIMAL_ART[id as keyof typeof ZOO_ANIMAL_ART])!.name)
    }
  })

  it('draws no PNG: one flat colour, no shadow, standing in the box it is given', () => {
    for (const [id, art] of flats) {
      const html = renderToString(<svg><ArtInSvg art={lineupArt(art!)} box={BOX} /></svg>)
      expect(html, id).toContain('data-puppet')
      expect(html, id).not.toContain('<image')
      expect(html, id).toContain(`data-art="${art!.href}"`)
      // Every painted colour is the one ink: no face, no body colour showing through.
      const fills = [...html.matchAll(/(?:fill|stroke):\s*(#[0-9a-f]{3,8}|rgb[^;"]*)/gi)].map((m) => m[1].toLowerCase())
      expect(new Set(fills.filter((f) => f !== 'none')), id).toEqual(new Set([LINEUP_SILHOUETTE]))
    }
  })

  it('is boxed to what the puppet paints, so each animal fills its own card', () => {
    for (const [id, art] of flats) {
      const boxed = lineupArt(art!)
      const figure = puppetSilhouetteFor(art!)!
      expect(boxed.w / boxed.h, id).toBeCloseTo(silhouetteAspect(figure.name, figure.state), 2)
      expect(boxed.href).toBe(art!.href)
    }
  })

  it('leaves a picture that is not a silhouette as it was', () => {
    expect(lineupArt(ANIMAL_ART.pato)).toBe(ANIMAL_ART.pato)
  })

  it('a mark takes its ground only when asked, and only a print or a tuft has one', () => {
    const grounded = (kind: keyof typeof CLUE_ART, ground: boolean) =>
      renderToString(<svg><ArtInSvg art={CLUE_ART[kind].art.earned} box={BOX} ground={ground} /></svg>)
    for (const kind of ['webfoot', 'footprint', 'handprint', 'hedgehogPrint', 'turtlePrint', 'wool'] as const) {
      expect(grounded(kind, true), kind).toContain('data-ground')
      expect(grounded(kind, false), kind).not.toContain('data-ground')
    }
    for (const kind of ['puddle', 'seeds', 'duckFeather', 'scale', 'feather', 'corn'] as const) {
      expect(grounded(kind, true), kind).not.toContain('data-ground')
    }
  })
})
