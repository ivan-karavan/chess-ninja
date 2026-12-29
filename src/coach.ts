import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js'
import { byCourse, type Line, lessons } from './library.ts'

const targetName: Record<PieceSymbol, string> = {
  p: 'пешку', n: 'коня', b: 'слона', q: 'ферзя', r: 'ладью', k: 'короля',
}
const center: Square[] = ['e4', 'd4', 'e5', 'd5']

// Only reuse a lesson's explanation for an identical move order. Similar
// positions with a different previous move can have very different threats.
function matches(line: Line, ply: number, san: string, candidate: { moves: string[] }) {
  return candidate.moves[ply] === san && line.moves.slice(0, ply).every((m, i) => m === candidate.moves[i])
}

export function identify(line: Line, ply: number, san: string) {
  if (ply < 2 || line.moves[ply] === san || line.kind === 'trap') return
  const ids = new Set(lessons.filter(l => matches(line, ply, san, l)).map(l => l.course))
  if (ids.size === 1 && !ids.has(line.course)) return byCourse.get([...ids][0])?.title
}

export function commentary(line: Line, ply: number, move: Move) {
  if (move.color === line.side) {
    const guide = line.kind === 'lesson' ? line : line.kind === 'book'
      ? byCourse.get(line.course)?.lessons.find(l => matches(line, ply, move.san, l)) : undefined
    const note = guide?.notes[Math.floor(ply / 2)]
    if (note) return note
  }

  const { san, to, from, piece, color } = move
  const start = san + ' — '
  if (san.endsWith('#')) return start + 'мат. От этого шаха нет защиты.'
  if (move.isKingsideCastle()) return start + 'короткая рокировка. Король на ' + to + ', ладья на f' + to[1] + '.'
  if (move.isQueensideCastle()) return start + 'длинная рокировка. Король на ' + to + ', ладья на d' + to[1] + '.'
  if (move.isEnPassant()) return start + 'взятие на проходе. Пешка с ' + to[0] + from[1] + ' снимается с доски.'
  if (move.promotion) return start + 'превращение пешки в ' + targetName[move.promotion] + (san.endsWith('+') ? ' с шахом.' : '.')
  if (san.endsWith('+')) return start + 'шах. Соперник должен защитить короля, прежде чем продолжать свой план.'

  const board = new Chess(move.after)
  const hits = (sq: Square) => board.attackers(sq, color).includes(to)
  const pieces = board.board().flat().filter(p => p && p.color !== color && p.type !== 'p' && hits(p.square))
  const a = pieces[0], b = pieces[1]
  if (a && b) return start + 'под ударом сразу две фигуры на ' + a.square + ' и ' + b.square + '.'
  if (a) return start + 'нападение на ' + targetName[a.type] + ' на ' + a.square + '.'
  if (move.captured) return start + 'забираем ' + targetName[move.captured] + ' на ' + to + ' ходом с ' + from + '.'
  const controls = center.filter(hits)
  if (controls.length) return start + 'с поля ' + to + ' контролируем ' + controls.join(' и ') + ' в центре.'
  if (piece === 'p') return start + 'пешка идёт с ' + from + ' на ' + to + ' и меняет пешечную структуру.'
  return start + 'перевод фигуры с ' + from + ' на ' + to + '.'
}
