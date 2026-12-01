import { describe, expect, it } from 'vitest'
import { PER_CHILD_KEY_LIST, wipeProfileStorage, prefixedStorage, type StorageLike } from '../profiles/storage'
import { hasSeenPrologue, markPrologueSeen } from './prologueSeen'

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

describe('prologueSeen', () => {
  it('is unseen until marked, then seen', () => {
    const s = new Mem()
    expect(hasSeenPrologue(s)).toBe(false)
    markPrologueSeen(s)
    expect(hasSeenPrologue(s)).toBe(true)
  })
  it('is per child: another profile on the same device still gets its first time', () => {
    const raw = new Mem()
    markPrologueSeen(prefixedStorage(raw, 'a'))
    expect(hasSeenPrologue(prefixedStorage(raw, 'a'))).toBe(true)
    expect(hasSeenPrologue(prefixedStorage(raw, 'b'))).toBe(false)
  })
  it('is wiped with the profile', () => {
    const raw = new Mem()
    markPrologueSeen(prefixedStorage(raw, 'a'))
    expect(PER_CHILD_KEY_LIST).toContain('cursiva.prologue-seen.v1')
    wipeProfileStorage(raw, 'a')
    expect(hasSeenPrologue(prefixedStorage(raw, 'a'))).toBe(false)
  })
  it('never throws on a broken storage', () => {
    const bad: StorageLike = {
      getItem() {
        throw new Error('x')
      },
      setItem() {
        throw new Error('x')
      },
    }
    expect(hasSeenPrologue(bad)).toBe(false)
    expect(() => markPrologueSeen(bad)).not.toThrow()
  })
})
