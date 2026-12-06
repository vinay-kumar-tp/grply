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
