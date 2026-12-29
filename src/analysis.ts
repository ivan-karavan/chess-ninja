import type { Color } from 'chess.js'
import type { Line } from './library.ts'

export function variations(all: Line[], prefix: string[]) {
  const grouped = new Map<string, number>()
  const seen = new Set<string>()
  for (const { moves } of all) {
    if (moves.length <= prefix.length || !prefix.every((san, i) => moves[i] === san)) continue
    const key = moves.join(' ')
    if (seen.has(key)) continue
    seen.add(key)
    const san = moves[prefix.length]
    grouped.set(san, 1 + (grouped.get(san) ?? 0))
  }
  return Array.from(grouped, ([san, count]) => ({ san, count })).sort((a, b) => b.count - a.count)
}

export type Score = { depth: number; cp: number } | { depth: number; mate: number }

export function readScore(message: string, turn: Color): Score | undefined {
  const match = /^info depth (\d+) .*?score (cp|mate) (-?\d+)\b/.exec(message)
  if (!match || /upperbound|lowerbound/.test(message)) return
  const depth = Number(match[1])
  const value = Number(match[3]) * (turn === 'w' ? 1 : -1)
  return match[2] === 'mate' ? { depth, mate: value } : { depth, cp: value }
}
