import { useEffect, useMemo, useState } from 'react'
import { ArrowDownUp, Check, ChevronLeft, ChevronRight, FolderPlus, RotateCcw } from 'lucide-react'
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
  const value = (score.cp > 0 ? '+' : '') + (score.cp / 100).toFixed(2).replace('.', ',')
  return value + (score.cp === 0 ? ' · Равно' : score.cp > 0 ? ' · Лучше белым' : ' · Лучше чёрным')
}

export function AnalysisSheet({ initial, side, from = initial.length }: { initial: string[]; side: Color; from?: number }) {
  const { p } = useApp()
  const [moves, setMoves] = useState(initial)
  const [ply, jump] = useState(from)
  const [view, flip] = useState(side)
  const [panel, setPanel] = useState<'save' | 'moves' | null>(null)
  const [saved, setSaved] = useState<string[]>()
  const [evaluation, setResult] = useState<{ position: string; move?: Move; score?: Score }>()
  const prefix = useMemo(() => moves.slice(0, ply), [moves, ply])
  const chess = useMemo(() => replay(prefix), [prefix])
  const history = useMemo(() => chess.history({ verbose: true }), [chess])
  const options = useMemo(() => variations(lines, prefix), [prefix])
  const position = chess.fen()
  const result = evaluation?.position === position ? evaluation : undefined
  const end = chess.isGameOver()
  const advance = (san: string) => {
    if (moves[ply] !== san) setMoves([...prefix, san])
    jump(ply + 1)
  }

  useEffect(() => {
    if (end || panel) return
    let cancel: (() => void) | undefined
    const id = window.setTimeout(() => {
      cancel = search(history, chess.moves({ verbose: true }), 'analysis',
        (move, score) => setResult({ position, move, score }), () => setResult({ position }))
    }, 140)
    return () => { window.clearTimeout(id); cancel?.() }
  }, [chess, history, position, end, panel])

  if (panel === 'save') return <PgnSheet analysis={{
    side: ply === 1 ? 'w' : view, moves: prefix,
    close: added => {
      if (added) setSaved(prefix)
      setPanel(null)
    },
  }}/>

  const continuations = options.map(o => <button key={o.san} onClick={() => {
    setPanel(null)
    advance(o.san)
  }}>{o.san} · <span>{o.count}</span></button>)
  if (panel === 'moves') return <Sheet title="Ходы из дебютов" onClose={() => setPanel(null)}>
    <p className="note">Число показывает, в скольких линиях справочника и уроков есть этот ход. Это не оценка хода и не частота в партиях.</p>
    <div className="reply-list">{continuations}</div>
  </Sheet>

  const save = <button className="icon save-line" disabled={!ply} aria-label="Сохранить вариант"
    title="Сохранить ходы для тренировки" aria-haspopup="dialog" onClick={() => setPanel('save')}>
    {saved === prefix ? <Check size={21}/> : <FolderPlus size={21}/>}
  </button>
  return <Sheet title={saved === prefix ? 'Вариант сохранён' : 'Разбор позиции'} className="analysis-sheet" actions={save}>
    <div className="explorer">
      <div className="analysis-board">
        <Board chess={chess} side={view} last={history.at(-1)} ply={ply} locked={end}
          settings={p.settings} onMove={m => advance(m.san)} hint={result?.move}/>
        <div className="analysis-tools">
          <button className="icon" aria-label="Сменить сторону" onClick={() => flip(opposite(view))}><ArrowDownUp/></button>
          <button className="icon" aria-label="Исходная позиция" onClick={() => { setMoves(initial); jump(from) }}><RotateCcw/></button>
          <Notation moves={moves} ply={ply} jump={jump}/>
          <button className="icon" aria-label="Назад" disabled={ply === 0} onClick={() => jump(ply - 1)}><ChevronLeft/></button>
          <button className="icon" aria-label="Вперёд" disabled={ply === moves.length} onClick={() => jump(ply + 1)}><ChevronRight/></button>
        </div>
      </div>
      <div className="analysis-panel">
        <div className="evaluation" role="status">
          {end ? <b>{chess.isCheckmate() ? 'Мат' : 'Ничья'}</b> :
            !result ? <span>Stockfish ищет ход…</span> : result.move ?
              <>
                <div>{result.score && <><b>{label(result.score)}</b><small>Stockfish · Глубина {result.score.depth}</small></>}</div>
                <button onClick={() => advance(result.move!.san)}>Лучший ход · {result.move.san}</button>
              </> : <span>Stockfish не ответил. Вы можете ходить сами.</span>}
        </div>
        {from < initial.length && moves === initial && ply >= from && ply < moves.length
          ? <button className="all-replies" onClick={() => jump(ply + 1)}>
            Пример продолжения <span>{moves[ply]}<ChevronRight size={16}/></span>
          </button>
          : options.length > 0 && !end && <>
          <button className="all-replies" onClick={() => setPanel('moves')} aria-haspopup="dialog">
            Ходы из дебютов <span>Все · {options.length}<ChevronRight size={16}/></span>
          </button>
          <div className="reply-list">{continuations.slice(0, 3)}</div>
        </>}
      </div>
    </div>
  </Sheet>
}
