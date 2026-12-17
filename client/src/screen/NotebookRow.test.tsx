import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { buildLevelTarget } from '../levels/buildLevel'
import { getLevel } from '../levels/catalog'
import { LETTER_LEVELS } from '../levels/notebookLevels'
import { EMPTY_RECORD } from '../game/types'
import { LevelScreen, levelForSlot } from './NotebookRow'

const noop = () => {}
const html = (id: string) =>
  renderToString(<LevelScreen level={getLevel(id)} record={EMPTY_RECORD} onAttempt={noop} onNext={noop} onBack={noop} />)

describe('a row of three letters', () => {
  const rows = LETTER_LEVELS.filter((l) => l.notebook?.repeat)

  it('lays the three slots left to right inside one sheet, with room between letters', () => {
    expect(rows.length).toBeGreaterThan(0)
    for (const level of rows) {
      const slots = [0, 1, 2].map((i) => buildLevelTarget(levelForSlot(level, i)))
      const xs = slots.map((t) => t.polyline.map((p) => p.x))
      for (let i = 1; i < 3; i++) {
        expect(Math.min(...xs[i]), `${level.id} slot ${i}`).toBeGreaterThan(Math.max(...xs[i - 1]))
      }
      for (const t of slots) {
        expect(Math.min(...t.polyline.map((p) => p.x)), level.id).toBeGreaterThan(40)
        expect(Math.max(...t.polyline.map((p) => p.x)), level.id).toBeLessThan(t.viewBoxWidth - 40)
        expect(t.viewBoxWidth, level.id).toBe(slots[0].viewBoxWidth)
      }
    }
  })

  it('shows the demo and the level\'s own line only on the first slot', () => {
    const level = getLevel('o-calco')
    expect(levelForSlot(level, 0)).toEqual(level)
    for (const slot of [1, 2]) {
      const next = levelForSlot(level, slot)
      expect(next.demo).toBe(false)
      expect(next.hint).not.toBe(level.hint)
      expect(next.id).toBe(level.id)
    }
  })

  it('draws the progress chips on a row, and on nothing else', () => {
    const row = html('o-calco')
    expect(row).toContain('data-cv-row-dots')
    expect(row.match(/data-cv-row-dot="/g)).toHaveLength(3)
    expect(row).toContain('data-cv-row-dot="current"')
    for (const id of ['o-copia', 'o-memoria', 'palabra-no']) expect(html(id), id).not.toContain('data-cv-row-dots')
  })

  it('leaves the single-writing levels as they were', () => {
    for (const id of ['o-copia', 'o-memoria', 'palabra-mano']) expect(levelForSlot(getLevel(id), 1)).toBe(getLevel(id))
  })
})
