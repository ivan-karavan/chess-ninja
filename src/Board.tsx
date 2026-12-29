import { useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { SQUARES, type Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { PieceArt, names } from './Pieces.tsx'
import { replay, type Settings } from './training.ts'

const inverted = [...SQUARES].reverse()
const squares = (side: Color) => side === 'w' ? SQUARES : inverted
const promotions: PieceSymbol[] = ['q', 'r', 'b', 'n']

export function Diagram({ moves, ply, side }: { moves: string[]; ply: number; side: Color }) {
  const chess = useMemo(() => replay(moves, ply), [moves, ply])
  return <div className="diagram" aria-hidden="true">
    {squares(side).map((square, i) => {
      const piece = chess.get(square)
      return <i className={(i + (i >> 3)) % 2 ? 'dark' : 'light'} key={square}>
        {piece && <PieceArt piece={piece}/>}
      </i>
    })}
  </div>
}

interface BoardProps {
  chess: Chess
  side: Color
  last?: Move
  hint?: Move
  wrong?: Move
  ply: number
  settings: Settings
  locked: boolean
  onMove: (move: Move) => void
}

interface Gesture {
  id: number
  x: number
  y: number
  from: Square
  dragging: boolean
}

function center(square: Square, side: Color) {
  const index = squares(side).indexOf(square)
  return [index % 8 + 0.5, (index >> 3) + 0.5]
}

function Arrow({ move, side }: { move: Move; side: Color }) {
  const [x, y] = center(move.from, side)
  const [dx, dy] = center(move.to, side)
  const length = Math.hypot(dx - x, dy - y) - 0.1
  const angle = Math.atan2(dy - y, dx - x) * 180 / Math.PI
  return <svg viewBox="0 0 8 8" className="move-arrow" aria-hidden="true">
    <g transform={'translate(' + x + ' ' + y + ') rotate(' + angle + ')'}>
      <path d={'M.22 -.085 H' + (length - .33) + 'v-.16l.4 .245-.4 .245v-.16H.22a.085.085 0 0 1 0-.17Z'}
        fill="currentColor" stroke="currentColor" strokeWidth=".055" strokeLinejoin="round"/>
    </g>
  </svg>
}

export function Board(props: BoardProps) {
  // Reset transient selection, promotion and drag state whenever the underlying position changes.
  return <Position key={props.chess.fen() + props.side + props.locked} {...props}/>
}

function Position({ chess, side, last, hint, wrong, ply, settings, locked, onMove }: BoardProps) {
  const [selected, select] = useState<Square | null>(null)
  const [promotion, setPromotion] = useState<Move[] | null>(null)
  const [drag, setDrag] = useState<{ x: number; y: number; target?: Square } | null>(null)
  const gesture = useRef<Gesture | null>(null)
  const area = useRef<HTMLDivElement>(null)
  const legal = useMemo(() => selected ? chess.moves({ square: selected, verbose: true }) : [], [chess, selected])
  const cells = squares(side)
  const inCheck = chess.isCheck()

  function attempt(from: Square, to: Square) {
    const moves = chess.moves({ square: from, verbose: true }).filter(m => m.to === to)
    select(null)
    if (moves.length > 1) setPromotion(moves)
    else if (moves.length === 1) onMove(moves[0])
  }

  function tap(square: Square) {
    if (locked || promotion) return
    if (chess.get(square)?.color === chess.turn()) select(selected === square ? null : square)
    else if (selected) attempt(selected, square)
  }

  function down(e: PointerEvent<HTMLButtonElement>, square: Square) {
    if (locked || e.button !== 0 || !e.isPrimary || promotion) return
    e.currentTarget.setPointerCapture(e.pointerId)
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: square, dragging: false }
  }

  function point(e: PointerEvent) {
    const rect = area.current!.getBoundingClientRect()
    const x = e.clientX - rect.left, y = e.clientY - rect.top
    const file = Math.floor(x * 8 / rect.width), rank = Math.floor(y * 8 / rect.height)
    return { x, y, target: file >= 0 && file < 8 && rank >= 0 && rank < 8 ? cells[rank * 8 + file] : undefined }
  }

  function track(e: PointerEvent) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId || chess.get(g.from)?.color !== chess.turn()) return
    if (!g.dragging && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6) return
    g.dragging = true
    select(g.from)
    setDrag(point(e))
  }

  function release() {
    gesture.current = null
    setDrag(null)
  }

  function cancel() {
    release()
    select(null)
  }

  function up(e: PointerEvent) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    const { target } = point(e)
    release()
    if (!target) return select(null)
    if (g.dragging && target !== g.from) attempt(g.from, target)
    else if (!g.dragging && target === g.from) tap(g.from)
    else if (g.dragging) select(g.from)
  }

  return <div className={'chessboard ' + settings.palette} data-ply={ply} ref={area}
    role="group" aria-label="Шахматная доска" onContextMenu={e => e.preventDefault()}>
    {cells.map((sq, i) => {
      const piece = chess.get(sq)
      const movable = !locked && piece?.color === chess.turn()
      const chosen = selected === sq
      const target = legal.find(m => m.to === sq)
      const before = !wrong && (last?.to === sq || last?.from === sq)
      const error = !selected && (wrong?.to === sq || wrong?.from === sq)
      const check = inCheck && piece?.type === 'k' && piece.color === chess.turn()
      const rank = settings.coordinates && i % 8 === 0
      const file = settings.coordinates && i >= 56
      let animation: CSSProperties | undefined
      if (last?.to === sq && piece) {
        const [x, y] = center(last.from, side)
        animation = { '--dx': (x - (i % 8) - .5) * 100 + '%', '--dy': (y - (i >> 3) - .5) * 100 + '%' } as CSSProperties
      }
      return <button type="button" key={sq} data-square={sq} data-piece={piece ? piece.color + piece.type : ''}
        aria-label={sq + (piece ? ', ' + names[piece.type] + (piece.color === 'w' ? ', белые' : ', чёрные') : ', пусто')}
        aria-pressed={chosen} aria-disabled={locked} tabIndex={movable || target ? 0 : -1}
        className={['square', (i + (i >> 3)) % 2 ? 'dark' : 'light', movable && 'movable',
          before && 'previous', chosen && 'chosen', error && 'incorrect', check && 'check',
          drag?.target === sq && 'hover-square'].filter(Boolean).join(' ')}
        onPointerDown={e => down(e, sq)} onPointerMove={track} onPointerUp={up}
        onPointerCancel={cancel} onLostPointerCapture={e => { if (gesture.current?.id === e.pointerId) cancel() }}
        onClick={e => { if (e.detail === 0) tap(sq) }}>
        {rank && <span className="rank">{sq[1]}</span>}
        {file && <span className="file-letter">{sq[0]}</span>}
        {target && settings.markers && <span className={target.captured ? 'capture dot' : 'dot'}/>}
        {piece && <span className={['man', animation && 'arrived', chosen && drag && 'ghost'].filter(Boolean).join(' ')} style={animation}>
          <PieceArt piece={piece}/>
        </span>}
      </button>
    })}
    {hint && !selected && <Arrow move={hint} side={side}/>}
    {drag && selected && <div className="dragging" style={{ left: drag.x, top: drag.y }}><PieceArt piece={chess.get(selected)!}/></div>}
    {promotion && <div role="dialog" aria-modal="true" aria-label="Превращение пешки" className="promotion">
      <div>
        <strong>Выберите фигуру</strong>
        <div className="choices">{promotions.map(type =>
          <button key={type} onClick={() => { setPromotion(null); onMove(promotion.find(m => m.promotion === type)!) }}
            aria-label={names[type]}><PieceArt piece={{ type, color: chess.turn() }}/></button>
        )}</div>
        <button className="text-button" onClick={() => setPromotion(null)}>Отмена</button>
      </div>
    </div>}
  </div>
}
