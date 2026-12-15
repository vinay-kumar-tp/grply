// Reporting reasons, explanation checks and moderation messages.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DETAILS_LIMIT, detailsError, isReason, moderationCode, moderationMessage, reasonLabel, REPORT_REASONS } from '../../src/lib/moderation/rules.ts'

test('exactly the six approved reasons, in order', () => {
  assert.deepEqual(REPORT_REASONS.map((r) => r.label), [
    'Spam or advertising',
    'Harassment or abuse',
    'Shares private or contact details',
    'Scam or unsafe',
    'Inappropriate or offensive',
    'Something else',
  ])
  assert.equal(isReason('scam'), true)
  assert.equal(isReason('rude'), false)
  assert.equal(reasonLabel('private_info'), 'Shares private or contact details')
})

test('explanations: optional, at most 500 characters, no phone numbers or emails', () => {
  assert.equal(detailsError(''), null)
  assert.equal(detailsError('Keeps posting the same advert'), null)
  assert.match(detailsError('x'.repeat(DETAILS_LIMIT + 1)), /under 500/)
  assert.match(detailsError('call 98450 12345'), /phone numbers/)
  assert.match(detailsError('write to a.b@example.com'), /email/)
})

test('database refusals become plain messages; none names a reporter', () => {
  assert.equal(moderationCode('already_reported'), 'already_reported')
  assert.equal(moderationCode('ERROR: is_admin'), 'is_admin')
  assert.equal(moderationCode('permission denied'), null)
  assert.match(moderationMessage('own'), /your own/)
  assert.match(moderationMessage('is_admin'), /can't remove other admins/)
  assert.match(moderationMessage(null), /Something went wrong/)
  for (const code of ['not_found', 'already_reported', 'report_limit', 'not_allowed']) {
    assert.ok(!/reported by|reporter/i.test(moderationMessage(code)))
  }
})
