import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { retiredLessons } from '../src/data/legacy.ts'
import { courses, lessons, lines, studyLines, traps } from '../src/library.ts'

test('each course offers 5 to 15 lessons and explains every move by the learner', () => {
  assert.equal(courses.filter(c => c.side === 'w').length, 13)
  assert.equal(courses.filter(c => c.side === 'b').length, 10)
  for (const course of courses) {
    const study = studyLines.get(course.id)!
    assert.ok(study.length >= 5 && study.length <= 15, course.id)
    for (const line of study) {
      assert.equal(line.notes.length, Math.floor((line.moves.length + (line.side === 'w' ? 1 : 0)) / 2), line.name)
    }
  }
})

test('the offline analysis book stays available without filling the study queue', () => {
  const book = lines.filter(l => l.kind === 'book')
  assert.ok(new Set(book.map(l => l.moves.join(' '))).size > 500)
  assert.equal(new Set(lines.map(l => l.id)).size, lines.length)
  for (const course of courses) {
    const study = studyLines.get(course.id)!
    assert.deepEqual(study, lessons.filter(l => l.course === course.id))
    assert.equal(new Set(study.map(l => l.moves.join(' '))).size, study.length, course.id)
  }
})

test('the repertoire handles practical replies that require a change of plan', () => {
  for (const [id, branch] of [
    ['italian', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 O-O d6 c3 Bg4'],
    ['italian', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d5'],
    ['sicilian', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2'],
    ['sicilian', 'e4 c5 Bc4'],
    ['qga', 'd4 d5 c4 dxc4 Nf3 b5'],
    ['scandi', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bg4 h3 Bh5 g4'],
  ]) {
    const lesson = studyLines.get(id)!.find(l => l.moves.join(' ').startsWith(branch + ' '))
    assert.ok(lesson, id + ' is missing an answer to ' + branch)
    assert.ok(lesson.notes[Math.floor(branch.split(' ').length / 2)], lesson.id)
  }
})

test('every retired lesson points to a playable lesson of the same colour and opening', () => {
  for (const [id, [plies, replacement]] of retiredLessons) {
    const course = id.split('/')[0]
    const study = studyLines.get(course)!
    const next = study.find(l => l.id === replacement)
    assert.ok(next, id)
    assert.ok(!study.some(l => l.id === id), id)
    assert.equal(plies % 2, next.side === 'w' ? 1 : 0, id)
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
