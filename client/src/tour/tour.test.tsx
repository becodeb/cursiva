import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { getLevel } from '../levels/catalog'
import { practiceLevel } from '../levels/practice'
import { STORY, currentPage, pageDue, storyJustFinished } from '../zoo/practicePath'
import { nextJourneyStep } from '../zoo/journey'
import { asText, byStop, loadPlace, mergeComments, savePlace, sendComments, type KeptComment } from './comments'
import { tourRoute } from './route'
import { TOUR_STOPS, levelsBefore, recordsAt, skippedLine, tourStop } from './stops'
import Tour from './Tour'

const CODE = 'prueba-abc12345'
const comment = (over: Partial<KeptComment>): KeptComment => ({
  id: 'aaaaaaaaaaaa', stop: 'historia', verdict: null, text: 'x', at: '2026-12-27T10:00:00.000Z', levelId: null, attempts: 0, approved: 0, ...over,
})

describe('the links of the tour', () => {
  it('opens the tour, its comments, or one stop', () => {
    expect(tourRoute(`?recorrido=${CODE}`)).toEqual({ at: 'tour', code: CODE, reading: false })
    expect(tourRoute(`?recorrido=${CODE}&comentarios`)).toEqual({ at: 'tour', code: CODE, reading: true })
    expect(tourRoute('?parada=letra-m')).toEqual({ at: 'stop', stopId: 'letra-m' })
  })
  it('leaves a child alone', () => {
    for (const search of ['', '?nivel=glass1', '?docente=pulpito', '?dev']) expect(tourRoute(search)).toBeNull()
  })
  it('says so when the link was cut', () => {
    expect(tourRoute('?recorrido=ab')).toEqual({ at: 'tour', code: null, reading: false })
    expect(renderToString(<Tour code={null} reading={false} />)).toContain('Al link le falta una parte')
  })
})

describe('the stops', () => {
  it('are each a real place of the app, in the order a child meets them', () => {
    expect(new Set(TOUR_STOPS.map((s) => s.id)).size).toBe(TOUR_STOPS.length)
    const order = TOUR_STOPS.map((s) => (s.before === null ? STORY.length : STORY.indexOf(s.before)))
    expect(order).not.toContain(-1)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    for (const stop of TOUR_STOPS) {
      if (stop.start.at !== 'game' || stop.start.initial?.view !== 'play') continue
      const { levelId } = stop.start.initial
      expect((practiceLevel(levelId) ?? getLevel(levelId)).id, stop.id).toBe(levelId)
      for (const id of stop.start.page?.levelIds ?? []) expect((practiceLevel(id) ?? getLevel(id)).id).toBe(id)
    }
  })
  it('find the child exactly there: the story goes on from the level of the stop', () => {
    for (const stop of TOUR_STOPS) {
      const records = recordsAt(stop)
      expect(STORY.find((id) => (records[id]?.approvals ?? 0) < 1) ?? null, stop.id).toBe(stop.before)
      if (stop.before !== null && stop.pages === undefined) expect(pageDue(records), stop.id).toBeNull()
    }
  })
  it('offers a page of the notebook on the map, and the party at the end', () => {
    const page = pageDue(recordsAt(tourStop('cuaderno')!))
    expect(page?.number).toBe(1)
    const end = recordsAt(tourStop('final')!)
    expect(nextJourneyStep(end)).toBeNull()
    expect(storyJustFinished(end)).toBe(true)
    expect(currentPage(end).levelIds.length).toBeGreaterThan(1)
  })
  it('tells how much was skipped', () => {
    expect(skippedLine(tourStop('vidrio')!)).toBeNull()
    expect(skippedLine(tourStop('charcos')!)).toBe('En la app completa, el chico llega acá después de 4 juegos.')
    expect(skippedLine(tourStop('palabra-mano')!)).toMatch(/después de \d+ juegos, 5 letras y \d+ páginas del cuaderno\.$/)
    expect(levelsBefore(tourStop('final')!)).toBe(STORY)
  })
})

describe('the comments', () => {
  it('survive on the device, and a broken copy is an empty one', () => {
    const map = new Map<string, string>()
    const storage = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) }
    const place = { comments: [comment({ pending: true })], stop: 'vidrio' }
    savePlace(storage, CODE, place)
    expect(loadPlace(storage, CODE)).toEqual(place)
    map.set([...map.keys()][0], '{nope')
    expect(loadPlace(storage, CODE)).toEqual({ comments: [], stop: null })
  })
  it('stop at the first that does not arrive, and never send the mark of being pending', async () => {
    const bodies: string[] = []
    const send = (async (_url: string, init: RequestInit) => {
      bodies.push(String(init.body))
      return { ok: bodies.length === 1 }
    }) as unknown as typeof fetch
    const list = ['a', 'b', 'c'].map((c) => comment({ id: c.repeat(12), pending: true }))
    expect(await sendComments(CODE, list, send)).toEqual(['a'.repeat(12)])
    expect(bodies).toHaveLength(2)
    expect(bodies[0]).not.toContain('pending')
  })
  it('are one list between the device and the server', () => {
    const mine = comment({ pending: true })
    const { pending: _p, ...sent } = mine
    const other = comment({ id: 'bbbbbbbbbbbb', at: '2026-12-27T09:00:00.000Z' })
    expect(mergeComments([mine], [sent, other])).toEqual([other, sent])
  })
  it('read in the order of the tour, also as plain text', () => {
    const list = [comment({ id: 'b'.repeat(12), stop: 'vidrio', verdict: 'ajustar', text: 'Muy largo' }), comment({ verdict: 'bien', text: '' })]
    expect(byStop(list).map((g) => g.number)).toEqual([1, 2])
    expect(asText(list)).toBe('Comentarios sobre Cursiva\n\n1. Cómo empieza\n- Está bien\n\n2. Limpiar el vidrio\n- Le ajustaría algo: Muy largo')
  })
})
