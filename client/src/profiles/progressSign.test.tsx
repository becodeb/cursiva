// The progress sign on a picker card (kids-ready T5).
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EMPTY_RECORD } from '../game/types'
import { hasSign, NO_PROGRESS, progressSign } from './progressSign'
import ProfileGate from './ProfileGate'
import { addProfile } from './registry'
import { ProfilePicker } from './screens'
import { prefixedStorage, PER_CHILD_KEYS, type StorageLike } from './storage'

class Mem implements StorageLike {
  readonly map = new Map<string, string>()
  getItem(k: string) {
    return this.map.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.map.set(k, v)
  }
  removeItem(k: string) {
    this.map.delete(k)
  }
}

const filed = { ...EMPTY_RECORD, attempts: 1, approvals: 1 }
const noop = () => undefined
const stroke = [[10, 20], [60, 80], [110, 20]]

function childWith(raw: Mem, levels: readonly string[], letters: readonly string[]) {
  const { profile } = addProfile(raw, { animal: 'pato', colour: 'verde' })
  const store = prefixedStorage(raw, profile.id)
  store.setItem(PER_CHILD_KEYS.levels, JSON.stringify(Object.fromEntries(levels.map((id) => [id, filed]))))
  store.setItem(PER_CHILD_KEYS.writings, JSON.stringify(Object.fromEntries(letters.map((k, i) => [k, { key: k, strokes: [stroke], at: i + 1 }]))))
  return profile
}

describe('progressSign', () => {
  it('a new child has nothing to show', () => {
    const raw = new Mem()
    const { profile } = addProfile(raw, { animal: 'gato', colour: 'azul' })
    expect(progressSign(raw, profile.id)).toBe(NO_PROGRESS)
    expect(hasSign(NO_PROGRESS)).toBe(false)
  })

  it('counts the animals rescued and the letters written, per child', () => {
    const raw = new Mem()
    const rich = childWith(raw, ['duck-trail1', 'duck-trail2', 'duck-trail3', 'duck-trail4'], ['m', 'a', 'mano'])
    const other = addProfile(raw, { animal: 'gato', colour: 'azul' }).profile
    const sign = progressSign(raw, rich.id)
    expect(sign.animals).toContain('pato')
    expect(sign.letters.map((w) => w.key)).toEqual(['m', 'a'])
    expect(progressSign(raw, other.id)).toBe(NO_PROGRESS)
  })

  it('grows as the child plays', () => {
    const raw = new Mem()
    const one = childWith(raw, [], ['m'])
    const before = progressSign(raw, one.id).letters.length
    prefixedStorage(raw, one.id).setItem(PER_CHILD_KEYS.writings, JSON.stringify({ m: { key: 'm', strokes: [stroke], at: 1 }, a: { key: 'a', strokes: [stroke], at: 2 } }))
    expect(progressSign(raw, one.id).letters.length).toBe(before + 1)
  })

  it('never throws on corrupt storage', () => {
    const raw = new Mem()
    const { profile } = addProfile(raw, { animal: 'gato', colour: 'azul' })
    const store = prefixedStorage(raw, profile.id)
    store.setItem(PER_CHILD_KEYS.levels, '{nope')
    store.setItem(PER_CHILD_KEYS.writings, '[1,2')
    expect(progressSign(raw, profile.id)).toBe(NO_PROGRESS)
    const boom: StorageLike = { getItem: () => { throw new Error('x') }, setItem: () => undefined }
    expect(progressSign(boom, 'abc')).toBe(NO_PROGRESS)
  })
})

describe('picker cards', () => {
  it('a card with progress carries wordless icons; one without keeps just the face', () => {
    const raw = new Mem()
    const a = childWith(raw, ['duck-trail1', 'duck-trail2', 'duck-trail3', 'duck-trail4'], ['m'])
    const b = addProfile(raw, { animal: 'gato', colour: 'azul' }).profile
    const progress = { [a.id]: progressSign(raw, a.id), [b.id]: progressSign(raw, b.id) }
    const html = renderToString(<ProfilePicker profiles={[a, b]} progress={progress} onPick={noop} onNew={noop} onKey={noop} />)
    expect(html.match(/cv-pick-sign"/g)).toHaveLength(1)
    expect(html).toContain('cv-pick cv-pick--sign')
    expect(html).toContain('data-progress-letters="1"')
    expect(html).not.toMatch(/data-progress-animals="0"/)
  })

  it('the gate passes each profile its own progress', () => {
    const raw = new Mem()
    childWith(raw, ['duck-trail1', 'duck-trail2', 'duck-trail3', 'duck-trail4'], ['m', 'a'])
    addProfile(raw, { animal: 'gato', colour: 'azul' })
    const html = renderToString(<ProfileGate storage={raw}>{() => null}</ProfileGate>)
    expect(html.match(/cv-pick-sign"/g)).toHaveLength(1)
    expect(html).toContain('data-progress-letters="2"')
  })
})
