import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { courses, lines, traps } from '../src/library.ts'

test('all courses have a playable core and both colours are represented', () => {
  assert.equal(courses.filter(c => c.side === 'w').length, 13)
  assert.equal(courses.filter(c => c.side === 'b').length, 10)
  for (const course of courses) {
    const lessons = lines.filter(l => l.course === course.id && l.kind === 'lesson')
    assert.ok(lessons.length >= 2, course.id)
    for (const line of lessons) {
      assert.ok(line.moves.length >= 9, line.name)
      assert.equal(line.notes.length, Math.floor((line.moves.length + (line.side === 'w' ? 1 : 0)) / 2), line.name)
    }
  }
})

test('the offline library contains over 500 distinct lines, with stable unique keys', () => {
  assert.ok(new Set(lines.map(l => l.moves.join(' '))).size > 500)
  assert.equal(new Set(lines.map(l => l.id)).size, lines.length)
  for (const course of courses) {
    const study = lines.filter(l => l.course === course.id && l.kind !== 'trap')
    assert.equal(new Set(study.map(l => l.moves.join(' '))).size, study.length, course.id)
  }
})

test('every line is legal SAN, introduces a user turn, and belongs to a real course', () => {
  const invalid: string[] = []
  for (const line of lines) {
    assert.ok(courses.some(c => c.id === line.course), line.id)
    assert.ok(line.start >= 0 && line.start < line.moves.length)
    const board = new Chess()
    for (const [ply, move] of line.moves.entries()) {
      if (ply === line.start && line.kind === 'trap') assert.equal(board.turn(), line.side, line.name)
      try {
        const played = board.move(move, { strict: true })
        if (played.san !== move || move === '--') invalid.push(line.name + ' ' + move + ' → ' + played.san)
      } catch {
        invalid.push(line.name + ' / ' + line.moves.slice(0, ply + 1).join(' '))
        break
      }
    }
    if (line.mate && !board.isCheckmate()) invalid.push(line.name + ' без мата')
  }
  assert.deepEqual(invalid, [])
})

test('traps are concrete tactics with a diagnosis and a defence', () => {
  assert.ok(traps.length >= 16)
  assert.ok(traps.some(t => t.side === 'w' && t.mate))
  assert.ok(traps.some(t => t.side === 'b' && t.mate))
  for (const trap of traps) {
    assert.ok(trap.start > 0 && trap.summary && trap.defence, trap.name)
  }
})
