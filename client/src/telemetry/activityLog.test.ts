import { describe, expect, it } from 'vitest'
import {
  MAX_BATCH_EVENTS,
  MAX_QUEUE_EVENTS,
  QUEUE_KEY,
  createActivityLog,
  type ActivityLogDeps,
  type LogFetch,
  type LogStorage,
} from './activityLog'

function memoryStorage(initial: Record<string, string> = {}): LogStorage & { map: Map<string, string> } {
  const map = new Map(Object.entries(initial))
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) }
}

function setup(over: Partial<ActivityLogDeps> = {}) {
  let t = Date.UTC(2026, 11, 17, 10, 0, 0)
  const scheduled: Array<() => void> = []
  const sent: Array<{ events: Array<{ kind: string }>; keepalive?: boolean }> = []
  let reply: () => Promise<{ ok: boolean; status: number }> = async () => ({ ok: true, status: 200 })
  const fetchFn: LogFetch = async (_url, init) => {
    sent.push({ events: JSON.parse(init.body).events, keepalive: init.keepalive })
    return reply()
  }
  const storage = memoryStorage()
  const log = createActivityLog({
    storage,
    getFetch: () => fetchFn,
    now: () => t,
    random: () => 0.5,
    childId: () => 'kid1',
    teacher: () => false,
    schedule: (run) => void scheduled.push(run),
    ...over,
  })
  return {
    log,
    storage,
    sent,
    scheduled,
    advance: (ms: number) => void (t += ms),
    setReply: (r: typeof reply) => void (reply = r),
  }
}

describe('activity log queue', () => {
  it('stamps every event with kind, time, session, child and teacher flag', () => {
    const { log } = setup()
    log.log('screen', { screen: 'map' })
    const [e] = log.peek()
    expect(e).toMatchObject({ kind: 'screen', at: '2026-12-17T10:00:00.000Z', childId: 'kid1', teacher: false, data: { screen: 'map' } })
    expect(e.sessionId).toMatch(/^[0-9a-f]{12}$/)
    expect(e.sessionId).toBe(log.sessionId)
  })

  it('keeps at most MAX_QUEUE_EVENTS, dropping the oldest', () => {
    const { log } = setup()
    for (let i = 0; i < MAX_QUEUE_EVENTS + 50; i++) log.log('x', { i })
    expect(log.size()).toBe(MAX_QUEUE_EVENTS)
    expect(log.peek()[0].data).toEqual({ i: 50 })
  })

  it('persists to storage after the debounce and reloads the queue on the next start', () => {
    const a = setup()
    a.log.log('screen')
    expect(a.storage.map.has(QUEUE_KEY)).toBe(false)
    a.scheduled.forEach((run) => run())
    expect(JSON.parse(a.storage.map.get(QUEUE_KEY)!)).toHaveLength(1)
    const b = setup({ storage: a.storage })
    expect(b.log.size()).toBe(1)
  })

  it('ignores a corrupt stored queue', () => {
    const storage = memoryStorage({ [QUEUE_KEY]: '{nope' })
    expect(setup({ storage }).log.size()).toBe(0)
    const odd = memoryStorage({ [QUEUE_KEY]: JSON.stringify([1, { kind: 'ok' }, null]) })
    expect(setup({ storage: odd }).log.size()).toBe(1)
  })
})

describe('activity log flush', () => {
  it('sends the queue in batches and empties it on success', async () => {
    const { log, sent } = setup()
    for (let i = 0; i < MAX_BATCH_EVENTS + 5; i++) log.log('x')
    await log.flush()
    expect(sent.map((s) => s.events.length)).toEqual([MAX_BATCH_EVENTS, 5])
    expect(log.size()).toBe(0)
  })

  it('keeps the queue when the server fails and backs off before retrying', async () => {
    const { log, sent, setReply, advance } = setup()
    setReply(async () => ({ ok: false, status: 503 }))
    log.log('x')
    await log.flush()
    expect(log.size()).toBe(1)
    await log.flush() // inside the backoff window: no new request
    expect(sent).toHaveLength(1)
    setReply(async () => ({ ok: true, status: 200 }))
    advance(10 * 60_000)
    await log.flush()
    expect(sent).toHaveLength(2)
    expect(log.size()).toBe(0)
  })

  it('keeps the queue when the network throws, and never rejects', async () => {
    const { log, setReply } = setup()
    setReply(async () => {
      throw new Error('offline')
    })
    log.log('x')
    await expect(log.flush()).resolves.toBeUndefined()
    expect(log.size()).toBe(1)
  })

  it('drops a batch the server will never accept (400) so it cannot jam the queue', async () => {
    const { log, setReply } = setup()
    setReply(async () => ({ ok: false, status: 400 }))
    log.log('x')
    await log.flush()
    expect(log.size()).toBe(0)
  })

  it('does not send while the network is off (before the app starts it)', async () => {
    const { log } = setup({ getFetch: () => null })
    log.log('x')
    await log.flush()
    expect(log.size()).toBe(1)
  })

  it('force flush ignores the backoff and keepalive sends one small batch', async () => {
    const { log, sent, setReply } = setup()
    setReply(async () => ({ ok: false, status: 500 }))
    log.log('x')
    await log.flush()
    setReply(async () => ({ ok: true, status: 200 }))
    await log.flush({ force: true, keepalive: true })
    expect(sent).toHaveLength(2)
    expect(sent[1].keepalive).toBe(true)
    expect(log.size()).toBe(0)
  })

  it('events logged while a send is in flight are not lost', async () => {
    const { log, setReply, sent } = setup()
    let first = true
    setReply(async () => {
      if (first) log.log('late')
      first = false
      return { ok: true, status: 200 }
    })
    log.log('first')
    await log.flush()
    // the batch that was in flight is gone; the late event went out in the next round
    expect(sent.map((s) => s.events.map((e) => e.kind))).toEqual([['first'], ['late']])
    expect(log.size()).toBe(0)
  })
})

describe('activity log never throws', () => {
  it('survives a storage that throws, a throwing context and unserialisable data', async () => {
    const storage: LogStorage = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('quota')
      },
    }
    const log = createActivityLog({
      storage,
      getFetch: () => null,
      now: () => 0,
      random: () => 0.1,
      childId: () => {
        throw new Error('no profile')
      },
      teacher: () => false,
      schedule: (run) => run(),
    })
    expect(() => log.log('x')).not.toThrow()
    const circular: Record<string, unknown> = {}
    circular.self = circular
    const ok = createActivityLog({ storage: null, getFetch: () => null, now: () => 0, random: () => 0, childId: () => null, teacher: () => false })
    expect(() => ok.log('x', circular)).not.toThrow()
    expect(() => ok.persist()).not.toThrow()
    await expect(ok.flush()).resolves.toBeUndefined()
  })
})
