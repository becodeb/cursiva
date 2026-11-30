import { describe, expect, it } from 'vitest'
import {
  TEACHER_KEY,
  applyTeacherParam,
  devModeOn,
  gateDeepLinks,
  readTeacherFlag,
  stripParam,
  teacherParam,
  type FlagStorage,
} from './teacherMode'
import { initialView } from '../screen/GameScreen'

function memoryStorage(): FlagStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  }
}

describe('teacherParam', () => {
  it('recognises the unlock code and off, nothing else', () => {
    expect(teacherParam('?docente=pulpito')).toBe('unlock')
    expect(teacherParam('?docente=off')).toBe('lock')
    expect(teacherParam('?docente=otro')).toBeNull()
    expect(teacherParam('?dev')).toBeNull()
    expect(teacherParam('')).toBeNull()
  })
})

describe('stripParam', () => {
  it('removes only the named param', () => {
    expect(stripParam('?docente=pulpito&dev', 'docente')).toBe('?dev=')
    expect(stripParam('?docente=pulpito', 'docente')).toBe('')
    expect(stripParam('', 'docente')).toBe('')
  })
})

describe('applyTeacherParam', () => {
  it('stores the flag on unlock, asks to strip, and clears it on off', () => {
    const s = memoryStorage()
    expect(applyTeacherParam('?docente=pulpito', s)).toEqual({ teacher: true, strip: true })
    expect(s.data.get(TEACHER_KEY)).toBe('1')
    expect(applyTeacherParam('', s)).toEqual({ teacher: true, strip: false })
    expect(applyTeacherParam('?docente=off', s)).toEqual({ teacher: false, strip: true })
    expect(readTeacherFlag(s)).toBe(false)
  })

  it('a wrong code changes nothing but still strips the param', () => {
    const s = memoryStorage()
    expect(applyTeacherParam('?docente=x', s)).toEqual({ teacher: false, strip: true })
    expect(s.data.size).toBe(0)
  })

  it('survives missing or throwing storage', () => {
    expect(applyTeacherParam('?docente=pulpito', null).teacher).toBe(false)
    const broken: FlagStorage = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    }
    expect(applyTeacherParam('?docente=pulpito', broken).teacher).toBe(false)
  })
})

describe('devModeOn', () => {
  it('is on in the dev build whatever the URL says', () => {
    expect(devModeOn('', false, true)).toBe(true)
  })
  it('ignores a plain ?dev in production', () => {
    expect(devModeOn('?dev', false, false)).toBe(false)
  })
  it('needs both the teacher flag and ?dev in production', () => {
    expect(devModeOn('?dev', true, false)).toBe(true)
    expect(devModeOn('', true, false)).toBe(false)
  })
})

describe('gateDeepLinks', () => {
  it('strips nivel and dev for a child in production', () => {
    expect(gateDeepLinks('?nivel=mapa&dev', false, false)).toBe('')
    expect(gateDeepLinks('?nivel=sand4&debug=sectores', false, false)).toBe('?debug=sectores')
  })
  it('keeps them for a teacher or the dev build', () => {
    expect(gateDeepLinks('?nivel=mapa&dev', true, false)).toBe('?nivel=mapa&dev')
    expect(gateDeepLinks('?nivel=mapa', false, true)).toBe('?nivel=mapa')
  })
  it('a gated link resolves to no view, so the normal game starts', () => {
    const gated = gateDeepLinks('?nivel=deduccion&dev', false, false)
    expect(initialView(gated, devModeOn(gated, false, false))).toBeNull()
    const open = gateDeepLinks('?nivel=deduccion', true, false)
    expect(initialView(open, true)).not.toBeNull()
  })
})
