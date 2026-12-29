import { Chess, type Color } from 'chess.js'
import { byCourse, byId, lessons, type Line } from './library.ts'

export const modes = { learn: 'Обучение', practice: 'Практика', exam: 'Экзамен' } as const
export type Mode = keyof typeof modes
export type Palette = 'sage' | 'wood' | 'slate'
export type Level = 'easy' | 'normal' | 'hard'
export interface Settings {
  sound: boolean
  haptics: boolean
  coordinates: boolean
  markers: boolean
  arrows: boolean
  palette: Palette
  delay: number
  level: Level
}

export interface Session {
  id: string
  mode: Mode
  start: number
  ply: number
  answers: number
  correct: number
  errors: number
  hints: number
  wrong?: string
  hint: boolean
}

export interface Duel {
  side: Color
  start: number
  moves: string[]
  resigned: boolean
}

export interface Counts { answers: number; correct: number; done: number }
export interface Result extends Counts {
  perfect: number
  missed: number[]
  last: number
  box: number
  next: number
}

export interface Profile {
  schema: 1
  session: Session
  duel?: Duel
  settings: Settings
  stars: string[]
  custom: Line[]
  stats: Record<string, Result>
  calendar: Record<string, Counts>
}

const zero: Counts = { answers: 0, correct: 0, done: 0 }
const intervals = [0, 1, 3, 7, 14, 30, 60]

function session(line: Line, mode: Mode, start: number): Session {
  return {
    id: line.id, mode, start, ply: start,
    answers: 0, correct: 0, errors: 0, hints: 0, hint: false,
  }
}

export function createProfile(): Profile {
  return {
    schema: 1, session: session(lessons[0], 'learn', 0),
    settings: {
      sound: true, haptics: true, coordinates: true, markers: true,
      arrows: true, palette: 'sage', delay: 500, level: 'normal',
    },
    stars: [], custom: [], stats: {}, calendar: {},
  }
}

export function findLine(profile: Profile, id: string) {
  return byId.get(id) ?? profile.custom.find(l => l.id === id)
}

export function getLine(p: Profile) {
  return findLine(p, p.session.id)!
}

export function openLine(p: Profile, line: Line, mode: Mode, start = line.start): Profile {
  return { ...p, session: session(line, mode, start) }
}

export function replay(moves: string[], ply = moves.length) {
  const chess = new Chess()
  for (const move of moves.slice(0, ply)) chess.move(move, { strict: true })
  return chess
}

export function dayKey(at: number) {
  const d = new Date(at)
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}

export function streak(p: Profile, now = Date.now()) {
  const day = new Date(now)
  const previous = () => day.setDate(day.getDate() - 1)
  const active = () => p.calendar[dayKey(day.getTime())]?.answers > 0
  if (!active()) previous()
  let n = 0
  while (active()) {
    n++
    previous()
  }
  return n
}

export function due(p: Profile, now = Date.now()) {
  return Object.entries(p.stats)
    .filter(([, r]) => r.missed.length > 0 || (r.done > 0 && r.next <= now))
    .sort(([, a], [, b]) => b.missed.length - a.missed.length || a.next - b.next)
    .map(([id]) => findLine(p, id)!)
}

export function isUserTurn(line: Line, ply: number) {
  return ply < line.moves.length && line.side === (ply % 2 ? 'b' : 'w')
}

function progress(p: Profile, now: number): Result {
  const saved = p.stats[p.session.id]
  return saved ? { ...saved, last: now }
    : { ...zero, missed: [], perfect: 0, box: 0, next: 0, last: now }
}

function advance(p: Profile, line: Line, now: number, user: boolean, wrong?: string): Profile {
  const s = p.session
  const next = { ...s }
  if (wrong) {
    next.wrong = wrong
    next.errors++
  } else {
    next.ply++
    next.hint = false
    delete next.wrong
  }
  // Charge the first attempt to the day it was played, even if a retry
  // happens after restarting the app or crossing midnight.
  const first = user && !s.wrong
  const complete = next.ply === line.moves.length && s.start <= line.start
  if (!first && !complete) return { ...p, session: next }
  const entry = progress(p, now)
  const day = dayKey(now)
  const counts = { ...(p.calendar[day] ?? zero) }
  if (first) {
    next.answers++
    entry.answers++
    counts.answers++
    if (!wrong && !s.hint) {
      next.correct++
      entry.correct++
      counts.correct++
      if (s.mode !== 'learn') entry.missed = entry.missed.filter(i => i !== s.ply)
    } else if (!entry.missed.includes(s.ply)) {
      entry.missed = [...entry.missed, s.ply]
    }
  }

  if (complete) {
    entry.done++
    counts.done++
    const clean = s.mode !== 'learn' && next.correct === next.answers
    if (clean) entry.perfect++
    entry.box = clean ? Math.min(entry.box + 1, intervals.length - 1) : 0
    const review = new Date(now)
    review.setDate(review.getDate() + intervals[entry.box])
    entry.next = review.getTime()
  }
  return {
    ...p, session: next, stats: { ...p.stats, [line.id]: entry },
    calendar: { ...p.calendar, [day]: counts },
  }
}

