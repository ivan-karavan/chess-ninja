import assert from 'node:assert/strict'
import test from 'node:test'
import { byId, lessons } from '../src/library.ts'
import {
  createProfile, openLine, changeMode, answer, reply, giveHint, dayKey, streak, due,
  completed, getLine, recordGuidance, replay, importLine, restore, shouldReveal, trainingHistory, trainingName, type Profile,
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

test('switching modes preserves the position, first attempt, hints and mistakes across reload', () => {
  const first = reply(answer(openLine(createProfile(), italian, 'practice', 4), 'Bc4', today), today)
  const helped = giveHint(giveHint(first, 'analysis'))
  const wrong = answer(helped, 'b4', today)
  const exam = restore(JSON.stringify(changeMode(wrong, 'exam')))
  assert.deepEqual(exam, { ...wrong, session: { ...wrong.session, mode: 'exam' } })
  assert.equal(shouldReveal(exam), false)
  assert.equal(giveHint(exam), exam)
  assert.equal(shouldReveal(changeMode(exam, 'learn')), true)
  assert.deepEqual(changeMode(exam, 'practice'), wrong)
  const fixed = answer(exam, 'c3', today)
  assert.equal(fixed.session.ply, 7)
  assert.equal(fixed.session.answers, 2)
  assert.equal(fixed.session.correct, 1)
  assert.equal(fixed.session.hints, 1)
  assert.deepEqual(fixed.stats[italian.id].missed, [6])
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

test('only independent answers earn a perfect review, regardless of the mode at completion', () => {
  const first = answer(createProfile(), 'e4', today)
  const legacy = { ...first, session: { ...first.session, guided: undefined } }
  for (const p of [first, restore(JSON.stringify(legacy))]) {
    const mixed = finish(changeMode(p, 'exam'), today)
    assert.equal(mixed.session.correct, 12)
    assert.equal(mixed.stats[italian.id].perfect, 0)
    assert.equal(mixed.stats[italian.id].done, 1)
    assert.equal(changeMode(mixed, 'practice').session.ply, italian.moves.length)
  }
  const practice = changeMode(createProfile(), 'practice')
  const done = finish(changeMode(answer(practice, 'e4', today), 'exam'), today)
  assert.equal(done.stats[italian.id].perfect, 1)
  const line = importLine('Первый ход', '1. e4 e5', 'w')
  const pending = answer(openLine({ ...practice, custom: [line] }, line, 'practice'), 'e4', today)
  assert.equal(reply(changeMode(pending, 'learn'), today).stats[line.id].perfect, 1)
})

test('looking up a new answer in Learn before an exam does not earn an independent review', () => {
  const line = byId.get('trap/smother')!
  const practice = openLine(createProfile(), line, 'practice')
  const preview = recordGuidance(changeMode(practice, 'learn'))
  assert.equal(shouldReveal(preview), true)
  const exam = changeMode(restore(JSON.stringify(preview)), 'exam')
  assert.equal(shouldReveal(exam), false)
  const done = finish(exam, today)
  assert.equal(done.session.correct, 1)
  assert.equal(done.stats[line.id].perfect, 0)
  assert.equal(done.stats[line.id].box, 0)
  const repeat = recordGuidance(changeMode(openLine(done, line, 'practice'), 'learn'))
  assert.equal(shouldReveal(repeat), false)
  assert.equal(finish(changeMode(repeat, 'exam'), today).stats[line.id].perfect, 1)
})

test('a delayed reply can reveal the first move for black after the mode switch', () => {
  const black = openLine(createProfile(), sicilian, 'practice')
  const waiting = changeMode(black, 'learn')
  assert.equal(recordGuidance(waiting), waiting)
  const shown = recordGuidance(reply(waiting, today))
  assert.equal(shouldReveal(shown), true)
  const exam = changeMode(shown, 'exam')
  assert.equal(finish(exam, today).stats[sicilian.id].perfect, 0)
})

test('learning guides new branches and tests the shared prefix for either colour', () => {
  const p = createProfile()
  assert.equal(shouldReveal(p), true)
  const evans = byId.get('italian/evans')!
  const dragon = byId.get('sicilian/dragon')!
  const twoKnights = byId.get('italian/two-knights')!
  assert.equal(shouldReveal(openLine(p, evans, 'learn', 4)), false)
  assert.equal(shouldReveal(openLine(p, evans, 'learn', 6)), true)
  assert.equal(shouldReveal(openLine(p, twoKnights, 'learn', 6)), true)
  assert.equal(shouldReveal(openLine(p, dragon, 'learn', 7)), false)
  assert.equal(shouldReveal(openLine(p, dragon, 'learn', 9)), true)
  assert.equal(shouldReveal(openLine(p, sicilian, 'learn', 1)), true)
  assert.equal(shouldReveal(openLine(p, sicilian, 'learn', 0)), false)
  const done = finish(p, today)
  assert.equal(shouldReveal(openLine(restore(JSON.stringify(done)), italian, 'learn')), false)
  assert.equal(shouldReveal(openLine(done, byId.get('ruy-lopez/closed')!, 'learn')), true)
})

test('revealing a correction lasts one turn and costs no extra attempt or manual hint', () => {
  const evans = byId.get('italian/evans')!
  for (const mode of ['learn', 'practice', 'exam'] as const) {
    const p = openLine(createProfile(), evans, mode)
    assert.equal(shouldReveal(p), false)
    const wrong = answer(p, 'd4', today)
    assert.equal(shouldReveal(wrong), mode !== 'exam')
    const retry = reply(answer(wrong, 'e4', today), today)
    assert.equal(shouldReveal(retry), false)
    assert.equal(retry.session.hints, 0)
    assert.equal(retry.session.answers, 1)
    assert.equal(retry.session.correct, 0)
    assert.equal(shouldReveal(giveHint(retry)), mode !== 'exam')
  }
})

test('learning a saved line only borrows a completed prefix from the same colour', () => {
  const p = createProfile()
  const white = importLine('A', '1. e4 e5 2. Nf3', 'w')
  const black = importLine('B', '1. e4 e5 2. Nf3', 'b')
  const other = importLine('C', '1. e4 e5 2. Nc3', 'w')
  p.custom.push(white, black, other)
  assert.equal(shouldReveal(openLine(p, other, 'learn')), true)
  const done = finish(openLine(p, white, 'learn'), today)
  assert.equal(shouldReveal(openLine(done, black, 'learn', 1)), true)
  assert.equal(shouldReveal(openLine(done, other, 'learn')), false)
  assert.equal(shouldReveal(openLine(done, other, 'learn', 2)), true)
})

test('a restart remembers only the prefix actually reached, even after reloading', () => {
  const first = reply(answer(createProfile(), 'e4', today), today)
  const restart = openLine(restore(JSON.stringify(first)), italian, 'learn')
  assert.equal(shouldReveal(restart), false)
  assert.equal(shouldReveal(reply(answer(restart, 'e4', today), today)), true)
  const partial = answer(openLine(createProfile(), italian, 'practice', 4), 'Bc4', today)
  assert.equal(shouldReveal(openLine(partial, italian, 'learn')), true)
})

test('old book sessions return to a lesson in the same course without losing history or queuing raw lines', () => {
  const old = byId.get('italian:e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4')!
  const played = finish(openLine(createProfile(), old, 'learn'), today)
  const loaded = restore(JSON.stringify(played))
  assert.equal(getLine(loaded).kind, 'lesson')
  assert.equal(getLine(loaded).course, 'italian')
  assert.deepEqual(loaded.calendar, played.calendar)
  assert.deepEqual(loaded.stats, played.stats)
  assert.deepEqual(due(loaded, today), [])
  assert.deepEqual(restore(JSON.stringify(loaded)), loaded)
})

test('a completed old lesson still teaches the new moves after the original finish', () => {
  const p = createProfile()
  p.session.ply = 15
  p.session.answers = p.session.correct = 8
  p.stats[italian.id] = {
    answers: 8, correct: 8, done: 1, perfect: 0, last: today, box: 0, next: today, missed: [],
    studied: [0, 2, 4, 6, 8, 10, 12, 14],
  }
  const loaded = restore(JSON.stringify(p))
  assert.equal(completed(loaded, italian), false)
  assert.equal(shouldReveal(openLine(loaded, italian, 'learn', 14)), false)
  const next = reply(loaded, today)
  assert.equal(next.session.ply, 16)
  assert.equal(shouldReveal(next), true)
  const done = finish(next, today)
  assert.equal(done.stats[italian.id].done, 2)
  assert.equal(completed(restore(JSON.stringify(done)), italian), true)
  assert.equal(shouldReveal(openLine(done, italian, 'learn', 16)), false)
})

test('a retired lesson keeps its history without crediting its replacement or returning to practice', () => {
  for (const [id, course, length] of [['stafford/open-king', 'stafford', 30], ['qga/greedy', 'qga', 23]] as const) {
    const p = createProfile()
    const answers = Math.ceil(length / 2)
    p.stars = [course]
    p.session = { ...p.session, id, mode: 'practice', ply: length, answers, correct: answers - 1 }
    p.stats[id] = {
      answers, correct: answers - 1, done: 1, perfect: 0, last: today, box: 0, next: today,
      completedPly: length, studied: [length - 1], missed: [length - 1],
    }
    p.calendar[dayKey(today)] = { answers, correct: answers - 1, done: 1 }
    const restored = restore(JSON.stringify(p))
    const next = getLine(restored)
    assert.equal(next.course, course)
    assert.notEqual(next.id, id)
    assert.equal(restored.session.mode, 'practice')
    assert.equal(restored.session.ply, 0)
    assert.ok(!completed(restored, next))
    assert.deepEqual(restored.calendar, p.calendar)
    assert.deepEqual(restored.stars, p.stars)
    assert.deepEqual(restored.stats, p.stats)
    assert.deepEqual(trainingHistory(restored), [])
    assert.deepEqual(due(restored, today), [])
    assert.deepEqual(restore(JSON.stringify(restored)), restored)
    p.stats[id].missed = [length - 2]
    assert.throws(() => restore(JSON.stringify(p)))
    p.stats[id].missed = [length + 1]
    assert.throws(() => restore(JSON.stringify(p)))
  }
})

test('pre-study-history backups remember exactly the original white and black moves', () => {
  for (const [line, last] of [[italian, 14], [sicilian, 13]] as const) {
    const p = createProfile()
    // Older versions saved totals across multiple attempts, including partial ones.
    p.stats[line.id] = { answers: 22, correct: 20, done: 2, perfect: 1, last: today, box: 1, next: today, missed: [] }
    const loaded = restore(JSON.stringify(p))
    for (let ply = last; ply >= 0; ply -= 2) {
      assert.equal(shouldReveal(openLine(loaded, line, 'learn', ply)), false, line.id + ' ' + ply)
    }
    assert.equal(shouldReveal(openLine(loaded, line, 'learn', last + 2)), true)
    assert.equal(completed(loaded, line), false)
    assert.equal(loaded.stats[line.id].perfect, 1)
  }
})

test('recall titles conceal special moves as well as coordinates', () => {
  const p = createProfile()
  p.custom.push(importLine('Взятие на проходе', '1. e4 a6 2. e5 d5 3. exd6', 'w'))
  for (const line of [...p.custom, byId.get('london/h-file')!, byId.get('french/queenside')!,
    byId.get('scotch/retreat')!, byId.get('scandi/queen-d8')!]) {
    assert.match(trainingName(openLine(p, line, 'exam'), line), /^Вариант №[1-9]\d*$/, line.id)
  }
})

test('a puzzle remembers moves from the critical position without marking the setup as studied', () => {
  const trap = byId.get('trap/stafford')!
  const p = openLine(createProfile(), trap, 'learn')
  assert.equal(shouldReveal(p), true)
  const after = reply(answer(p, 'Nxe4', today), today)
  const resume = openLine(restore(JSON.stringify(after)), trap, 'learn')
  assert.equal(shouldReveal(resume), false)
  assert.equal(shouldReveal(reply(answer(resume, 'Nxe4', today), today)), true)
  assert.equal(shouldReveal(reply(openLine(resume, trap, 'learn', 0), today)), true)
})

test('an exam mistake only becomes familiar after the player actually solves the position', () => {
  const trap = byId.get('trap/stafford')!
  const missed = answer(openLine(createProfile(), trap, 'exam'), 'h6', today)
  assert.equal(shouldReveal(openLine(missed, trap, 'learn')), true)
  const retry = answer(restore(JSON.stringify(missed)), 'Nxe4', today + 86400000)
  assert.equal(shouldReveal(openLine(retry, trap, 'learn')), false)
  assert.deepEqual(retry.calendar, missed.calendar)
  assert.equal(retry.session.answers, 1)
  assert.equal(retry.session.correct, 0)
})

test('analysis and a hint on the same position charge once, then leave the following turn clean', () => {
  const practice = openLine(createProfile(), italian, 'practice')
  const inspected = restore(JSON.stringify(giveHint(practice, 'analysis')))
  assert.equal(shouldReveal(inspected), false)
  assert.equal(giveHint(inspected, 'analysis'), inspected)
  const withHint = giveHint(inspected)
  assert.equal(shouldReveal(withHint), true)
  assert.equal(withHint.session.hints, 1)
  const next = reply(answer(withHint, 'e4', today), today)
  assert.equal(shouldReveal(next), false)
  assert.equal(answer(next, 'Nf3', today).session.correct, 1)
})

test('for black the computer starts, never earns points, and the final reply cannot repeat a result', () => {
  const p = openLine(createProfile(), sicilian, 'practice')
  assert.equal(answer(p, 'e4', today), p)
  const done = finish(p, today)
  assert.equal(done.session.correct, 12)
  assert.deepEqual(done.calendar[dayKey(today)], { answers: 12, correct: 12, done: 1 })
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
  const done = finish(openLine(createProfile(), italian, 'practice', italian.moves.length - 1), today)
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
  assert.throws(() => restore(JSON.stringify({ ...profile, session: { ...profile.session, inspected: 1 } })))
  assert.throws(() => restore(JSON.stringify({ ...profile, session: { ...profile.session, guided: 1 } })))
  const started = answer(profile, 'e4', today)
  started.stats[italian.id].studied = [99]
  assert.throws(() => restore(JSON.stringify(started)))
  assert.throws(() => restore(JSON.stringify({ ...profile, custom: [{ ...italian, moves: ['e9'] }] })))
  assert.throws(() => restore(JSON.stringify({ ...profile, stats: { [italian.id]: { missed: [-4] } } })))
  assert.throws(() => restore(JSON.stringify({ ...profile, calendar: { '2026-09-02': { correct: 10, answers: 2, done: 5 } } })))
})
