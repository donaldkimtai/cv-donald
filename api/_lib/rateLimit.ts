/**
 * Sliding-window limit on messages per visitor (OWASP LLM10, unbounded consumption).
 *
 * BEST EFFORT ONLY: the counts live in this server instance's memory. They reset on a cold start,
 * and parallel instances each keep their own. It slows a flood; a provider spending cap and a
 * firewall rule are what actually protect the bill.
 */
export function createRateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>()
  let sweptAt = 0

  return (key: string, now: number = Date.now()): boolean => {
    const fresh = (times: number[]) => times.filter((t) => now - t < windowMs)

    // Drop visitors with nothing recent, so the map cannot grow without bound.
    if (now - sweptAt >= windowMs) {
      for (const [k, times] of hits) if (fresh(times).length === 0) hits.delete(k)
      sweptAt = now
    }

    const recent = fresh(hits.get(key) ?? [])
    const allowed = recent.length < max
    if (allowed) recent.push(now)
    hits.set(key, recent)
    return allowed
  }
}

/**
 * `x-real-ip` is set by Vercel's edge. `x-forwarded-for` can be supplied by a client on other
 * hosts, so it is only the fallback. Requests with neither share one bucket rather than escape.
 */
export function clientKey(headers: Headers): string {
  return (
    headers.get('x-real-ip')?.trim() ||
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  )
}
