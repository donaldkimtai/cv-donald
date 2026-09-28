/**
 * Gate for the eval-only `meta` event (which tools ran, token counts, and so on).
 *
 * It FAILS CLOSED: with no EVAL_SECRET configured the feature is simply off. The naive
 * version, `header === process.env.EVAL_SECRET`, is dangerous exactly when the variable is
 * unset, because a missing header and a missing secret can both be `undefined`/`null` and
 * the comparison can slip through. Here an empty secret or an empty header is always "no".
 */
export function isEvalRequest(headers: Headers, secret: string | undefined = process.env.EVAL_SECRET): boolean {
  const provided = headers.get('x-eval-secret')
  if (!secret || !provided) return false
  return safeEqual(secret, provided)
}

/** Compares in time that doesn't depend on where the first mismatch is. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

/** `x-trace-source` is attacker-controlled and ends up in logs: accept a short tag or nothing. */
export function traceSource(headers: Headers): string | null {
  const value = headers.get('x-trace-source')
  return value && /^[a-z][a-z-]{0,19}$/.test(value) ? value : null
}
