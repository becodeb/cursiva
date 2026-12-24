import { describe, expect, it, vi } from 'vitest'
import { MAX_ERRORS_PER_SESSION, createErrorGate, errorData, watchErrors } from './errors'

describe('errorData', () => {
  it('keeps the name, the message and the stack of an Error', () => {
    const data = errorData('render', new TypeError('no hay hoja'))
    expect(data).toMatchObject({ source: 'render', message: 'TypeError: no hay hoja' })
    expect(data.stack).toContain('TypeError')
  })

  it('accepts anything that can be thrown', () => {
    expect(errorData('promise', undefined)).toEqual({ source: 'promise', message: 'undefined', stack: null })
    expect(errorData('promise', 'corte').message).toBe('corte')
    expect(errorData('promise', Object.create(null)).message).toBe('unprintable')
  })

  it('never grows with the error', () => {
    const huge = new Error('x'.repeat(10_000))
    huge.stack = 'y'.repeat(10_000)
    const data = errorData('window', huge)
    expect(data.message).toHaveLength(300)
    expect(data.stack).toHaveLength(1500)
  })
})

describe('createErrorGate', () => {
  it('lets each different error through once', () => {
    const gate = createErrorGate()
    const a = errorData('window', 'a')
    expect([gate(a), gate(a), gate(errorData('window', 'b'))]).toEqual([true, false, true])
  })

  it('stops at the cap', () => {
    const gate = createErrorGate()
    const passed = Array.from({ length: 50 }, (_, i) => gate(errorData('window', `e${i}`))).filter(Boolean)
    expect(passed).toHaveLength(MAX_ERRORS_PER_SESSION)
  })
})

it('listens for what nobody caught', () => {
  const add = vi.fn()
  watchErrors({ addEventListener: add } as unknown as Window)
  expect(add.mock.calls.map((c) => c[0])).toEqual(['error', 'unhandledrejection'])
})
