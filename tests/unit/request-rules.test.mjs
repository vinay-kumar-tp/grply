// Ask-form rules: contact-detail detection and the topic guess.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hasContactInfo } from '../../src/lib/requests/contact.ts'
import { guessCategory } from '../../src/lib/requests/category-guess.ts'

export const CONTACT_CASES = {
  blocked: [
    'Call me on 98450 12345',
    'WhatsApp +91-98450-12345',
    '+91 (984) 501-2345',
    'landline 080 2345 6789',
    'mail asha@gmail.com',
    'ASHA.K@Example.co.in',
  ],
  allowed: [
    'Budget around ₹68,000',
    'Class 8–12, flat C-1204, 2 hours',
    'Pincode 560011, 4th Block',
    'Between 6 and 9 pm, 2 days a week',
    'Year 2021, 9,000 km',
  ],
}

test('phone numbers and emails are detected', () => {
  for (const text of CONTACT_CASES.blocked) assert.equal(hasContactInfo(text), true, text)
})

test('prices, flats, pincodes and times are not mistaken for contact details', () => {
  for (const text of CONTACT_CASES.allowed) assert.equal(hasContactInfo(text), false, text)
})

test('topic guess picks an obvious category and stays quiet otherwise', () => {
  assert.equal(guessCategory('Maths tutor for Class 8'), 'tutors')
  assert.equal(guessCategory('Electrician for MCB tripping'), 'home-repair')
  assert.equal(guessCategory('Need a dog walker next week'), 'pets')
  assert.equal(guessCategory('Selling a second-hand sofa'), 'buy-sell')
  assert.equal(guessCategory('Hello'), null)
  assert.equal(guessCategory('Any thoughts on this?'), null)
})
