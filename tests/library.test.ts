import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { courses, lessons, lines, studyLines, traps } from '../src/library.ts'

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

test('the offline analysis book stays available without filling the study queue', () => {
  const book = lines.filter(l => l.kind === 'book')
  assert.ok(new Set(book.map(l => l.moves.join(' '))).size > 500)
  assert.equal(new Set(lines.map(l => l.id)).size, lines.length)
  assert.equal(studyLines.get('italian')!.length, 12)
  for (const course of courses) {
    const study = studyLines.get(course.id)!
    assert.ok(study.length >= 8 && study.length <= 12, course.id)
    assert.deepEqual(study, lessons.filter(l => l.course === course.id))
    assert.equal(new Set(study.map(l => l.moves.join(' '))).size, study.length, course.id)
  }
})

test('each course teaches distinct plans and positions, beginning with a recommended line', () => {
  for (const [id, study] of studyLines) {
    assert.equal(study[0].guide?.approach, 'Основа', id)
    assert.equal(study.filter(l => l.guide?.approach === 'Основа').length, 1, id)
    const positions = new Set<string>()
    for (const line of study) {
      const board = new Chess()
      for (const san of line.moves) board.move(san, { strict: true })
      assert.notEqual(board.turn(), line.side, line.id)
      assert.ok(line.notes.length >= 10 || board.isCheckmate(), line.id)
      assert.ok(line.notes.every(n => n.trim()), line.id)
      const position = board.fen().split(' ').slice(0, 4).join(' ')
      assert.ok(!positions.has(position), line.id + ' repeats an earlier final position')
      positions.add(position)
      assert.ok(!study.some(other => other !== line && line.moves.every((m, i) => other.moves[i] === m)), line.id)
    }
    for (const values of [study.map(l => l.name), study.map(l => l.guide?.goal),
      study.map(l => l.guide?.assessment), study.map(l => l.summary)]) {
      assert.ok(values.every(value => value?.trim()), id)
      assert.equal(new Set(values).size, study.length, id)
    }
  }
})

test('each example starts at the actual lesson finish and includes a playable answer', () => {
  for (const line of lessons) {
    const board = new Chess()
    for (const san of line.moves) board.move(san, { strict: true })
    const example = line.guide?.continuation
    assert.ok(example, line.id)
    assert.ok(board.isCheckmate() ? !example.length : example.length >= 2, line.id)
    for (const san of example) {
      assert.ok(!board.isGameOver() && san !== '--', line.id)
      assert.equal(board.move(san, { strict: true }).san, san, line.id)
    }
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
    const { from, moves, text } = trap.defence
    assert.ok(text && from >= 0 && from < trap.moves.length, trap.name)
    const board = new Chess()
    for (const san of trap.moves.slice(0, from)) board.move(san, { strict: true })
    assert.notEqual(board.turn(), trap.side, trap.name)
    assert.notEqual(moves[0], trap.moves[from], trap.name)
    assert.ok(moves.length >= 2, trap.name)
    for (const san of moves) assert.equal(board.move(san, { strict: true }).san, san, trap.name)
    assert.ok(!board.isCheckmate(), trap.name)
  }
})
