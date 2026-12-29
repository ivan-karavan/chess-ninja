import { useEffect, useMemo, useState } from 'react'
import { Bot, ChevronRight, Flag, Lightbulb, Play, RotateCcw, ScanSearch, Undo2 } from 'lucide-react'
import type { Chess, Color, Move } from 'chess.js'
import { Board } from './Board.tsx'
import { BoardTools, Side, opposite } from './UI.tsx'
import { ExportPgn } from './Catalog.tsx'
import { feedback, useApp } from './store.ts'
import { getLine, replay, type Level } from './training.ts'
import { search } from './engine.ts'

const levels = { easy: 'Лёгкий', normal: 'Средний', hard: 'Сложный' }

function outcome(chess: Chess, side: Color) {
  if (chess.isCheckmate()) return chess.turn() === side ? 'Мат. Победа компьютера' : 'Мат. Вы победили!'
  if (chess.isStalemate()) return 'Пат. Ничья'
  if (chess.isInsufficientMaterial()) return 'Ничья. Недостаточно материала'
  if (chess.isThreefoldRepetition()) return 'Ничья. Позиция повторилась трижды'
  if (chess.isDrawByFiftyMoves()) return 'Ничья по правилу 50 ходов'
  return ''
}

export function Game() {
  const { p, set, configure, go, sheet, show } = useApp()
  const { duel, settings } = p
  const [picked, pick] = useState<Color>('w')
  const [flip, setFlip] = useState(false)
  const [cursor, setCursor] = useState<number | null>(null)
  const [hint, setHint] = useState<Move | 'requested' | null>(null)
  const [error, failed] = useState(false)
  const [retry, again] = useState(0)
  const side = duel?.side ?? picked
  const live = duel?.moves.length ?? 0
  const ply = cursor ?? live
  const history = cursor !== null
  const chess = useMemo(() => replay(duel?.moves ?? [], ply), [duel, ply])
  const moves = useMemo(() => chess.history({ verbose: true }), [chess])
  const result = duel?.resigned ? 'Вы сдались' : outcome(chess, side)
  const active = duel && !result && !history
  const waiting = active && chess.turn() !== side
  const canPlay = active && !waiting

  useEffect(() => {
    if (sheet || !active || (!waiting && hint !== 'requested')) return
    return search(moves, chess.moves({ verbose: true }), waiting ? settings.level : 'hard',
      best => {
        if (!waiting) { setHint(best); return }
        feedback(settings, best.captured ? 'capture' : 'move')
        set(prev => prev.duel === duel && duel
          ? { ...prev, duel: { ...duel, moves: [...duel.moves, best.san] } } : prev)
      }, () => failed(true))
  }, [sheet, active, waiting, hint, moves, chess, settings, set, duel, retry])

  function submit(move: Move) {
    if (!duel || !canPlay) return
    feedback(settings, move.captured ? 'capture' : 'move')
    setHint(null)
    failed(false)
    set({ ...p, duel: { ...duel, moves: [...duel.moves, move.san] } })
  }

  function jump(at: number) {
    setHint(null)
    failed(false)
    setCursor(at >= live ? null : Math.max(0, at))
  }
  function reset() {
    if (duel && !result && live && !confirm('Закончить партию и перейти к выбору цвета?')) return
    set({ ...p, duel: undefined })
    jump(live)
    setFlip(false)
  }

  function begin(fromLesson: boolean) {
    const line = getLine(p)
    const start = fromLesson ? p.session.ply : 0
    const moves = line.moves.slice(0, start)
    set({ ...p, duel: { side: picked, moves, start, resigned: false } })
    setFlip(false)
  }

  const undoTo = Math.max(duel?.start ?? 0, live - (chess.turn() === side ? 2 : 1))
  const canUndo = duel && !duel.resigned && live - (chess.turn() === side ? 2 : 1) >= duel.start
  const last = moves.at(-1)
  const from = getLine(p).moves.slice(0, p.session.ply)
  return <main className="workspace game">
    <section className="cover">
      <div className="cover-meta"><Bot size={17}/> Stockfish 19</div>
      <h1>Партия с ботом</h1>
      <div className="subtitle"><Side side={side}/><span>·</span>{levels[settings.level]}</div>
    </section>
    <div className="playfield">
      <Board chess={chess} side={flip ? opposite(side) : side} last={last} hint={hint && hint !== 'requested' ? hint : undefined}
        onMove={submit} settings={settings} locked={!canPlay} ply={ply}/>
      <BoardTools flip={() => setFlip(v => !v)} ply={ply} live={live} moves={duel?.moves ?? []} jump={jump}/>
    </div>
    <section className="training-panel game-panel">
      {!duel ? <>
        <div><h3>Цвет фигур</h3>
          <div className="filters">{(['w', 'b'] as const).map(s =>
            <button key={s} onClick={() => pick(s)} aria-pressed={s === side}><Side side={s}/></button>)}</div>
        </div>
        <div><h3>Уровень соперника</h3>
          <div className="filters">{(Object.keys(levels) as Level[]).map(l =>
            <button key={l} onClick={() => configure({ level: l })} aria-pressed={settings.level === l}>{levels[l]}</button>)}</div>
        </div>
        <div className="game-actions">
          <button className="primary" onClick={() => begin(false)}><Play size={16} fill="currentColor"/>Начать партию</button>
          {from.length > 0 && !replay(from).isGameOver() &&
            <button className="text-button" onClick={() => begin(true)}>Из позиции тренировки<ChevronRight size={17}/></button>}
        </div>
      </> : history ? <>
        <h2>Просмотр партии</h2>
        <p>Позиция после {ply} из {live} полуходов.</p>
        <button className="text-button" onClick={() => show({ analysis: duel.moves.slice(0, ply), side })}><ScanSearch/>Разбор</button>
        <button className="primary" onClick={() => jump(live)}>К текущей позиции</button>
      </> : <>
        <div className="game-info" role="status">
          <h2>{result || (error ? 'Сбой движка' : waiting ? 'Ход компьютера…' : chess.isCheck() ? 'Шах! Ваш ход' : 'Ваш ход')}</h2>
          {error ? <button className="text-button" onClick={() => { failed(false); again(v => v + 1) }}>Запустить заново</button>
            : <p>{hint === 'requested' ? 'Ищу ход…' : hint ? 'Рекомендация · ' + hint.san :
              last ? 'Последний ход · ' + last.san : 'Начальная позиция'}</p>}
        </div>
        {duel.start > 0 && <button className="text-button" onClick={() => go('train')}>Вернуться к тренировке</button>}
        <div className="game-actions">
          {!result && <div className="actions">
            <button className="secondary" disabled={!canUndo} onClick={() => {
              setHint(null)
              failed(false)
              set({ ...p, duel: { ...duel, moves: duel.moves.slice(0, undoTo) } })
            }}><Undo2 size={18}/>Отменить</button>
            <button className="primary" disabled={!canPlay || hint === 'requested'} onClick={() => setHint(hint ? null : 'requested')}>
              <Lightbulb size={18}/>{hint ? 'Скрыть' : 'Подсказка'}
            </button>
          </div>}
          <div className="finish-links">
            <button className="text-button" onClick={reset}><RotateCcw/>Новая игра</button>
            <button className="text-button" onClick={() => show({ analysis: duel.moves, side })}><ScanSearch/>Разбор</button>
            {live > 0 && <ExportPgn name="Chess Ninja — Stockfish 19" moves={duel.moves} duel={duel}/>}
            {!result && <button className="icon" aria-label="Сдаться" onClick={() => {
              if (confirm('Сдаться в этой партии?')) {
                setHint(null)
                set({ ...p, duel: { ...duel, resigned: true } })
              }
            }}><Flag size={17}/></button>}
          </div>
        </div>
      </>}
    </section>
  </main>
}
