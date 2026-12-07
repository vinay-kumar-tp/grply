// "Why connect?" reasons: facts only, one per request, strongest first.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { whyConnect } from '../../src/lib/connections/reasons.ts'

const req = (id, title, over = {}) => ({ id, title, body: null, status: 'open', categorySlug: 'other', solvedReplyId: null, ...over })
const reply = (id, requestId, kind = 'answer', isSimulated = false) => ({ id, requestId, kind, isSimulated })
const base = { personId: 'p', myRequests: [], theirRepliesOnMine: [], recommendedOnMine: [], theirRequests: [], myRepliesOnTheirs: [], theirOfferings: [] }

test('no shared history and nothing relevant: no reasons (nothing invented)', () => {
  assert.deepEqual(whyConnect(base), [])
  assert.deepEqual(whyConnect({ ...base, theirOfferings: [{ label: 'Photography', kind: 'service', categorySlug: 'creative' }] }), [], 'an offering alone is not a reason')
})

test('a solving reply beats a plain reply on the same request; one reason per request', () => {
  const reasons = whyConnect({
    ...base,
    myRequests: [req('r1', 'Maths tutor for my daughter', { status: 'solved', solvedReplyId: 'a1' })],
    theirRepliesOnMine: [reply('a1', 'r1', 'offer')],
  })
  assert.deepEqual(reasons.map((r) => r.text), ['Their reply helped with your request “Maths tutor for my daughter”'])
})

test('each kind of reply reads plainly', () => {
  const reasons = whyConnect({
    ...base,
    myRequests: [req('r1', 'Electrician'), req('r2', 'Pest control'), req('r3', 'Tiffin'), req('r4', 'Plumber')],
    theirRepliesOnMine: [reply('a1', 'r1', 'answer'), reply('a2', 'r2', 'offer'), reply('a3', 'r3', 'recommend', true)],
    recommendedOnMine: [reply('a4', 'r4', 'recommend')],
    limit: 5,
  })
  assert.deepEqual(reasons.map((r) => [r.kind, r.text, r.simulated]), [
    ['replied', 'They answered your request “Electrician”', false],
    ['replied', 'They offered to help with your request “Pest control”', false],
    ['replied', 'They recommended someone for your request “Tiffin”', true],
    ['recommended', 'A neighbour recommended them for your request “Plumber”', false],
  ])
})

test('your replies on their requests, and offerings that match your open requests', () => {
  const reasons = whyConnect({
    ...base,
    myRequests: [
      req('r1', 'Maths tutor for Class 8', { categorySlug: 'tutors' }),
      req('r2', 'Old request', { status: 'solved', categorySlug: 'tutors' }),
      req('r3', 'Birthday cake', { categorySlug: 'food' }),
    ],
    theirRequests: [req('t1', 'Need a carpenter')],
    myRepliesOnTheirs: [{ requestId: 't1' }],
    theirOfferings: [
      { label: 'Maths tutoring', kind: 'service', categorySlug: 'tutors' },
      { label: 'Home baking', kind: 'product', categorySlug: 'food' },
      { label: 'Cricket', kind: 'interest', categorySlug: null },
    ],
  })
  assert.deepEqual(reasons.map((r) => r.text), [
    'You replied to their request “Need a carpenter”',
    'They offer Maths tutoring, which matches your open request “Maths tutor for Class 8”',
    'They offer Home baking, on the same topic as your open request “Birthday cake”',
  ])
  assert.ok(!reasons.some((r) => r.text.includes('Old request')), 'solved requests are not "open"')
})

test('never more than the limit; no scores or trust words', () => {
  const reasons = whyConnect({
    ...base,
    myRequests: ['a', 'b', 'c', 'd'].map((x) => req(x, `Request ${x}`)),
    theirRepliesOnMine: ['a', 'b', 'c', 'd'].map((x) => reply(`r${x}`, x)),
  })
  assert.equal(reasons.length, 3)
  assert.ok(reasons.every((r) => !/trust|verified|score|%|compatib/i.test(r.text)))
})
