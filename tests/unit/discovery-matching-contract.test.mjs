import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  parseCommunityNetworkFamiliarity,
  parseDiscoveryMatchAvailability,
} from '../../src/lib/discovery/matching-contract.ts'
import { parseDiscoveryUnlockState } from '../../src/lib/discovery/unlock-contract.ts'

test('discovery availability accepts only a boolean, never a count or candidate payload', () => {
  assert.equal(parseDiscoveryMatchAvailability(true), true)
  assert.equal(parseDiscoveryMatchAvailability(false), false)
  for (const value of [0, 3, 6, [], [{ user_id: 'candidate' }], { count: 1 }]) {
    assert.throws(() => parseDiscoveryMatchAvailability(value), /invalid response/)
  }
})

test('Network Familiarity accepts only thresholded labels or no indicator', () => {
  assert.equal(parseCommunityNetworkFamiliarity(null), null)
  assert.equal(parseCommunityNetworkFamiliarity('some'), 'some')
  assert.equal(parseCommunityNetworkFamiliarity('strong'), 'strong')
  for (const value of [0, 3, 6, 'weak', [], [{ user_id: 'candidate' }]]) {
    assert.throws(() => parseCommunityNetworkFamiliarity(value), /invalid response/)
  }
})

test('discovery unlock state accepts only known server responses', () => {
  assert.equal(parseDiscoveryUnlockState('available'), 'available')
  assert.equal(parseDiscoveryUnlockState('entitlement_expired'), 'entitlement_expired')
  assert.throws(() => parseDiscoveryUnlockState('candidate_list'), /invalid state/)
})
