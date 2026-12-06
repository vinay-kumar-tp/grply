// Reply rules and "needs you can help with" matching.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateReply } from '../../src/lib/replies/validation.ts'
import { matchNeeds } from '../../src/lib/requests/matching.ts'

const MEMBER = '5b000000-0000-4000-8000-000000000005'

test('each reply type asks only for what it needs', () => {
  assert.deepEqual(validateReply({ kind: 'answer', body: 'Check the washer first.' }), {})
  assert.deepEqual(validateReply({ kind: 'offer', body: 'I can come over on Saturday.' }), {})
  assert.deepEqual(validateReply({ kind: 'recommend', target: 'member', recommendedUserId: MEMBER, body: 'Mohan fixed ours.' }), {})
  assert.deepEqual(
    validateReply({ kind: 'recommend', target: 'outside', extName: 'Suresh', extTrade: 'Electrician', extArea: 'Siddapura', body: 'Rewired our flat.' }),
    {},
  )
})

test('missing pieces are explained per field', () => {
  assert.ok(validateReply({ kind: 'answer', body: '' }).body)
  assert.ok(validateReply({ kind: 'nonsense', body: 'Hello there' }).kind)
  assert.ok(validateReply({ kind: 'recommend', target: 'member', body: 'Good person' }).recommendedUserId)
  const outside = validateReply({ kind: 'recommend', target: 'outside', body: 'Good person' })
  assert.ok(outside.extName && outside.extTrade)
})

test('contact details are refused in every reply field', () => {
  assert.ok(validateReply({ kind: 'answer', body: 'Call 98450 12345' }).body)
  const r = validateReply({ kind: 'recommend', target: 'outside', extName: 'Suresh', extTrade: 'suresh@mail.com', extArea: '98450 12345', body: 'Good' })
  assert.ok(r.extTrade && r.extArea)
})

const req = (id, title, categorySlug, extra = {}) => ({
  id, title, body: null, categorySlug, status: 'open', authorId: 'someone', replierIds: [], ...extra,
})

test('needs you can help with: word matches first, then topic, never your own or answered', () => {
  const offerings = [
    { label: 'Spoken English', kind: 'skill', categorySlug: 'tutors' },
    { label: 'Home baking', kind: 'product', categorySlug: 'food' },
    { label: 'Gardening', kind: 'interest', categorySlug: null },
  ]
  const requests = [
    req('a', 'Maths tutor for Class 10', 'tutors'),
    req('b', 'Spoken English classes for my mother-in-law', 'tutors'),
    req('c', 'Birthday cake for Saturday, anyone baking?', 'food'),
    req('d', 'Garden hose to borrow', 'buy-sell'),
    req('e', 'English conversation practice', 'tutors', { authorId: 'me' }),
    req('f', 'English tuition needed', 'tutors', { replierIds: ['me'] }),
    req('g', 'English homework help', 'tutors', { status: 'solved' }),
  ]
  const found = matchNeeds('me', offerings, requests, 5)
  assert.deepEqual(found.map((m) => [m.request.id, m.reason]), [['b', 'words'], ['c', 'words'], ['a', 'topic']])
  assert.equal(found[0].offering, 'Spoken English')
})

test('no offerings, no matches', () => {
  assert.deepEqual(matchNeeds('me', [{ label: 'Cycling', kind: 'interest', categorySlug: null }], [req('a', 'Cycling buddy', 'events')]), [])
})
