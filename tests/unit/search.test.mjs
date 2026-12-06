// Search query handling and ranking (app side). Database matching, typo
// tolerance and privacy are tested in tests/db/search.test.mjs.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildGroups,
  meaningfulWordCount,
  MIN_WORDS_FOR_SUGGESTIONS,
  queryToGroups,
  tokenize,
} from '../../src/lib/search/query.ts'
import { excerpt, highlight, rankResults, similarityLabel } from '../../src/lib/search/rank.ts'

test('tokenize keeps meaningful words and drops filler', () => {
  assert.deepEqual(tokenize('Looking for a good maths tutor for my son, Class 8!'), ['maths', 'tutor', 'son', 'class'])
  assert.deepEqual(tokenize('Can anyone please recommend a reliable electrician?'), ['electrician'])
  assert.deepEqual(tokenize('   '), [])
  assert.deepEqual(tokenize('hi hello please'), [])
})

test('tokenize lower-cases, de-duplicates and keeps hyphenated words', () => {
  assert.deepEqual(tokenize('Fridge FRIDGE second-hand fridge'), ['fridge', 'second-hand'])
  assert.deepEqual(tokenize('Class 10 CBSE boards'), ['class', '10', 'cbse', 'boards'])
})

test('very long queries are cut, not rejected', () => {
  const words = tokenize('electrician '.repeat(500))
  assert.deepEqual(words, ['electrician'])
})

test('synonyms: the typed word comes first, alternatives follow', () => {
  assert.deepEqual(buildGroups(['ac', 'servicing']), ['ac|air conditioner|aircon', 'servicing'])
  assert.deepEqual(buildGroups(['tuition']), ['tuition|tutor|teacher|coaching'])
  assert.deepEqual(queryToGroups('Air conditioner not cooling').groups, ['air conditioner|ac|aircon', 'not', 'cooling'])
  assert.deepEqual(buildGroups(['tutor', 'tuition']), ['tutor|tuition|teacher|coaching'], 'one group per synonym set')
})

test('at most 8 groups are sent to the database', () => {
  const words = Array.from({ length: 20 }, (_, i) => `word${i}`)
  assert.equal(buildGroups(words).length, 8)
})

test('suggestions start after three meaningful words', () => {
  assert.equal(MIN_WORDS_FOR_SUGGESTIONS, 3)
  assert.equal(meaningfulWordCount('Need a tutor'), 1)
  assert.equal(meaningfulWordCount('Maths tutor Class 8'), 3)
})

const cand = (id, created, t, b = [], r = []) => ({ request_id: id, created_at: created, title_terms: t, body_terms: b, reply_terms: r })

test('ranking: title above description above reply, then coverage', () => {
  const groups = ['electrician', 'mcb']
  const ranked = rankResults(
    [
      cand('reply-only', '2026-12-05', [], [], ['electrician', 'mcb']),
      cand('body', '2026-12-04', [], ['electrician']),
      cand('title-one', '2026-12-03', ['electrician']),
      cand('title-both', '2026-01-01', ['electrician', 'mcb']),
    ],
    groups,
  )
  assert.deepEqual(ranked.map((r) => r.request_id), ['title-both', 'title-one', 'body', 'reply-only'])
  assert.deepEqual(ranked[0].matchedWords, ['electrician', 'mcb'])
  assert.equal(ranked[3].field, 'reply')
})

test('ranking ties: newest first, then id, every time', () => {
  const groups = ['tailor']
  const input = [
    cand('b', '2026-12-01', ['tailor']),
    cand('a', '2026-12-01', ['tailor']),
    cand('c', '2026-12-02', ['tailor']),
  ]
  const first = rankResults(input, groups).map((r) => r.request_id)
  assert.deepEqual(first, ['c', 'a', 'b'])
  assert.deepEqual(rankResults([...input].reverse(), groups).map((r) => r.request_id), first)
})

test('similarity labels are cautious and never claim duplicates', () => {
  assert.equal(similarityLabel('title', 3, 4), 'very-similar')
  assert.equal(similarityLabel('title', 1, 1), 'very-similar')
  assert.equal(similarityLabel('title', 1, 4), null, 'one word of four is too weak to suggest')
  assert.equal(similarityLabel('body', 2, 4), 'related')
  assert.equal(similarityLabel('reply', 1, 4), null)
  assert.equal(similarityLabel('reply', 2, 3), 'related')
  assert.equal(similarityLabel('title', 0, 3), null)
})

test('excerpts centre on the first matched word', () => {
  const text = 'A '.repeat(100) + 'Suresh the electrician rewired the whole flat and charged fairly. ' + 'B '.repeat(100)
  const cut = excerpt(text, ['electrician'], 80)
  assert.ok(cut.startsWith('…') && cut.endsWith('…'))
  assert.match(cut, /electrician/)
  assert.equal(excerpt('Short text', ['x']), 'Short text')
})

test('highlight marks words that start like a matched word', () => {
  const parts = highlight('Maths tutors for Class 10', ['maths', 'tutor'])
  assert.deepEqual(parts.filter((p) => p.match).map((p) => p.text), ['Maths', 'tutors'])
})

test('each matched word reports where it actually matched', () => {
  const [result] = rankResults(
    [cand('cockroaches', '2026-12-01', ['pest'], [], ['pest', 'control'])],
    ['pest|cockroach|termite', 'control'],
  )
  assert.equal(result.field, 'title')
  assert.deepEqual(result.matchedWhere, [
    { word: 'pest', field: 'title' },
    { word: 'control', field: 'reply' },
  ])
})
