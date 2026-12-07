// Connection request notes, refusal messages and contact links.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanNote, contactLink, noteError, refusalFrom, refusalMessage, NOTE_LIMIT } from '../../src/lib/connections/rules.ts'

test('notes: optional, trimmed, limited, and free of contact details', () => {
  assert.equal(cleanNote('  hello  \r\n'), 'hello')
  assert.equal(noteError(''), null)
  assert.equal(noteError('I saw your maths tutoring and wanted to ask about classes for my son.'), null)
  assert.equal(noteError('Budget is ₹68,000, flat C-1204'), null, 'prices and flat numbers are fine')
  assert.match(noteError('x'.repeat(NOTE_LIMIT + 1)), /under 280/)
  assert.match(noteError('call 98450 12345'), /phone numbers/)
  assert.match(noteError('+91-98450-12345'), /phone numbers/)
  assert.match(noteError('mail me at a.b@example.com'), /email/)
})

test('database refusals become plain language; a block reads like any other "not now"', () => {
  assert.equal(refusalFrom('not_available'), 'not_available')
  assert.equal(refusalFrom('ERROR: try_later'), 'try_later')
  assert.equal(refusalFrom('permission denied for table x'), null)
  assert.equal(refusalFrom(undefined), null)
  assert.equal(refusalMessage('not_available', 'Priya'), refusalMessage('try_later', 'Priya'))
  assert.match(refusalMessage('not_available', 'Priya'), /can't send a request to Priya right now/)
  assert.ok(!/block/i.test(refusalMessage('not_available')), 'never mentions blocking')
  assert.match(refusalMessage(null), /Something went wrong/)
})

test('contact links: WhatsApp, phone and email, Indian numbers get +91', () => {
  assert.deepEqual(contactLink('whatsapp', '+91 98450 12345'), { href: 'https://wa.me/919845012345', label: 'Open WhatsApp' })
  assert.deepEqual(contactLink('whatsapp', '98450 12345'), { href: 'https://wa.me/919845012345', label: 'Open WhatsApp' })
  assert.deepEqual(contactLink('whatsapp', '098450-12345'), { href: 'https://wa.me/919845012345', label: 'Open WhatsApp' })
  assert.deepEqual(contactLink('phone', '080 2345 6789'), { href: 'tel:+918023456789', label: 'Call' })
  assert.deepEqual(contactLink('email', ' priya@example.com '), { href: 'mailto:priya@example.com', label: 'Send an email' })
  assert.equal(contactLink('email', 'not an email'), null)
  assert.equal(contactLink('whatsapp', 'call me'), null)
})

test('next request allowed: declines wait 30 days; three requests per 30 days; otherwise free', async () => {
  const { nextRequestAllowed } = await import('../../src/lib/connections/rules.ts')
  const now = Date.parse('2026-12-07T12:00:00Z')
  const day = 24 * 3600 * 1000
  const iso = (t) => new Date(t).toISOString()
  assert.equal(nextRequestAllowed([], now), null)
  assert.equal(nextRequestAllowed([{ status: 'withdrawn', createdAt: iso(now - 2 * day), respondedAt: iso(now - day) }], now), null)
  // Declined 10 days ago: wait until 30 days after the decline.
  assert.equal(nextRequestAllowed([{ status: 'declined', createdAt: iso(now - 11 * day), respondedAt: iso(now - 10 * day) }], now), iso(now + 20 * day))
  // Declined 31 days ago: free.
  assert.equal(nextRequestAllowed([{ status: 'declined', createdAt: iso(now - 32 * day), respondedAt: iso(now - 31 * day) }], now), null)
  // Three requests in the window (oldest 25 days ago): wait until it is 30 days old.
  const three = [25, 10, 1].map((d) => ({ status: 'withdrawn', createdAt: iso(now - d * day), respondedAt: null }))
  assert.equal(nextRequestAllowed(three, now), iso(now + 5 * day))
  // Four: the two oldest must age out, so the second-oldest decides.
  const four = [28, 20, 10, 1].map((d) => ({ status: 'withdrawn', createdAt: iso(now - d * day), respondedAt: null }))
  assert.equal(nextRequestAllowed(four, now), iso(now + 10 * day))
})

test('"Why connect?" only when a request can be sent now, or when they asked you', async () => {
  const { invitesConnection } = await import('../../src/lib/connections/rules.ts')
  assert.equal(invitesConnection({ kind: 'none' }, true), true)
  assert.equal(invitesConnection({ kind: 'none' }, false), false, 'hidden from people search')
  assert.equal(invitesConnection({ kind: 'incoming', requestId: 'x' }, false), true, 'they asked: you can answer')
  for (const state of [
    { kind: 'requested', requestId: 'x' },
    { kind: 'connected', requestId: 'x', since: '' },
    { kind: 'cooldown', until: '' },
    { kind: 'wait', until: '' },
    { kind: 'limited' },
    { kind: 'blocked' },
  ]) {
    assert.equal(invitesConnection(state, true), false, state.kind)
  }
})

test('unavailable explanations: a date when the database has one, otherwise "try again later"; never a block', async () => {
  const { unavailableText } = await import('../../src/lib/connections/rules.ts')
  assert.equal(unavailableText({ kind: 'wait', until: '2027-01-06T10:00:00Z' }), 'You can request a connection after 6 Jan 2027.')
  assert.equal(unavailableText({ kind: 'cooldown', until: '2027-01-06T10:00:00Z' }), 'You can request a connection after 6 Jan 2027.')
  assert.equal(unavailableText({ kind: 'limited' }), 'Connection requests are temporarily unavailable. Try again later.')
  assert.equal(unavailableText({ kind: 'blocked' }), '', 'a block is never explained')
  assert.equal(unavailableText({ kind: 'none' }), '')
})
