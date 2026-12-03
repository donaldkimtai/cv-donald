import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'

// Reads the real theme out of index.css, so a colour change that breaks readability fails here.
const css = readFileSync(new URL('../../src/index.css', import.meta.url), 'utf8')

function block(opener: string): Record<string, string> {
  const start = css.indexOf(opener)
  if (start === -1) return {}
  const body = css.slice(start, css.indexOf('}', start))
  return Object.fromEntries(
    [...body.matchAll(/--color-([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]),
  )
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const light = block('@theme {')
const darkOverrides = block('@media (prefers-color-scheme: dark)')
const modes = { light, dark: { ...light, ...darkOverrides } }

const PAIRS = [
  ...['fg', 'fg-muted', 'fg-dim', 'accent', 'accent-2'].flatMap((fg) =>
    ['bg', 'bg-elev', 'bg-card'].map((bg) => [fg, bg]),
  ),
  ['on-accent', 'accent'],
  ['on-accent', 'accent-hover'],
]

test('there is a dark theme', () => {
  assert.ok(Object.keys(darkOverrides).length > 5)
})

for (const [mode, colors] of Object.entries(modes)) {
  test(`${mode} text colours meet WCAG AA (4.5:1)`, () => {
    const failures = PAIRS.flatMap(([fg, bg]) => {
      if (!colors[fg] || !colors[bg]) return [`${fg} or ${bg} is not defined`]
      const ratio = contrast(colors[fg], colors[bg])
      return ratio >= 4.5 ? [] : [`${fg} on ${bg}: ${ratio.toFixed(2)}`]
    })
    assert.deepEqual(failures, [])
  })
}
