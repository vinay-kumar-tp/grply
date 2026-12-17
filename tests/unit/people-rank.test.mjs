// People search ranking and "why they matched" wording.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bestField, peopleReasons, rankPeople } from '../../src/lib/search/people-rank.ts'

const person = (id, name, over = {}) => ({
  user_id: id, display_name: name, headline: null,
  name_terms: [], headline_terms: [], bio_terms: [], offering_terms: [],
  offering_kind: null, offering_label: null, ...over,
})

test('reasons say where the words were found, in plain words', () => {
  assert.deepEqual(peopleReasons(person('1', 'Bob', { offering_terms: ['baking'], offering_kind: 'product', offering_label: 'Home baking' })), ['what they offer'])
  assert.deepEqual(peopleReasons(person('1', 'Bob', { offering_terms: ['english'], offering_kind: 'skill', offering_label: 'Spoken English' })), ['what they know'])
  assert.deepEqual(peopleReasons(person('1', 'Bob', { offering_terms: ['photography'], offering_kind: 'interest', offering_label: 'Photography' })), [])
  assert.deepEqual(
    peopleReasons(person('1', 'Bob', { name_terms: ['bob'], headline_terms: ['accountant'], bio_terms: ['gst'] })),
    ['their name', 'what they do', 'their bio'],
  )
})

test('best field: name, provider offering, headline, then about; interests do not count as offerings', () => {
  assert.equal(bestField(person('1', 'A', { name_terms: ['a'], offering_terms: ['x'], offering_kind: 'service', offering_label: 'X' })), 'name')
  assert.equal(bestField(person('1', 'A', { headline_terms: ['x'], offering_terms: ['x'], offering_kind: 'skill', offering_label: 'X' })), 'offering')
  assert.equal(bestField(person('1', 'A', { headline_terms: ['x'], offering_terms: ['x'], offering_kind: 'interest', offering_label: 'X' })), 'headline')
  assert.equal(bestField(person('1', 'A', { offering_terms: ['x'], offering_kind: 'interest', offering_label: 'X' })), 'bio')
  assert.equal(bestField(person('1', 'A', { bio_terms: ['x'] })), 'bio')
})

test('ranking: provider offerings before other profile matches; interests are ignored', () => {
  const ranked = rankPeople(
    [
      person('d', 'Dina', { offering_terms: ['photography'], offering_kind: 'interest', offering_label: 'Photography' }),
      person('b2', 'Bob', { offering_terms: ['photography'], offering_kind: 'service', offering_label: 'Wedding photography' }),
      person('b1', 'Bob', { offering_terms: ['photography'], offering_kind: 'service', offering_label: 'Event photography' }),
      person('z', 'Zara', { offering_terms: ['photography', 'wedding'], offering_kind: 'service', offering_label: 'Wedding photography' }),
    ],
    ['photography', 'wedding'],
  )
  assert.deepEqual(ranked.map((r) => r.user_id), ['z', 'b1', 'b2', 'd'])
  assert.deepEqual(ranked[0].matchedWords, ['photography', 'wedding'])
  assert.deepEqual(ranked.at(-1)?.matchedWords, [], 'interest terms never match as provider offerings')
})
