import { useEffect, useMemo, useState } from 'react'
import { ArrowDownUp, ChevronLeft, ChevronRight, FolderPlus, RotateCcw } from 'lucide-react'
import type { Color, Move } from 'chess.js'
import { lines } from './library.ts'
import { Board } from './Board.tsx'
import { PgnSheet } from './Catalog.tsx'
import { Sheet, Notation, opposite } from './UI.tsx'
import { replay } from './training.ts'
import { search } from './engine.ts'
import { useApp } from './store.ts'
import { variations, type Score } from './analysis.ts'

function label(score: Score) {
  if ('mate' in score) return 'Мат в ' + Math.abs(score.mate) + (score.mate > 0 ? ' за белых' : ' за чёрных')
  return (score.cp > 0 ? '+' : '') + (score.cp / 100).toFixed(2).replace('.', ',')
}

export function AnalysisSheet({ initial, side }: { initial: string[]; side: Color }) {
  const { p } = useApp()
  const [moves, setMoves] = useState(initial)
  const [ply, jump] = useState(initial.length)
  const [view, flip] = useState(side)
  const [editing, edit] = useState(false)
  const [evaluation, setResult] = useState<{ position: string; move?: Move; score?: Score }>()
  const prefix = useMemo(() => moves.slice(0, ply), [moves, ply])
  const chess = useMemo(() => replay(prefix), [prefix])
  const history = useMemo(() => chess.history({ verbose: true }), [chess])
  const options = useMemo(() => variations(lines, prefix), [prefix])
  const position = chess.fen()
  const result = evaluation?.position === position ? evaluation : undefined
  const end = chess.isGameOver()
  const advance = (san: string) => {
    setMoves([...prefix, san])
    jump(ply + 1)
  }

  useEffect(() => {
    if (end || editing) return
    let cancel: (() => void) | undefined
    const id = window.setTimeout(() => {
      cancel = search(history, chess.moves({ verbose: true }), 'analysis',
        (move, score) => setResult({ position, move, score }), () => setResult({ position }))
    }, 140)
    return () => { window.clearTimeout(id); cancel?.() }
  }, [chess, history, position, end, editing])

  if (editing) return <PgnSheet color={ply === 1 ? 'w' : view}
    initial={prefix.map((m, i) => (i % 2 ? '' : (i / 2 + 1) + '. ') + m).join(' ')}/>

  return <Sheet title="Разбор позиции">
    <div className="explorer">
      <Board chess={chess} side={view} last={history.at(-1)} ply={ply} locked={end}
        settings={p.settings} onMove={m => advance(m.san)} hint={result?.move}/>
      <div className="analysis-tools">
        <button className="icon" aria-label="Сменить сторону" onClick={() => flip(opposite(view))}><ArrowDownUp/></button>
        <button className="icon" aria-label="Исходная позиция" onClick={() => { setMoves(initial); jump(initial.length) }}><RotateCcw/></button>
        <Notation moves={moves} ply={ply} jump={jump}/>
        <button className="icon" aria-label="Назад" disabled={ply === 0} onClick={() => jump(ply - 1)}><ChevronLeft/></button>
        <button className="icon" aria-label="Вперёд" disabled={ply === moves.length} onClick={() => jump(ply + 1)}><ChevronRight/></button>
      </div>
      <div className="evaluation" role="status">
        {end ? <b>{chess.isCheckmate() ? 'Мат' : 'Ничья'}</b> :
          !result ? <span>Stockfish анализирует…</span> : result.move ?
            <>
              <div>{result.score && <><b>{label(result.score)}</b><small>Глубина {result.score.depth}</small></>}</div>
              <button onClick={() => advance(result.move!.san)}>Лучший ход · {result.move.san}</button>
            </> : <span>Нет ответа от движка. Доска доступна.</span>}
      </div>
      <p className="note">Оценка Stockfish со стороны белых. Здесь можно ходить за оба цвета, позиция в уроке сохранится.</p>
      {ply > 0 && <button className="text-button" onClick={() => edit(true)}><FolderPlus size={18}/>Сохранить вариант</button>}
      {options.length > 0 && !end && <>
        <h3 className="section-title">Продолжения</h3>
        <p className="note">Число рядом с ходом показывает, в скольких вариантах каталога он встречается после этой последовательности.</p>
        <div className="reply-list">{options.map(o =>
          <button key={o.san} onClick={() => advance(o.san)}>{o.san} · <span>{o.count}</span></button>)}</div>
      </>}
    </div>
  </Sheet>
}
