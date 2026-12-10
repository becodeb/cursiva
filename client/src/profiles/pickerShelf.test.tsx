// The picker keeps every child's card in the same place when another child is added.
// No DOM here: the layout rules are CSS and markup, so the guard reads both.
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PROFILE_ANIMALS } from './animals'
import { pickerLayout, ROOMY_MAX } from './pickerLayout'
import { PROFILE_CSS } from './ProfileUi'
import { MAX_PROFILES, type Profile } from './registry'
import { ProfilePicker } from './screens'

const noop = () => undefined

function make(n: number): Profile[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `kid${i}abcdef`,
    animal: PROFILE_ANIMALS[i % PROFILE_ANIMALS.length],
    colour: 'azul' as const,
    key: [0, 1, 2, 3, i % 16],
    origin: null,
    syncedAt: null,
    createdAt: i,
  }))
}

const render = (n: number) => renderToString(<ProfilePicker profiles={make(n)} onPick={noop} onNew={noop} onKey={noop} />)

/** The shelf's cells in order, as `id` for a card and `free` for an empty place. */
function cells(html: string): string[] {
  const shelf = html.slice(html.indexOf('cv-prof-shelf'), html.indexOf('cv-prof-actions'))
  return [...shelf.matchAll(/data-profile="([^"]+)"|data-free-slot=""/g)].map((m) => m[1] ?? 'free')
}

describe('pickerLayout (which picker a household gets)', () => {
  it('gives one to three children the large centred row and four or more the shelf', () => {
    expect([0, 1, 2, 3].map(pickerLayout)).toEqual(['roomy', 'roomy', 'roomy', 'roomy'])
    expect([4, 5, 12, 13].map(pickerLayout)).toEqual(['shelf', 'shelf', 'shelf', 'shelf'])
    expect(ROOMY_MAX).toBe(3)
  })

  it('renders cards, "new" and "key" in one row, with no shelf, up to three children', () => {
    for (const n of [1, 2, 3]) {
      const html = render(n)
      expect(html).toContain('data-picker-layout="roomy"')
      expect(html).not.toContain('cv-prof-shelf')
      expect(html).not.toContain('data-free-slot')
      const row = html.slice(html.indexOf('cv-prof-grid'))
      expect(row).toContain('data-action="new"')
      expect(row).toContain('data-action="key"')
    }
  })
})

describe('picker shelf (a child keeps their place, four children or more)', () => {
  it('puts each child in the same cell whatever the count', () => {
    const twelve = cells(render(12))
    for (const n of [4, 5, 7]) {
      const some = cells(render(n))
      expect(some.slice(0, n)).toEqual(twelve.slice(0, n))
      expect(some.slice(n).every((c) => c === 'free')).toBe(true)
    }
  })

  it('holds every place up to the maximum, then only grows after the last one', () => {
    for (const n of [4, 8, MAX_PROFILES]) expect(cells(render(n))).toHaveLength(MAX_PROFILES)
    const more = cells(render(MAX_PROFILES + 1))
    expect(more).toHaveLength(MAX_PROFILES + 1)
    expect(more.slice(0, MAX_PROFILES)).toEqual(cells(render(MAX_PROFILES)))
  })

  it('keeps "new" and "key" outside the shelf, in a row of their own', () => {
    const html = render(5)
    const shelf = html.slice(html.indexOf('cv-prof-shelf'), html.indexOf('cv-prof-actions'))
    expect(shelf).not.toContain('data-action=')
    expect(html.slice(html.indexOf('cv-prof-actions'))).toContain('data-action="new"')
    expect(html.slice(html.indexOf('cv-prof-actions'))).toContain('data-action="key"')
  })

  it('lays the shelf out as a top-anchored fixed-column grid, never a wrapping centred row', () => {
    const rule = PROFILE_CSS.match(/\.cv-prof-shelf \{[^}]*\}/)?.[0] ?? ''
    expect(rule).toContain('display: grid')
    expect(rule).toContain('repeat(var(--cols), var(--cv-card))')
    expect(rule).not.toContain('flex-wrap')
    // A flex column would squeeze the grid once the body overflows (13 children): it must not shrink.
    expect(rule).toContain('flex: none')
    expect(PROFILE_CSS.match(/\.cv-prof-body--shelf \{[^}]*\}/)?.[0]).toContain('justify-content: flex-start')
  })
})
