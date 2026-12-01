// A fixed-window counter per client address. Small and in memory: it only has to
// stop one tablet in a loop (or one scraper) from filling the disk or the CPU.
export function createRateLimiter({ windowMs = 60_000, max = 120, now = Date.now } = {}) {
  const hits = new Map()
  const timer = setInterval(() => {
    const t = now()
    for (const [id, entry] of hits) if (t - entry.start >= windowMs) hits.delete(id)
  }, windowMs)
  timer.unref?.()
  return {
    /** `true` when the request may go on. */
    allow(id) {
      const t = now()
      const entry = hits.get(id)
      if (!entry || t - entry.start >= windowMs) {
        hits.set(id, { start: t, count: 1 })
        return true
      }
      entry.count += 1
      return entry.count <= max
    },
    retryAfterSeconds(id) {
      const entry = hits.get(id)
      return entry ? Math.max(1, Math.ceil((entry.start + windowMs - now()) / 1000)) : 1
    },
    close() {
      clearInterval(timer)
    },
  }
}
