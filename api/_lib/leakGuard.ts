/**
 * Canary tripwire for streamed model output.
 *
 * A random token (the canary) is planted in the instructions. If it ever appears in
 * the output, the model is reproducing its prompt. To stop the leak BEFORE it reaches
 * the visitor, the guard holds back the last `canary.length` characters of everything
 * seen: any canary occurrence ending at the current end of the stream starts exactly
 * that far back, so not a single character of it (or of a partial match) is released
 * until the whole token has been checked.
 *
 * Limits, so nobody mistakes this for a wall: it catches verbatim reproduction only.
 * A model asked to base64-encode, translate, or space out its prompt evades a substring
 * check. Treat a hit as a strong signal and a miss as no information.
 */
export interface LeakGuard {
  /** Feed the next chunk. `emit` is safe to send now; `leaked` means stop and discard. */
  push(delta: string): { emit: string; leaked: boolean }
  /** Call once the stream ends cleanly to release the held-back tail. */
  flush(): string
}

export function createLeakGuard(canary: string): LeakGuard {
  const hold = canary.length
  let seen = ''
  let released = 0 // how many characters of `seen` have already been emitted

  return {
    push(delta) {
      seen += delta
      if (seen.includes(canary)) return { emit: '', leaked: true }

      const safeEnd = Math.max(released, seen.length - hold)
      const emit = seen.slice(released, safeEnd)
      released = safeEnd
      return { emit, leaked: false }
    },

    flush() {
      const tail = seen.slice(released)
      released = seen.length
      return tail
    },
  }
}
