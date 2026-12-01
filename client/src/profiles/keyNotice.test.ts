import { describe, expect, it } from 'vitest'
import { KEY_LINE, KEY_MISSING_LINE, KEY_OFFLINE_LINE, keyNoticeView, noticeAfterLookup } from './keyNotice'

describe('key notice', () => {
  it('no notice: the normal prompt, no cue, no shake', () => {
    expect(keyNoticeView(null)).toEqual({ line: KEY_LINE, cue: null, shake: false })
  })
  it('a key that does not exist shakes the slots and shows the shrug', () => {
    expect(keyNoticeView('missing')).toEqual({ line: KEY_MISSING_LINE, cue: 'shrug', shake: true })
  })
  it('an unreachable server shows the no-signal picture and does not shake', () => {
    expect(keyNoticeView('offline')).toEqual({ line: KEY_OFFLINE_LINE, cue: 'nosignal', shake: false })
  })
  it('the two cases never share a cue or a spoken line', () => {
    const a = keyNoticeView('missing')
    const b = keyNoticeView('offline')
    expect(a.cue).not.toBe(b.cue)
    expect(a.line).not.toBe(b.line)
  })
  it('a lookup that threw counts as unreachable; a status passes through; success is no notice', () => {
    expect(noticeAfterLookup(null, true)).toBe('offline')
    expect(noticeAfterLookup('missing', false)).toBe('missing')
    expect(noticeAfterLookup('offline', false)).toBe('offline')
    expect(noticeAfterLookup(null, false)).toBe(null)
    expect(noticeAfterLookup(undefined, false)).toBe(null)
  })
})
