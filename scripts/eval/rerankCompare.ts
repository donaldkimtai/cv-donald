import { retrieveContext } from '../../api/_lib/retrieval'

interface Case {
  question: string
  /** Any of these chunk ids counts as a correct hit. */
  expected: string[]
}

// Phrased the way a visitor would ask, deliberately NOT stuffed with the chunk's own keywords.
const CASES: Case[] = [
  { question: 'Which project did you build for motorcycle taxis?', expected: ['project:bodago'] },
  { question: 'Do you have experience with on-device machine learning?', expected: ['project:flutter-kenya-ekyc'] },
  { question: 'Have you taught or trained other people?', expected: ['experience:kemsap-aloha', 'project:coding-robotics-curriculum'] },
  { question: 'What tools do you use for pentesting?', expected: ['skill:offensive-security'] },
  { question: 'Where did you get your degree?', expected: ['education:meru-university-of-science-and-technology'] },
  {
    question: 'Which professional certifications do you hold?',
    expected: [
      'certification:certified-in-cybersecurity-cc',
      'certification:security-compliance-and-identity-fundamentals-sc-900',
      'certification:python-essentials-1',
      'certification:executive-diploma-in-leadership',
    ],
  },
  { question: 'Did you build anything related to encryption?', expected: ['project:fibonacci-encryption'] },
  { question: 'Tell me about your internship at the courts', expected: ['experience:the-judiciary-of-kenya'] },
  { question: 'Which programming languages do you know?', expected: ['skill:languages'] },
  { question: 'Have you built anything that scans for leaked API keys?', expected: ['project:github-secret-scraper'] },
  { question: "What's your experience with cloud infrastructure?", expected: ['skill:cloud-platforms', 'skill:compliance'] },
  {
    question: 'Do you do mobile app development?',
    expected: ['skill:software-development', 'skill:frameworks', 'project:bodago', 'project:flutter-kenya-ekyc'],
  },
]

interface Row {
  question: string
  rank: number // 1-based rank of the first correct chunk, 0 = not retrieved at all
  top3: string
}

async function runMode(rerank: boolean) {
  const rows: Row[] = []
  let totalMs = 0

  for (const c of CASES) {
    const start = Date.now()
    const { chunks } = await retrieveContext(c.question, { rerank })
    totalMs += Date.now() - start

    const index = chunks.findIndex((chunk) => c.expected.includes(chunk.id))
    rows.push({
      question: c.question,
      rank: index === -1 ? 0 : index + 1,
      top3: chunks.slice(0, 3).map((chunk) => chunk.id.split(':')[1]).join(', '),
    })
  }

  const n = rows.length
  return {
    rows,
    hitAt1: rows.filter((r) => r.rank === 1).length / n,
    hitAt3: rows.filter((r) => r.rank >= 1 && r.rank <= 3).length / n,
    misses: rows.filter((r) => r.rank === 0).length,
    mrr: rows.reduce((sum, r) => sum + (r.rank ? 1 / r.rank : 0), 0) / n,
    avgMs: Math.round(totalMs / n),
  }
}

async function main() {
  console.log(`Running ${CASES.length} questions without reranking, then with...\n`)
  const off = await runMode(false)
  const on = await runMode(true)

  const pct = (x: number) => `${Math.round(x * 100)}%`
  console.table({
    'vector search only': { 'hit@1': pct(off.hitAt1), 'hit@3': pct(off.hitAt3), misses: off.misses, MRR: off.mrr.toFixed(3), 'avg ms': off.avgMs },
    'vector + rerank': { 'hit@1': pct(on.hitAt1), 'hit@3': pct(on.hitAt3), misses: on.misses, MRR: on.mrr.toFixed(3), 'avg ms': on.avgMs },
  })

  const changed = off.rows
    .map((row, i) => ({ row, after: on.rows[i] }))
    .filter(({ row, after }) => row.rank !== after.rank)

  if (changed.length === 0) {
    console.log('\nReranking changed no question\'s rank.')
  } else {
    console.log('\nQuestions where reranking changed the rank of the first correct chunk:')
    for (const { row, after } of changed) {
      console.log(`- "${row.question}"  rank ${row.rank || 'miss'} -> ${after.rank || 'miss'}`)
    }
  }
}

main().catch((err) => {
  console.error('Eval failed:', err)
  process.exit(1)
})
