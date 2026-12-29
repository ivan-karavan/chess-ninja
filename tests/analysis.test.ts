import assert from 'node:assert/strict'
import test from 'node:test'
import { Chess } from 'chess.js'
import { byCourse, lines } from '../src/library.ts'
import outcomes from '../src/data/results.json' with { type: 'json' }
import { variations, readScore } from '../src/analysis.ts'

test('each real game sample is attached to its exact position and has legal replies', () => {
  for (const [id, sample] of Object.entries(outcomes)) {
    assert.ok(byCourse.has(id))
    const b = new Chess()
    for (const san of sample.moves.split(' ')) b.move(san, { strict: true })
    for (const [level, row] of Object.entries(sample.rows)) {
      const label = id + ' ' + level
      assert.ok(row.games >= 25, label)
      assert.ok(Math.abs(row.w + row.d + row.b - 100) < .16, label)
      for (const r of row.replies) {
        assert.ok(b.moves().includes(r.san), label + ' ' + r.san)
        assert.ok(r.pct >= 0 && r.pct <= 100)
      }
    }
  }
})

test('opening explorer only counts distinct continuations of the exact prefix', () => {
  const branch = variations(lines, ['e4', 'e5', 'Nf3', 'Nc6'])
  assert.ok(branch.find(m => m.san === 'Bc4')!.count > 10)
  assert.ok(branch.find(m => m.san === 'Bb5')!.count > 10)
  assert.ok(branch.every(m => m.san !== 'Nf3'))
  assert.deepEqual(variations([lines[0], lines[0]], ['e4']), [{ san: 'e5', count: 1 }])
  assert.deepEqual(variations([lines[0]], lines[0].moves), [])
})

test('the evaluation always uses White as its reference, including forced mates', () => {
  assert.deepEqual(readScore('info depth 11 seldepth 18 multipv 1 score cp -34 nodes 16589 pv c7c5', 'b'),
    { depth: 11, cp: 34 })
  assert.deepEqual(readScore('info depth 18 score mate 3 pv a1a2', 'b'), { depth: 18, mate: -3 })
  assert.deepEqual(readScore('info depth 8 score cp -115', 'w'), { depth: 8, cp: -115 })
  assert.equal(readScore('info depth 4 currmove e2e4', 'w'), undefined)
  assert.equal(readScore('info depth 9 score cp 55 lowerbound', 'w'), undefined)
})