// Only legal SAN from the board reaches this boundary. A different legal move
// is a deviation from the selected line, not necessarily a bad chess move.
export function answer(p: Profile, san: string, now: number): Profile {
  const line = getLine(p)
  const s = p.session
  if (!isUserTurn(line, s.ply)) return p
  return advance(p, line, now, true, line.moves[s.ply] === san ? undefined : san)
}

export function reply(p: Profile, now: number): Profile {
  const line = getLine(p)
  const ply = p.session.ply
  if (ply >= line.moves.length || isUserTurn(line, ply)) return p
  return advance(p, line, now, false)
}

export function giveHint(p: Profile): Profile {
  const s = p.session
  if (s.mode === 'exam' || s.hint || !isUserTurn(getLine(p), s.ply)) return p
  return { ...p, session: { ...s, hint: true, hints: s.hints + 1 } }
}

function personal(name: string, moves: string[], side: Color): Line {
  if (!name.trim() || !['w', 'b'].includes(side) || moves.length < (side === 'w' ? 1 : 2)
    || moves.includes('--')) throw new Error('Нужны название и хотя бы один ход за выбранный цвет.')
  return {
    id: 'my/' + side + '/' + moves.join(' '), name: name.trim(), side,
    course: 'custom', kind: 'custom', eco: 'PGN', moves, notes: [], start: 0,
    summary: 'Повторите линию по памяти или доиграйте позицию с компьютером.',
  }
}

export function importLine(name: string, pgn: string, side: Color) {
  const chess = new Chess()
  chess.loadPgn(pgn.trim())
  if (chess.getHeaders().FEN) throw new Error('Нужна запись из начальной позиции.')
  return personal(name, chess.history(), side)
}

function validate(valid: unknown): asserts valid {
  if (!valid) throw new Error('Неверный формат резервной копии.')
}

const count = (n: unknown) => Number.isSafeInteger(n) && Number(n) >= 0
const validCounts = (c: Counts) => count(c.answers) && count(c.correct) && count(c.done) && c.correct <= c.answers
const validSide = (s: Color) => s === 'w' || s === 'b'

export function restore(raw: string): Profile {
  const p: Profile = JSON.parse(raw)
  validate(p?.schema === 1 && Array.isArray(p.custom) && Array.isArray(p.stars))
  validate(p.stars.every(id => byCourse.has(id)))
  p.custom = p.custom.map(l => {
    validate(Array.isArray(l.moves) && l.moves.every(m => typeof m === 'string'))
    const saved = personal(l.name, replay(l.moves).history(), l.side)
    validate(saved.id === l.id)
    return saved
  })
  validate(new Set(p.custom.map(l => l.id)).size === p.custom.length)
  const s = p.session
  const line = getLine(p)
  validate(line && Object.hasOwn(modes, s.mode) && count(s.ply) && count(s.start)
    && s.start <= s.ply && s.ply <= line.moves.length && s.start < line.moves.length
    && count(s.answers) && count(s.correct) && s.correct <= s.answers && count(s.errors)
    && count(s.hints) && typeof s.hint === 'boolean' && (s.wrong == null || typeof s.wrong === 'string'))
  const prefs = p.settings
  validate(['sage', 'wood', 'slate'].includes(prefs.palette)
    && ['easy', 'normal', 'hard'].includes(prefs.level) && [200, 500, 900].includes(prefs.delay))
  validate([prefs.sound, prefs.haptics, prefs.coordinates, prefs.markers, prefs.arrows]
    .every(v => typeof v === 'boolean'))
  validate(p.stats && typeof p.stats === 'object' && !Array.isArray(p.stats))
  validate(p.calendar && typeof p.calendar === 'object' && !Array.isArray(p.calendar))
  for (const [id, r] of Object.entries(p.stats)) {
    const record = findLine(p, id)
    validate(record && validCounts(r) && count(r.perfect) && r.perfect <= r.done && count(r.box)
      && r.box < intervals.length && count(r.last) && count(r.next)
      && Array.isArray(r.missed) && r.missed.every(i => count(i) && isUserTurn(record, i)))
  }
  for (const [date, c] of Object.entries(p.calendar)) {
    validate(/^\d{4}-\d{2}-\d{2}$/.test(date) && validCounts(c))
  }
  if (p.duel !== undefined) {
    const d = p.duel
    validate(validSide(d.side) && count(d.start) && Array.isArray(d.moves) && d.start <= d.moves.length
      && typeof d.resigned === 'boolean' && d.moves.every(m => typeof m === 'string' && m !== '--'))
    d.moves = replay(d.moves).history()
  }
  return p
}
