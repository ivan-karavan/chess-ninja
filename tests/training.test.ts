import assert from 'node:assert/strict'
import test from 'node:test'
import { byId, lessons } from '../src/library.ts'
import {
  createProfile, openLine, answer, reply, giveHint, dayKey, streak, due,
  getLine, replay, importLine, restore, type Profile,
} from '../src/training.ts'

const italian = byId.get('italian/quiet')!
const sicilian = byId.get('sicilian/najdorf')!
const today = new Date(2026, 8, 1, 21).getTime()

test('legal deviations stay retryable and are recorded only once per missed position', () => {
  const p = openLine(createProfile(), italian, 'practice')
  const wrong = answer(answer(p, 'd4', today), 'c4', today)
  assert.equal(wrong.session.ply, 0)
  assert.equal(wrong.session.wrong, 'c4')
  assert.deepEqual(wrong.stats[italian.id].missed, [0])
  assert.deepEqual(wrong.calendar['2026-09-01'], { correct: 0, answers: 1, done: 0 })
  assert.equal(p.stats[italian.id], undefined)
  const fixed = answer(wrong, 'e4', today)
  assert.equal(fixed.session.ply, 1)
  assert.equal(fixed.session.wrong, undefined)
  assert.equal(fixed.session.correct, 0)
  assert.equal(fixed.calendar['2026-09-01'].answers, 1)
  assert.equal(fixed.calendar['2026-09-01'].correct, 0)
  assert.equal(answer(fixed, 'e5', today), fixed)
  assert.equal(reply(fixed, today).session.ply, 2)
  assert.equal(reply(p, today), p)
})

test('hint never reveals an exam move and an assisted answer does not count as clean', () => {
  const exam = openLine(createProfile(), italian, 'exam')
  assert.equal(giveHint(exam), exam)
  const help = giveHint(openLine(exam, italian, 'practice'))
  assert.ok(help.session.hint)
  const p = answer(help, 'e4', today)
  assert.equal(p.session.correct, 0)
  assert.equal(p.session.hint, false)
  assert.deepEqual(p.stats[italian.id].missed, [0])
})

function finish(p: Profile, at: number) {
  const line = getLine(p)
  for (const move of line.moves.slice(p.session.ply)) {
    const turn = p.session.ply % 2 ? 'b' : 'w'
    const next = turn === line.side ? answer(p, move, at) : reply(p, at)
    assert.equal(next.session.ply, p.session.ply + 1)
    p = next
  }
  return p
}

test('for black the computer starts, never earns points, and the final reply cannot repeat a result', () => {
  const p = openLine(createProfile(), sicilian, 'practice')
  assert.equal(answer(p, 'e4', today), p)
  const done = finish(p, today)
  assert.equal(done.session.correct, 7)
  assert.deepEqual(done.calendar[dayKey(today)], { answers: 7, correct: 7, done: 1 })
  assert.equal(done.stats[sicilian.id].done, 1)
  assert.equal(reply(done, today), done)
  assert.equal(answer(done, 'e5', today), done)
})

test('a mistake survives quitting, a clean retry removes it and schedules a later review', () => {
  const wrong = answer(openLine(createProfile(), italian, 'practice'), 'c4', today)
  const resumed = restore(JSON.stringify(wrong))
  assert.deepEqual(resumed, wrong)
  const done = finish(resumed, today)
  assert.equal(due(done, today)[0].id, italian.id)
  const clean = finish(openLine(done, italian, 'practice'), today)
  assert.deepEqual(clean.stats[italian.id].missed, [])
  assert.equal(due(clean, today).length, 0)
  assert.equal(due(clean, today + 86400000)[0].id, italian.id)
  assert.equal(clean.stats[italian.id].perfect, 1)
})

test('a late retry does not move the original failed attempt to a different day', () => {
  const p = answer(createProfile(), 'd4', today)
  const later = answer(restore(JSON.stringify(p)), 'e4', today + 86400000)
  assert.equal(later.calendar['2026-09-01']?.answers, 1)
  assert.equal(later.calendar['2026-09-02']?.answers ?? 0, 0)
  assert.equal(later.stats[italian.id].answers, 1)
  assert.equal(later.session.answers, 1)
})

test('starting in the middle grants no credit for the skipped moves', () => {
  const done = finish(openLine(createProfile(), italian, 'practice', 14), today)
  assert.equal(done.session.correct, 1)
  assert.equal(done.stats[italian.id].perfect, 0)
  assert.equal(done.stats[italian.id].done, 0)
})

test('a trap starts at the puzzle, can promote to a knight and includes opponent replies', () => {
  const t = byId.get('trap/lasker')!
  const p = openLine(createProfile(), t, 'practice')
  assert.equal(p.session.ply, 9)
  const done = finish(p, today)
  assert.equal(done.session.correct, 4)
  assert.equal(done.stats[t.id].perfect, 1)
  assert.equal(replay(t.moves, 14).get('g1')?.type, 'n')
  const ending = byId.get('trap/pin-gambit')!
  const last = finish(openLine(done, ending, 'exam'), today)
  assert.equal(last.stats[ending.id].done, 1)
  assert.equal(reply(last, today), last)
})

test('all guided sessions end with a completed result, without leaking help across lessons', () => {
  let profile = createProfile()
  for (const line of lessons) {
    profile = finish(openLine(profile, line, 'learn'), today)
    assert.equal(profile.stats[line.id].done, 1)
    assert.equal(profile.stats[line.id].perfect, 0)
  }
  assert.equal(profile.calendar[dayKey(today)].done, lessons.length)
})

test('streak spans consecutive local dates, even around midnight, then expires after a gap', () => {
  const p = createProfile()
  p.calendar = {
    '2026-08-31': { answers: 1, correct: 1, done: 0 },
    '2026-09-01': { answers: 3, correct: 2, done: 1 },
  }
  assert.equal(streak(p, new Date(2026, 8, 1, 0, 5).getTime()), 2)
  assert.equal(streak(p, new Date(2026, 8, 2, 0, 10).getTime()), 2)
  assert.equal(streak(p, new Date(2026, 8, 3, 0, 1).getTime()), 0)
})

test('importing a personal mainline accepts PGN and preserves the chosen colour and progress', () => {
  const own = importLine('Блиц', '1. e4 {центр} e5 2. Nf3 (2. Bc4) Nc6 3. Bb5 a6 *', 'b')
  assert.deepEqual(own.moves, ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'])
  const p = createProfile()
  p.custom.push(own)
  const done = finish(openLine(p, own, 'exam'), today)
  assert.deepEqual(restore(JSON.stringify(done)), done)
  assert.throws(() => importLine('Ошибка', '1. e4 e4', 'w'))
  assert.throws(() => importLine('Пас', '1. e4 --', 'w'))
  assert.throws(() => importLine('Нет хода', '1. e4', 'b'))
})

test('corrupt backups cannot put an invalid position on the board', () => {
  const profile = createProfile()
  assert.throws(() => restore('{"schema":1}'))
  assert.throws(() => restore('null'))
  assert.throws(() => restore(JSON.stringify({ ...profile, session: { ...profile.session, ply: 900 } })))
  assert.throws(() => restore(JSON.stringify({ ...profile, custom: [{ ...italian, moves: ['e9'] }] })))
  assert.throws(() => restore(JSON.stringify({ ...profile, stats: { [italian.id]: { missed: [-4] } } })))
  assert.throws(() => restore(JSON.stringify({ ...profile, calendar: { '2026-09-02': { correct: 10, answers: 2, done: 5 } } })))
})
