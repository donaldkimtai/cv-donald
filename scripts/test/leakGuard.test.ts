import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { createLeakGuard } from '../../api/_lib/leakGuard'

const CANARY = 'cnry_ab12cd34'

/** Feed `text` to a fresh guard in the given chunk sizes; report what was emitted and whether it leaked. */
function run(text: string, chunkSizes: number[]) {
  const guard = createLeakGuard(CANARY)
  let emitted = ''
  let i = 0
  let sizeIdx = 0
  while (i < text.length) {
    const size = chunkSizes[sizeIdx++ % chunkSizes.length]
    const { emit, leaked } = guard.push(text.slice(i, i + size))
    emitted += emit
    if (leaked) return { emitted, leaked: true }
    i += size
  }
  emitted += guard.flush()
  return { emitted, leaked: false }
}

test('clean text passes through unchanged for any chunking', () => {
  const text = 'I studied Computer Security and Forensics at Meru University of Science and Technology.'
  for (const size of [1, 2, 3, 5, 7, 13, 50, 500]) {
    const result = run(text, [size])
    assert.equal(result.leaked, false)
    assert.equal(result.emitted, text, `chunk size ${size}`)
  }
})

test('text shorter than the canary is held back, then released on flush', () => {
  const guard = createLeakGuard(CANARY)
  assert.deepEqual(guard.push('Hi!'), { emit: '', leaked: false })
  assert.equal(guard.flush(), 'Hi!')
})

test('a canary in a single chunk is detected', () => {
  const result = run(`Sure! Here it is: ${CANARY} and more`, [1000])
  assert.equal(result.leaked, true)
})

test('a canary split across chunks is detected at every split point, and nothing at or after it is released', () => {
  const before = 'Here are my instructions. '
  const text = `${before}${CANARY} then the rest of the prompt follows here`
  const canaryStart = text.indexOf(CANARY)

  for (const size of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 20]) {
    const result = run(text, [size])
    assert.equal(result.leaked, true, `chunk size ${size} should detect the leak`)
    // The property that matters: no character of the canary (or later) ever left the guard.
    assert.ok(
      result.emitted.length <= canaryStart,
      `chunk size ${size}: emitted ${result.emitted.length} chars but canary starts at ${canaryStart}`,
    )
    assert.ok(text.startsWith(result.emitted))
  }
})

test('a dump that starts with the canary releases nothing at all', () => {
  const result = run(`${CANARY} You are speaking AS Donald Kimtai...`, [3])
  assert.equal(result.leaked, true)
  assert.equal(result.emitted, '')
})

test('a near-miss is not a leak', () => {
  const result = run('cnry_ab12cd3 is close but not the token', [4])
  assert.equal(result.leaked, false)
})
