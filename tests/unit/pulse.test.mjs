// Demand Pulse presentation: fixed windows, bands only, sections in rank order.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bandLabel, DEFAULT_WINDOW, groupPulse, parseWindow } from '../../src/lib/pulse/pulse.ts'

test('only the three fixed windows; anything else falls back to 30 days', () => {
  assert.equal(parseWindow('7'), 7)
  assert.equal(parseWindow('90'), 90)
  assert.equal(parseWindow(['30', '7']), 30)
  for (const v of [undefined, '', '14', '365', '-7', 'abc', null]) assert.equal(parseWindow(v), DEFAULT_WINDOW)
})

test('bands read naturally; unknown values are never shown', () => {
  assert.equal(bandLabel('5-9'), '5–9')
  assert.equal(bandLabel('100+'), '100+')
  assert.equal(bandLabel('3'), null)
  assert.equal(bandLabel('1-4'), null)
})

test('rows are grouped by section in rank order; malformed rows are dropped', () => {
  const grouped = groupPulse([
    { section: 'top', rank: 2, category_slug: 'tutors', category_label: 'Tutors & classes', band: '5-9' },
    { section: 'top', rank: 1, category_slug: 'home-repair', category_label: 'Home repair', band: '10-19' },
    { section: 'open', rank: 1, category_slug: 'home-repair', category_label: 'Home repair', band: '5-9' },
    { section: 'recurring', rank: 1, category_slug: 'tutors', category_label: 'Tutors & classes', band: '5-9' },
    { section: 'top', rank: 3, category_slug: 'pets', category_label: 'Pets', band: '2' },
    { section: 'other', rank: 1, category_slug: 'x', category_label: 'X', band: '5-9' },
  ])
  assert.deepEqual(grouped.top.map((i) => [i.slug, i.band]), [['home-repair', '10–19'], ['tutors', '5–9']])
  assert.deepEqual(grouped.open.map((i) => i.slug), ['home-repair'])
  assert.deepEqual(grouped.recurring.map((i) => i.slug), ['tutors'])
})
