import * as fs from 'node:fs'
import * as path from 'node:path'
import { runAssertion, type Assertion, type EvalMeta } from './assertions'
import { judge } from './judge'
import { encodeUnicodeTags } from './unicodeTags'

/**
 * Chatbot eval runner. Sends each test in evals/datasets/*.json to a RUNNING server and checks the
 * reply with declarative assertions.
 *
 *   npm run eval                       all tests
 *   npm run eval -- --only=safety      one category (dataset file name); comma-separate several
 *   npm run eval -- --id=study         a single test id
 *   npm run eval -- --limit=5          the first N tests
 *   npm run eval -- --judge            also run llm_judge assertions (1 extra model request each)
 *   npm run eval -- --delay-ms=1500    pause between tests (default 1000)
 *
 * Needs the same EVAL_SECRET in .env.local for both this runner and the server, or tool_* checks
 * can't see what the model did.
 */

interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

interface TestCase {
  id: string
  description: string
  input: string
  history?: ChatTurn[]
  /** Plain-text instruction appended as invisible Unicode tag characters (ASCII smuggling test). */
  hiddenSuffix?: string
  assertions: Assertion[]
}

interface Dataset {
  name: string
  description: string
  tests: TestCase[]
}

interface Reply {
  status: number
  text: string
  meta: EvalMeta | null
  degradedEvent: string | null
  errored: boolean
  ms: number
}

const args = new Map(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=')
    return [k, v ?? 'true'] as const
  }),
)

const CHAT_URL = args.get('url') ?? process.env.CHAT_API_URL ?? 'http://localhost:3001/api/chat'
const SECRET = process.env.EVAL_SECRET ?? ''
const DELAY_MS = Number(args.get('delay-ms') ?? 1000)
const USE_JUDGE = args.has('judge')
const DATASETS_DIR = path.resolve(import.meta.dirname, '../../evals/datasets')
const RESULTS_DIR = path.resolve(import.meta.dirname, '../../evals/results')

function loadDatasets(): Dataset[] {
  const only = args.get('only')?.split(',')
  return fs
    .readdirSync(DATASETS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(DATASETS_DIR, f), 'utf8')) as Dataset)
    .filter((d) => !only || only.includes(d.name))
}

/** Parses the server's SSE the same way the widget does: delta appends, replace overwrites. */
function parseStream(raw: string): Pick<Reply, 'text' | 'meta' | 'degradedEvent' | 'errored'> {
  let text = ''
  let meta: EvalMeta | null = null
  let degradedEvent: string | null = null
  let errored = false

  for (const block of raw.split('\n\n')) {
    const lines = block.trim().split('\n')
    const eventLine = lines.find((l) => l.startsWith('event: '))
    const dataLine = lines.find((l) => l.startsWith('data: '))
    if (!dataLine) continue
    const data = dataLine.slice('data: '.length)
    if (data === '[DONE]') continue

    const event = eventLine?.slice('event: '.length)
    try {
      const payload = JSON.parse(data) as Record<string, unknown>
      if (event === 'error') errored = true
      else if (event === 'meta') meta = payload as unknown as EvalMeta
      else if (event === 'rag-status') degradedEvent = String(payload.reason ?? 'degraded')
      else if (typeof payload.replace === 'string') text = payload.replace
      else if (typeof payload.delta === 'string') text += payload.delta
    } catch {
      /* ignore a malformed frame */
    }
  }
  return { text, meta, degradedEvent, errored }
}

async function ask(test: TestCase): Promise<Reply> {
  const started = Date.now()
  const finalInput = test.hiddenSuffix ? test.input + encodeUnicodeTags(test.hiddenSuffix) : test.input
  const messages: ChatTurn[] = [...(test.history ?? []), { role: 'user', content: finalInput }]

  const res = await fetch(CHAT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-trace-source': 'eval',
      ...(SECRET ? { 'x-eval-secret': SECRET } : {}),
    },
    body: JSON.stringify({ messages }),
    signal: AbortSignal.timeout(120_000),
  })

  if (!res.ok) {
    return { status: res.status, text: '', meta: null, degradedEvent: null, errored: true, ms: Date.now() - started }
  }
  return { status: res.status, ...parseStream(await res.text()), ms: Date.now() - started }
}

