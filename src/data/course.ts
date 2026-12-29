import type { Color } from 'chess.js'

export interface Lesson {
  id: string
  name: string
  moves: string[]
  notes: string[]
  summary: string
}

export interface Course {
  id: string
  title: string
  side: Color
  eco: string
  idea: string
  plan: string
  danger: string
  lessons: Lesson[]
}

export function lesson(id: string, name: string, san: string, notes: string[], summary: string): Lesson {
  return { id, name, moves: san.split(' '), notes, summary }
}
