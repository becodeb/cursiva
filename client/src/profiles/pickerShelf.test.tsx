// The picker keeps every child's card in the same place when another child is added.
// No DOM here: the layout rules are CSS and markup, so the guard reads both.
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PROFILE_ANIMALS } from './animals'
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

describe('picker shelf (a child keeps their place)', () => {
  it('puts each child in the same cell whatever the count', () => {
    const twelve = cells(render(12))
    for (const n of [1, 2, 3, 7]) {
      const some = cells(render(n))
      expect(some.slice(0, n)).toEqual(twelve.slice(0, n))
      expect(some.slice(n).every((c) => c === 'free')).toBe(true)
    }
  })

  it('always holds every place, so the block never changes size', () => {
    for (const n of [0, 1, 5, MAX_PROFILES]) expect(cells(render(n))).toHaveLength(MAX_PROFILES)
  })

  it('keeps "new" and "key" outside the shelf, in a row of their own', () => {
    const html = render(3)
    const shelf = html.slice(html.indexOf('cv-prof-shelf'), html.indexOf('cv-prof-actions'))
    expect(shelf).not.toContain('data-action=')
    expect(html.slice(html.indexOf('cv-prof-actions'))).toContain('data-action="new"')
    expect(html.slice(html.indexOf('cv-prof-actions'))).toContain('data-action="key"')
  })

  it('lays the shelf out as a fixed-column grid, never a wrapping centred row', () => {
    const rule = PROFILE_CSS.match(/\.cv-prof-shelf \{[^}]*\}/)?.[0] ?? ''
    expect(rule).toContain('display: grid')
    expect(rule).toContain('repeat(var(--cols), var(--cv-card))')
    expect(rule).not.toContain('flex-wrap')
  })
})
