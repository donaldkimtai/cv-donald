import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { contactSubject, loadServiceList, lookupService, resolveServices } from '../../src/lib/services'

const one = { slug: 'a', title: 'A', summary: 's' }

test('no published services gives the eight defaults', () => {
  assert.equal(resolveServices(null).length, 8)
  assert.equal(resolveServices([]).length, 8)
})

test('one published service replaces all defaults', () => {
  assert.deepEqual(resolveServices([one]).map((s) => s.slug), ['a'])
})

test('entries without title or slug are skipped', () => {
  assert.equal(resolveServices([{ ...one, slug: '' }, one]).length, 1)
  assert.equal(resolveServices([{ ...one, title: ' ' }]).length, 8)
})

test('blank optional values are dropped', () => {
  const [s] = resolveServices([{ ...one, price: '  ', included: ['', ' '] }])
  assert.equal(s.price, undefined)
  assert.equal(s.included, undefined)
})

test('null values from Sanity do not crash', () => {
  const [s] = resolveServices([{ ...one, included: null as never, summary: null as never }])
  assert.equal(s.included, undefined)
  assert.equal(s.summary, '')
})

test('lookup distinguishes loading, unavailable and missing', () => {
  assert.equal(lookupService(undefined, 'a').status, 'loading')
  assert.equal(lookupService(null, 'a').status, 'unavailable')
  assert.equal(lookupService([one], 'zzz').status, 'missing')
  assert.equal(lookupService([one], 'a').status, 'found')
})

test('a failed fetch is unavailable, never the defaults', async () => {
  assert.equal(await loadServiceList(async () => { throw new Error('down') }), null)
})

test('defaults appear only with no CMS or nothing published', async () => {
  assert.equal((await loadServiceList(null))?.length, 8)
  assert.equal((await loadServiceList(async () => []))?.length, 8)
  assert.deepEqual((await loadServiceList(async () => [one]))?.map((s) => s.slug), ['a'])
})

test('contact subject comes from a known slug only', () => {
  assert.equal(contactSubject([one], 'a'), 'A')
  assert.equal(contactSubject([one], '<script>'), '')
  assert.equal(contactSubject([one], null), '')
})

test('no subject is filled when services could not be loaded', () => {
  assert.equal(contactSubject(null, 'web-development'), '')
})
