import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { GrownUpArea, LONG_PRESS_MS, startLongPress } from './GrownUp'
import ProfileGate, { bypassesPicker } from './ProfileGate'
import { addProfile } from './registry'
import { KeyEntry, ProfileCreator, ProfilePicker, ProgressSignRow } from './screens'
import type { StorageLike } from './storage'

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

const noop = () => undefined

describe('ProgressSignRow (video findings T5)', () => {
  it('draws each rescued animal as its puppet, never as the old PNG', () => {
    const html = renderToString(<ProgressSignRow sign={{ animals: ['pato', 'erizo'], letters: [] }} />)
    expect(html).toContain('cv-pick-sign-row')
    expect(html.match(/<svg/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
    expect(html).not.toMatch(/<img[^>]*\.png/)
  })
})

describe('profile screens', () => {
  it('the picker shows one big card per profile plus "new" and "key" cards', () => {
    const raw = new Mem()
    addProfile(raw, { animal: 'gato', colour: 'azul' })
    const { profiles } = addProfile(raw, { animal: 'pato', colour: 'rojo' })
    const html = renderToString(<ProfilePicker profiles={profiles} onPick={noop} onNew={noop} onKey={noop} />)
    expect(html.match(/data-profile=/g)).toHaveLength(2)
    expect(html).toContain('data-action="new"')
    expect(html).toContain('data-action="key"')
  })
  it('the picker with no profiles still offers "new" and "key"', () => {
    const html = renderToString(<ProfilePicker profiles={[]} onPick={noop} onNew={noop} onKey={noop} />)
    expect(html).not.toContain('data-profile=')
    expect(html).toContain('data-action="new"')
  })
  it('the creator offers all sixteen animals and eight colours', () => {
    const html = renderToString(<ProfileCreator initial={{ animal: 'gato', colour: 'azul' }} onDone={noop} onBack={noop} />)
    expect(html.match(/class="cv-pick"/g)).toHaveLength(16)
    expect(html.match(/cv-swatch2/g)).toHaveLength(8)
    expect(html).toContain('data-action="done"')
  })
  it('the key entry shows five empty slots and the sixteen pictures', () => {
    const html = renderToString(<KeyEntry onSubmit={async () => null} onBack={noop} />)
    expect(html.match(/cv-slot/g)).toHaveLength(5)
    expect(html.match(/cv-pick--plain/g)).toHaveLength(16)
  })
  it('the key entry renders no cue before a lookup fails', () => {
    const html = renderToString(<KeyEntry onSubmit={async () => null} onBack={noop} />)
    expect(html).not.toContain('cv-key-cue')
  })
  it('the gate starts on the picker, never on the game', () => {
    const raw = new Mem()
    addProfile(raw, { animal: 'gato', colour: 'azul' })
    const html = renderToString(
      <ProfileGate storage={raw}>{() => <div data-testid="game" />}</ProfileGate>,
    )
    expect(html).toContain('data-screen="profile-picker"')
    expect(html).not.toContain('data-testid="game"')
  })
  it('the grown-up lock shows on the picker', () => {
    const raw = new Mem()
    addProfile(raw, { animal: 'gato', colour: 'azul' })
    const html = renderToString(<ProfileGate storage={raw}>{() => null}</ProfileGate>)
    expect(html).toContain('class="cv-grown"')
  })
  it('the gate adopts legacy progress as a first profile on a device that had some', () => {
    const raw = new Mem()
    raw.setItem('cursiva.levels.v1', '{}')
    const html = renderToString(<ProfileGate storage={raw}>{() => null}</ProfileGate>)
    expect(html.match(/data-profile=/g)).toHaveLength(1)
  })
  it('review links skip the picker', () => {
    expect(bypassesPicker('?nivel=night2')).toBe(true)
    expect(bypassesPicker('?dev')).toBe(true)
    expect(bypassesPicker('')).toBe(false)
    expect(bypassesPicker('?debug=sectores')).toBe(false)
  })
})

describe('grown-up area', () => {
  it('lists each profile with its key and a delete control', () => {
    const raw = new Mem()
    const { profiles } = addProfile(raw, { animal: 'gato', colour: 'azul' })
    const html = renderToString(<GrownUpArea profiles={profiles} activeId={null} onDelete={noop} onClose={noop} />)
    expect(html).toContain('Borrar')
    expect(html.match(/<span><svg/g)).toHaveLength(5)
  })
  it('long press fires once after the delay and not at all when cancelled', () => {
    vi.useFakeTimers()
    try {
      const fired = vi.fn()
      const stop = startLongPress(fired)
      vi.advanceTimersByTime(LONG_PRESS_MS - 1)
      expect(fired).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      expect(fired).toHaveBeenCalledTimes(1)
      stop()
      const cancelled = vi.fn()
      startLongPress(cancelled)()
      vi.advanceTimersByTime(LONG_PRESS_MS * 2)
      expect(cancelled).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })
})
