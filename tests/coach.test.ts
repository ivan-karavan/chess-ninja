import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { byId, lines } from '../src/library.ts'
import { commentary, identify } from '../src/coach.ts'

function played(moves: string) {
  const b = new Chess()
  return moves.split(' ').map(m => b.move(m)).at(-1)!
}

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
