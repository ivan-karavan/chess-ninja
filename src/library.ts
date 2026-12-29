import type { Color } from 'chess.js'
import { white } from './data/white.ts'
import { black } from './data/black.ts'
import { tactics } from './data/tactics.ts'
import book from './data/book.json' with { type: 'json' }

export type { Course } from './data/course.ts'

export interface Line {
  id: string
  course: string
  name: string
  side: Color
  kind: 'lesson' | 'book' | 'trap' | 'custom'
  eco: string
  moves: string[]
  notes: string[]
  summary: string
  start: number
  task?: string
  defence?: string
  mate?: boolean
}

export const courses = white.flatMap((c, i) => black[i] ? [c, black[i]] : [c])
export const byCourse = new Map(courses.map(c => [c.id, c]))
export const lessons: Line[] = courses.flatMap(c => c.lessons.map(l => ({
  ...l, id: c.id + '/' + l.id, course: c.id, kind: 'lesson', side: c.side, eco: c.eco, start: 0,
})))
export const traps: Line[] = tactics.map(t => ({ ...t, eco: byCourse.get(t.course)!.eco }))

const known = new Set(lessons.map(l => l.course + ':' + l.moves.join(' ')))
const variations: Line[] = []
for (const [family, eco, name, san] of book) {
  const ids = family === 'vienna-gambit' && san.startsWith('e4 e5 Nc3 Nf6 f4 ')
    ? [family, 'vienna-counter'] : [family]
  for (const id of ids) {
    const course = byCourse.get(id)!
    const key = id + ':' + san
    if (known.has(key)) continue
    known.add(key)
    variations.push({
      id: key, course: id, eco, name, side: course.side, kind: 'book', start: 0,
      moves: san.split(' '), notes: [], summary: course.plan,
    })
  }
}

export const lines = [...lessons, ...variations, ...traps]
export const byId = new Map(lines.map(l => [l.id, l]))
export const studyLines = new Map(courses.map(c =>
  [c.id, lines.filter(l => l.course === c.id && l.kind !== 'trap')]))
