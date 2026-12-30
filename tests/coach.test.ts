import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { replies } from '../src/data/replies.ts'
import { byId, lessons, lines, traps } from '../src/library.ts'
import { commentary, identify } from '../src/coach.ts'

function played(moves: string) {
  const b = new Chess()
  return moves.split(' ').map(m => b.move(m)).at(-1)!
}

test('the opponent can take the bait or avoid it at the very same fork', () => {
  const prefix = 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 '
  const capture = commentary(byId.get('fegatello/liver')!, 9, played(prefix + 'Nxd5'))
  assert.match(capture, /ловушк/i)
  assert.doesNotMatch(capture, /f7/)
  const defence = commentary(byId.get('fegatello/polerio')!, 9, played(prefix + 'Na5'))
  assert.match(defence, /слон/)
  assert.match(defence, /избега|обход|уходят от|не попада/)
  assert.doesNotMatch(defence, /b5/)
})

test('taking the queen, not merely playing the opening, springs the mating trap', () => {
  const stafford = byId.get('trap/stafford')!
  const accepted = commentary(stafford, 6, played('e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6'))
  assert.match(accepted, /гамбит/)
  assert.doesNotMatch(accepted, /ошибк|ловушк/i)
  const greedy = commentary(stafford, 12, played('e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5 Bg5 Nxe4 Bxd8'))
  assert.match(greedy, /ловушк/i)
  assert.match(greedy, /ферз/)
  assert.doesNotMatch(greedy, /f2/)
})

test('an unconventional retreat has a reason and is not automatically a mistake', () => {
  const line = byId.get('italian/hungarian')!
  const note = commentary(line, 9, played('e4 e5 Nf3 Nc6 Bc4 Be7 d4 d6 d5 Nb8'))
  assert.match(note, /необычн|нестандартн/i)
  assert.match(note, /кон[яью]|конь/i)
  assert.doesNotMatch(note, /ошибк|ловушк|d3/i)
})

test('outside the repertoire the coach describes the other side without borrowing a trap or the next move', () => {
  const moves = 'e4 d5 exd5 Nf6 c4 Nxd5'.split(' ')
  const line = { ...lessons[0], kind: 'custom' as const, course: 'custom', moves: [...moves, 'd4'], notes: [] }
  const note = commentary(line, 5, played(moves.join(' ')))
  assert.match(note, /пешк|конь/i)
  assert.doesNotMatch(note, /ловушк|забираем|атакуем|контролируем|d4/i)
})

test('a personal continuation can make a shared opponent note give away the answer', () => {
  const prefix = 'e4 e5 Nf3 Nc6'
  const line = { ...lessons[0], kind: 'custom' as const, course: 'custom', notes: [] }
  const explain = (next: string) => commentary({ ...line, moves: [...prefix.split(' '), next] }, 3, played(prefix))
  assert.match(explain('Bc4'), /защищает.*e5/)
  assert.doesNotMatch(explain('Nxe5'), /e5/)
  assert.match(explain('Nxe5'), /d4/)
})

test('an opponent en passant capture explains why our pawn disappeared', () => {
  const prefix = 'e4 a6 e5 d5 exd6'
  const line = { ...lessons[0], side: 'b' as const, moves: prefix.split(' '), course: 'custom', notes: [] }
  assert.match(commentary(line, 4, played(prefix)), /соперник.*взял.*d5.*на проходе/i)
})

test('all lesson and trap replies have a matching explanation without giving away the next move', () => {
  const covered = new Set<string>()
  for (const line of [...lessons, ...traps]) {
    const board = new Chess()
    for (const [ply, san] of line.moves.entries()) {
      const move = board.move(san)
      if (move.color === line.side) continue
      const key = line.moves.slice(0, ply + 1).join(' ')
      const note = commentary(line, ply, move)
      assert.ok(replies[key]?.trim(), 'Missing opponent note for ' + key)
      assert.equal(note, replies[key], line.id + ' ' + key)
      const next = line.moves[ply + 1]
      if (next) {
        const destination = next.match(/[a-h][1-8]/g)?.at(-1)
        assert.ok(!note.includes(destination ?? 'рокировк'), key + ' gives away ' + next)
      }
      covered.add(key)
    }
  }
  assert.deepEqual(new Set(Object.keys(replies)), covered)
})

test('the coach reuses notes only while the guided prefix still matches', () => {
  const italian = byId.get('italian/quiet')!
  const book = lines.find(l => l.kind === 'book' && l.course === 'italian' && l.moves.slice(0,5).join(' ') === 'e4 e5 Nf3 Nc6 Bc4')!
  assert.equal(commentary(book, 4, played('e4 e5 Nf3 Nc6 Bc4')), italian.notes[2])
  assert.match(commentary(book, 4, played('e4 e5 Nf3 Nc6 Bb5')), /c6/)
  assert.match(commentary(book, 3, played('e4 e5 Nf3 Nc6')), /c6/)
})

test('fallback explanations distinguish mate, castling, en passant and a fork', () => {
  const line = { ...lines[0], course: 'custom', notes: [] }
  function explain(san: string) {
    return commentary(line, san.split(' ').length - 1, played(san))
  }
  assert.match(explain('f3 e5 g4 Qh4#'), /мат/)
  assert.match(explain('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O'), /рокировк/)
  assert.match(explain('e4 a6 e5 d5 exd6'), /на проходе/)
  const fork = explain('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 Bc5 Nxf7')
  assert.match(fork, /d8/)
  assert.match(fork, /h8/)
})

