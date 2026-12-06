// Redirect safety: every value either stays on our site or falls back.
// Node strips the TypeScript types when importing the .ts file directly.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { safeNextPath } from '../../src/lib/auth/safe-redirect.ts'

const ORIGIN = 'https://grply.app'
const landsOn = (value) => new URL(safeNextPath(value), ORIGIN).origin

test('keeps ordinary in-app paths, including query and hash', () => {
  assert.equal(safeNextPath('/me'), '/me')
  assert.equal(safeNextPath('/r/abc?ref=wa#reply-3'), '/r/abc?ref=wa#reply-3')
})

test('falls back for missing or non-path values', () => {
  for (const value of [undefined, null, 42, '', 'home', 'https://evil.com', 'javascript:alert(1)']) {
    assert.equal(safeNextPath(value), '/home', String(value))
  }
})

test('never lets a browser leave our origin', () => {
  const attacks = [
    '//evil.com',
    '/\\evil.com',
    '/\t/evil.com',
    '/\n/evil.com',
    '/\r\n/evil.com',
    '/%09/evil.com',
    '/%2F%2Fevil.com',
    '/\u0000/evil.com',
  ]
  for (const value of attacks) {
    assert.equal(landsOn(value), ORIGIN, JSON.stringify(value))
  }
})
