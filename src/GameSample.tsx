import { useState } from 'react'
import { ScanSearch } from 'lucide-react'
import results from './data/results.json' with { type: 'json' }
import type { Course } from './library.ts'
import { useApp } from './store.ts'
import { plural } from './UI.tsx'

interface Sample {
  moves: string
  rows: Record<string, {
    games: number
    w: number
    d: number
    b: number
    replies: { san: string; pct: number }[]
  }>
}

const samples: Record<string, Sample> = results
const number = (value: number) => value.toLocaleString('ru-RU', { useGrouping: true })

export function GameSample({ course }: { course: Course }) {
  const { show } = useApp()
  const [band, select] = useState('1600-1800')
  const data = samples[course.id]
  if (!data) return null
  const row = data.rows[band]
  const moves = data.moves.split(' ')
  return <details className="game-sample">
    <summary>Результаты партий</summary>
    <p className="sample-line">{moves.map((m, i) => (i % 2 ? '' : (1 + i / 2) + '. ') + m).join(' ')}</p>
    <label className="delay">Рейтинг Lichess
      <select value={band} onChange={e => select(e.target.value)}>
        {Object.keys(data.rows).map(k => <option value={k} key={k}>{k.replace('-', '–')}</option>)}
      </select>
    </label>
    <div className="sample-scale" aria-hidden="true">
      <i style={{ flex: row.w }}/><i style={{ flex: row.d }}/><i style={{ flex: row.b }}/>
    </div>
    <div className="sample-labels">
      <span>Белые <b>{number(row.w)}%</b></span>
      <span>Ничья <b>{number(row.d)}%</b></span>
      <span>Чёрные <b>{number(row.b)}%</b></span>
    </div>
    <strong>{number(row.games)} {plural(row.games, 'партия', 'партии', 'партий')} в этой позиции</strong>
    {row.replies.length > 0 && <>
      <p>Частые ответы {moves.length % 2 ? 'чёрных' : 'белых'}</p>
      <div className="reply-list">
        {row.replies.map(r => <button key={r.san} onClick={() => show({ analysis: [...moves, r.san], side: course.side })}>
          {r.san} <span>{number(r.pct)}%</span>
        </button>)}
      </div>
    </>}
    <button className="text-button" onClick={() => show({ analysis: moves, side: course.side })}>
      <ScanSearch size={17}/>Разобрать позицию
    </button>
    <small>Данные Lichess через <a href="https://speakchess.app/stats/openings/" target="_blank" rel="noreferrer">SpeakChess</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Выборка от 29.12.2026, значения округлены.</small>
  </details>
}