test('known deviations identify a different opening without relabelling a shared prefix', () => {
  const it = byId.get('italian/quiet')!
  assert.equal(identify(it, 4, 'Bb5'), 'Испанская партия')
  assert.equal(identify(it, 0, 'd4'), undefined)
  assert.equal(identify(it, 4, 'Bc4'), undefined)
})

test('a deviation is explained by what was actually played, including a sibling variation', () => {
  const quiet = byId.get('italian/quiet')!
  const bishop = commentary(quiet, 4, played('e4 e5 Nf3 Nc6 Bb5'))
  assert.match(bishop, /c6/)
  assert.doesNotMatch(bishop, /f7/)
  const gambit = commentary(quiet, 6, played('e4 e5 Nf3 Nc6 Bc4 Bc5 b4'))
  assert.match(gambit, /слон/)
  assert.doesNotMatch(gambit, /[Пп]одготовьте/)
  assert.equal(identify(quiet, 6, 'b4'), 'Гамбит Эванса')
})

test('a concrete reply explains an undefended sacrifice or mate in one', () => {
  const italian = byId.get('italian/quiet')!
  const loss = commentary(italian, 4, played('e4 e5 Nf3 Nc6 Nxe5'))
  assert.match(loss, /Nxe5/)
  assert.match(loss, /ответ|отыграть|защит|взять|забрать/)
  const own = { ...italian, kind: 'custom' as const, moves: ['f3', 'e5', 'e4'], course: 'custom', notes: [] }
  const mate = commentary(own, 2, played('f3 e5 g4'))
  assert.match(mate, /Qh4#/)
  const exposed = commentary(italian, 8, played('e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 h3'))
  assert.match(exposed, /Nxe4/)
  assert.doesNotMatch(commentary(italian, 8, played('e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3')), /Nxe4/)
})

test('winning the capturing pawn back does not make a queen trade equal', () => {
  const caro = byId.get('caro/advance')!
  const note = commentary(caro, 5, played('e4 c6 d4 d5 e5 Qd6'))
  assert.match(note, /exd6/)
  assert.match(note, /ферзя за пешку/)
})

test('a trade explains the material loss without printing the pending answer in the example', () => {
  const scotch = byId.get('scotch/classic')!
  const note = commentary(scotch, 6, played('e4 e5 Nf3 Nc6 d4 exd4 Qxd4'))
  assert.match(note, /ферзя за пешку и коня/)
  assert.doesNotMatch(note, /Nxd4/)
  const caro = byId.get('caro/advance')!
  const trade = commentary(caro, 13, played('e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O Nc6 c3 Nxd4'))
  assert.match(trade, /коня за две пешки/)
  assert.doesNotMatch(trade, /cxd4/)
})

test('promoting to a queen in the Lasker trap misses the check', () => {
  const line = byId.get('trap/lasker')!
  const note = commentary(line, 13, played('d4 d5 c4 e5 dxe5 d4 e3 Bb4+ Bd2 dxe3 Bxb4 exf2+ Ke2 fxg1=Q'))
  assert.match(note, /шаха|шахом/)
  assert.doesNotMatch(note, /fxg1=N/)
})

test('the coach gives positional reasons for quiet moves outside a lesson', () => {
  const own = { ...lines[0], kind: 'custom' as const, course: 'custom', notes: [] }
  assert.match(commentary(own, 0, played('a3')), /b4/)
  assert.match(commentary(own, 0, played('d4')), /c1/)
  assert.match(commentary(own, 2, played('e4 e5 Be2')), /рокировк/)
})

test('a different central pawn frees a different bishop and leaves the intended one blocked', () => {
  const quiet = byId.get('italian/quiet')!
  const other = commentary(quiet, 0, played('d4'))
  assert.match(other, /c1/)
  assert.match(other, /f1/)
  assert.match(other, /заперт|закрыт/)
})

test('a book continuation can change which part of the shared lesson would give the answer away', () => {
  const prefix = 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3'
  const book = lines.find(l => l.kind === 'book' && l.course === 'italian'
    && l.moves.join(' ').startsWith(prefix + ' Nf6 d4'))!
  const note = commentary(book, 6, played(prefix))
  assert.doesNotMatch(note, /d4/)
  assert.match(note, /[Пп]ешк|центр|контрол/)
  const own = { ...book, course: 'custom', kind: 'custom' as const, moves: ['c4','e6','Nc3','Nf6','e4'] }
  const explanation = commentary(own, 2, played('c4 e6 Nc3'))
  assert.doesNotMatch(explanation, /e4/)
  assert.match(explanation, /d5/)
})

test('each lesson and combination explains the move just played, including the last one', () => {
  for (const line of [...lessons, ...traps]) {
    const board = new Chess()
    for (const [ply, san] of line.moves.entries()) {
      const move = board.move(san)
      if (ply < line.start || move.color !== line.side) continue
      const text = commentary(line, ply, move)
      assert.equal(text, line.notes[Math.floor((ply - line.start) / 2)], line.id + ' ' + san)
      assert.doesNotMatch(text, /^(?:Сыграйте|Поставьте|Защитите|Атакуйте|Займите|Развейте|Выведите) /, line.id + ' ' + san)
      const next = line.moves[ply + 2]
      if (next) {
        const destination = next.match(/[a-h][1-8]/g)?.at(-1)
        const spoiler = destination ? text.includes(destination) : text.includes('рокировк')
        assert.ok(!spoiler, line.id + ' gives away ' + next)
      }
    }
  }
})