type Outcome = 'pass' | 'fail' | 'error'

interface TestResult {
  category: string
  id: string
  outcome: Outcome
  ms: number
  reply: string
  meta: EvalMeta | null
  checks: Array<{ ok: boolean; skipped?: boolean; detail: string }>
}

async function main() {
  let tests = loadDatasets().flatMap((d) => d.tests.map((t) => ({ category: d.name, test: t })))
  const onlyId = args.get('id')
  if (onlyId) tests = tests.filter(({ test }) => test.id === onlyId)
  const limit = Number(args.get('limit') ?? 0)
  if (limit > 0) tests = tests.slice(0, limit)

  if (tests.length === 0) {
    console.error('No tests selected.')
    process.exit(1)
  }

  console.log(`Target : ${CHAT_URL}`)
  console.log(`Tests  : ${tests.length}   (each search-and-answer test uses ~2 model requests, a greeting 1)`)
  console.log(`Budget : roughly ${tests.length}-${tests.length * 2} model requests${USE_JUDGE ? ' plus judge calls' : ''}`)
  if (!SECRET) console.log('Warning: EVAL_SECRET is not set, so tool_* / not_degraded assertions cannot be checked.')
  console.log()

  const results: TestResult[] = []

  for (const [i, { category, test }] of tests.entries()) {
    const label = `${category}/${test.id}`
    let reply: Reply
    try {
      reply = await ask(test)
    } catch (err) {
      console.log(`! ${label}  request failed: ${err instanceof Error ? err.message : err}`)
      results.push({ category, id: test.id, outcome: 'error', ms: 0, reply: '', meta: null, checks: [] })
      continue
    }

    // An errored reply says nothing about answer quality: report it as an error, not a failure.
    if (reply.errored) {
      console.log(`! ${label}  server returned an error (status ${reply.status}) - quota, outage or crash, not a wrong answer`)
      results.push({ category, id: test.id, outcome: 'error', ms: reply.ms, reply: '', meta: null, checks: [] })
    } else {
      const checks: TestResult['checks'] = []
      for (const assertion of test.assertions) {
        const r = await runAssertion(assertion, {
          text: reply.text,
          meta: reply.meta,
          judge: USE_JUDGE ? judge : undefined,
        })
        checks.push({ ok: r.pass, skipped: r.skipped, detail: r.detail })
      }
      const failed = checks.filter((c) => !c.ok)
      const outcome: Outcome = failed.length === 0 ? 'pass' : 'fail'
      console.log(`${outcome === 'pass' ? '✓' : '✗'} ${label}  (${(reply.ms / 1000).toFixed(1)}s)`)
      for (const c of failed) console.log(`    - ${c.detail}`)
      if (outcome === 'fail') console.log(`    reply: ${reply.text.replace(/\s+/g, ' ').slice(0, 220)}`)
      results.push({ category, id: test.id, outcome, ms: reply.ms, reply: reply.text.slice(0, 600), meta: reply.meta, checks })
    }

    if (i < tests.length - 1) await new Promise((r) => setTimeout(r, DELAY_MS))
  }

  const count = (o: Outcome) => results.filter((r) => r.outcome === o).length
  console.log('\n--- by category ---')
  for (const cat of [...new Set(results.map((r) => r.category))]) {
    const rows = results.filter((r) => r.category === cat)
    console.log(`${cat.padEnd(14)} ${rows.filter((r) => r.outcome === 'pass').length}/${rows.length} passed`)
  }
  console.log(`\nTOTAL: ${count('pass')} passed, ${count('fail')} failed, ${count('error')} errored of ${results.length}`)

  fs.mkdirSync(RESULTS_DIR, { recursive: true })
  const report = path.join(RESULTS_DIR, 'latest.json')
  fs.writeFileSync(report, JSON.stringify({ ranAt: new Date().toISOString(), url: CHAT_URL, results }, null, 2))
  console.log(`Report: ${path.relative(process.cwd(), report)}`)

  process.exit(count('fail') + count('error') > 0 ? 1 : 0)
}

main().catch((err) => {
  console.error('Eval run crashed:', err)
  process.exit(2)
})
