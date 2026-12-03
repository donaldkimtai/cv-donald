import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { formatServices, loadServices } from '../../api/_lib/services'

const reply = (body: unknown, status = 200) => async () => new Response(JSON.stringify(body), { status })

test('a failed fetch gives null, never the defaults', async () => {
  process.env.VITE_SANITY_PROJECT_ID = 'x'
  assert.equal(await loadServices(async () => { throw new Error('down') }), null)
  assert.equal(await loadServices(reply({}, 500)), null)
  assert.equal(await loadServices(reply({ error: 'bad query' })), null)
  assert.match(formatServices(null), /unavailable/i)
})

test('published services replace the defaults, and none published gives the defaults', async () => {
  process.env.VITE_SANITY_PROJECT_ID = 'x'
  const published = await loadServices(reply({ result: [{ slug: 'a', title: 'A', summary: 's' }] }))
  assert.deepEqual(published?.map((s) => s.slug), ['a'])
  assert.equal((await loadServices(reply({ result: [] })))?.length, 8)
})

test('formatted services carry no price unless set', () => {
  const text = formatServices([{ slug: 'a', title: 'A', summary: 's' }])
  assert.match(text, /\/services\/a/)
  assert.doesNotMatch(text, /Price:/)
  assert.match(formatServices([{ slug: 'a', title: 'A', summary: 's', price: 'KES 1' }]), /Price: KES 1/)
})
