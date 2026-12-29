import type { Color } from 'chess.js'

export interface Guide {
  approach: 'Основа' | 'Надёжно' | 'Остро' | 'Рискованно' | 'Ошибка соперника'
  goal: string
  assessment: string
  continuation: string[]
}

export interface Lesson {
  id: string
  name: string
  moves: string[]
  notes: string[]
  summary: string
  guide: Guide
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

export function lesson(id: string, name: string, san: string, notes: string[],
  { summary, continuation, ...guide }: Omit<Guide, 'continuation'> & { summary: string; continuation: string }): Lesson {
  return {
    id, name, moves: san.split(' '), notes, summary,
    guide: { ...guide, continuation: continuation ? continuation.split(' ') : [] },
  }
}
