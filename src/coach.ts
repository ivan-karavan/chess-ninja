import { Chess, SQUARES, type Move, type PieceSymbol, type Square } from 'chess.js'
import { byCourse, type Line, lessons } from './library.ts'

const targetName: Record<PieceSymbol, string> = {
  p: 'пешку', n: 'коня', b: 'слона', q: 'ферзя', r: 'ладью', k: 'короля',
}
const center: Square[] = ['e4', 'd4', 'e5', 'd5']
const value: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

// Only reuse a lesson's explanation for an identical move order. Similar
// positions with a different previous move can have very different threats.
function matches(line: Line, ply: number, san: string, candidate: { moves: string[] }) {
  return candidate.moves[ply] === san && line.moves.slice(0, ply).every((m, i) => m === candidate.moves[i])
}

export function identify(line: Line, ply: number, san: string) {
  if (line.moves[ply] === san || line.kind === 'trap') return
  const alternatives = lessons.filter(l => l.side === line.side && matches(line, ply, san, l))
  const siblings = alternatives.filter(l => l.course === line.course)
  if (siblings.length === 1) return siblings[0].name
  // An accepted and a declined gambit have the same name until the reply.
  const branch = siblings[0]?.name.split(' · ')[0]
  if (branch && siblings.every(l => l.name.split(' · ')[0] === branch)) return branch
  const ids = new Set(alternatives.map(l => l.course))
  if (ids.size === 1 && !siblings.length) return byCourse.get(alternatives[0].course)?.title
}

// Only report a concrete reply. A playable alternative or even a sacrifice
// outside the repertoire isn't necessarily a mistake in a game.
function counterplay(board: Chess, move: Move, expected: string) {
  const replies = board.moves({ verbose: true })
  const mate = replies.find(m => m.san.endsWith('#'))
  if (mate) return 'Соперник может сразу поставить мат ходом ' + mate.san + '.'
  let loss = 0
  let warning: string | undefined
  // A quiet move can leave another piece hanging. During an exchange
  // only consider a direct recapture on the square of the original move.
  for (const reply of replies) {
    if (!reply.captured || (move.captured && reply.to !== move.to)) continue
    const cost = value[reply.captured] - (move.captured ? value[move.captured] : 0)
    if (cost <= loss) continue
    const takeBack = new Chess(reply.after).moves({ verbose: true }).find(m => m.to === reply.to && m.captured)
    const net = cost - (takeBack ? value[reply.piece] : 0)
    if (net <= loss) continue
    loss = net
    if (!takeBack) {
      const how = reply.san === expected ? '' : ' ходом ' + reply.san
      warning = 'Соперник может взять ' + targetName[reply.captured] + how + '. Брать в ответ нечем.'
    } else {
      const gain = move.captured === 'p' && reply.piece === 'p' ? 'две пешки'
        : (move.captured ? targetName[move.captured] + ' и ' : '') + targetName[reply.piece]
      const sequence = reply.san === expected || takeBack.san === expected
        ? 'При размене' : 'После ' + reply.san + ' ' + takeBack.san
      warning = sequence + ' вы отдаёте ' + targetName[reply.captured] + ' за ' + gain + '.'
    }
  }
  return warning
}

export function commentary(line: Line, ply: number, move: Move) {
  const { san, to, from, piece, color } = move
  // After a deviation the player retries this position. After a correct
  // move the note stays visible while they work out their next move.
  const correct = san === line.moves[ply]
  const pending = color === line.side ? line.moves[correct ? ply + 2 : ply] : undefined
  const destination = pending?.match(/[a-h][1-8]/g)?.at(-1) as Square | undefined
  const castleNext = pending?.startsWith('O-O')
  if (color === line.side && ply >= line.start) {
    const note = correct && line.notes[Math.floor((ply - line.start) / 2)]
    if (note) return note
    if (line.kind !== 'trap') {
      const guide = byCourse.get(line.course)?.lessons.find(l => matches(line, ply, san, l))
      const shared = guide?.notes[Math.floor(ply / 2)]
      if (shared && !(destination && shared.includes(destination)) && !(castleNext && shared.includes('рокировк'))) {
        return shared
      }
    }
  }
  if (san.endsWith('#')) return 'Это мат. У соперника нет защиты от шаха.'
  if (move.isEnPassant()) return 'Пешку с ' + to[0] + from[1] + ' можно взять на проходе только сейчас, сразу после её хода на два поля.'
  const board = new Chess(move.after)
  if (color === line.side && !correct) {
    if (move.promotion && /[+#]$/.test(line.moves[ply]) && !san.endsWith('+')) {
      return 'Превращение в ' + targetName[move.promotion] + ' не даёт шаха. У соперника есть время на защиту.'
    }
    const risk = counterplay(board, move, line.moves[ply])
    if (risk) return risk
  }
  if (move.isKingsideCastle()) return 'Короткая рокировка. Король на ' + to + ', ладья на f' + to[1] + '.'
  if (move.isQueensideCastle()) return 'Длинная рокировка. Король на ' + to + ', ладья на d' + to[1] + '.'
  if (move.promotion) return 'Пешка превращается в ' + targetName[move.promotion] + (san.endsWith('+') ? ' с шахом.' : '.')

  const hits = (sq: Square) => sq !== destination && board.attackers(sq, color).includes(to)
  const targets = board.board().flat().filter(p => p && p.color !== color && hits(p.square))
  const [a, b] = targets.filter(p => p?.type !== 'p')
  if (a && b) return 'Под ударом сразу две фигуры на ' + a.square + ' и ' + b.square + '.'
  if (san.endsWith('+')) return 'Шах вынуждает соперника сначала защитить короля.'
  if (a) return 'С поля ' + to + ' атакуем ' + targetName[a.type] + ' на ' + a.square + '.'
  if (move.captured) return 'Забираем ' + targetName[move.captured] + ' на ' + to + '.'
  if (targets[0]) return 'С поля ' + to + ' атакуем пешку ' + targets[0].square + '.'

  const back = color === 'w' ? '1' : '8'
  const controls = center.filter(hits)
  if (piece === 'p' && from[1] === (color === 'w' ? '2' : '7') && 'bdeg'.includes(from[0])) {
    const bishop = (('bd'.includes(from[0]) ? 'c' : 'f') + back) as Square
    const home = board.get(bishop)
    if (bishop !== destination && home?.type === 'b' && home.color === color) {
      if (ply === 0 && !correct) {
        const file = line.moves[0][0]
        if (file === 'e' && bishop === 'c1') return 'Слон c1 свободен, но слон f1 пока заперт.'
        if (file === 'd' && bishop === 'f1') return 'Слон f1 свободен, но слон c1 пока заперт.'
      }
      const control = controls.length ? 'контролирует ' + controls.join(' и ') + ' и ' : ''
      return 'Пешка ' + control + 'открывает выход слону ' + bishop + '.'
    }
  }
  if (controls.length) return 'С поля ' + to + ' контролируем ' + controls.join(' и ') + ' в центре.'
  if (piece === 'b' && ['b2', 'g2', 'b7', 'g7'].includes(to)) return 'Слон занимает большую диагональ и смотрит в сторону центра.'
  if (!castleNext && from !== destination && from[1] === back && 'fg'.includes(from[0]) && board.getCastlingRights(color).k) {
    return 'Поле ' + from + ' освобождается для короткой рокировки.'
  }
  if (piece === 'p' && destination && board.attackers(destination, color).includes(to)) {
    return 'Пешка на ' + to + ' прикрывает соседнее поле по диагонали.'
  }
  const squares = SQUARES.filter(hits).slice(0, 2)
  return 'С поля ' + to + ' контролируем ' + squares.join(' и ') + '.'
}
