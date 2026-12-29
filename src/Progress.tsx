import { CalendarDays, CheckCheck, ChevronRight, Crosshair, Flame, History, RotateCcw, Target } from 'lucide-react'
import { completed, dayKey, due, findLine, streak, trainingHistory, type Profile } from './training.ts'
import { useApp } from './store.ts'
import { byCourse, lessons, traps, type Line } from './library.ts'
import { plural } from './UI.tsx'
import { PieceArt } from './Pieces.tsx'

function Week({ profile }: { profile: Profile }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - 6 + i)
    return {
      label: d.toLocaleDateString('ru', { weekday: 'short' }),
      count: profile.calendar[dayKey(d.getTime())]?.answers || 0,
    }
  })
  const max = Math.max(1, ...days.map(d => d.count))
  return <section className="panel week-panel">
    <h2>Последние 7 дней</h2>
    <p className="note">Сколько ходов вы отработали</p>
    <div className="week">
      {days.map(day => <div key={day.label}>
        <b>{day.count}</b>
        <div><i style={{ height: Math.max(3, day.count / max * 100) + '%' }}/></div>
        <span>{day.label}</span>
      </div>)}
    </div>
  </section>
}

function ReviewRow({ line }: { line: Line }) {
  const { p, start } = useApp()
  const record = p.stats[line.id]
  const missed = record.missed[0]
  return <button className="line-row" onClick={() => start(line, 'practice', missed ?? line.start)}>
    <span className="line-status">{missed === undefined ? <RotateCcw/> : <Target/>}</span>
    <span>
      <b>{byCourse.get(line.course)?.title ?? 'Мой вариант'}</b>
      <small>{line.name}{missed === undefined ? '' : ' · Ход ' + (Math.floor(missed / 2) + 1)}</small>
    </span>
    <ChevronRight className="muted"/>
  </button>
}

export function Progress() {
  const { p, go, start } = useApp()
  const days = streak(p)
  const queue = due(p)
  const missed = queue.filter(l => p.stats[l.id].missed.length)
  const done = (list: Line[]) => list.filter(l => completed(p, l)).length
  const records = Object.values(p.calendar)
  const answers = records.reduce((n, d) => n + d.answers, 0)
  const correct = records.reduce((n, d) => n + d.correct, 0)
  const attempts = records.reduce((n, d) => n + d.done, 0)
  const latest = trainingHistory(p).sort(([, a], [, b]) => b.last - a.last).slice(0, 5)
  return <main className="page progress-page">
    <div className="page-title"><h1>Прогресс</h1></div>
    <div className="metrics">
      <section><Flame/><b>{days} {plural(days, 'день', 'дня', 'дней')}</b><span>Серия тренировок</span></section>
      <section><Crosshair/><b>{answers ? Math.round(correct / answers * 100) + '%' : '—'}</b><span>С первой попытки</span></section>
      <section><CheckCheck/><b>{attempts}</b><span>Прохождений</span></section>
      <section><CalendarDays/><b>{answers}</b><span>Ходов отработано</span></section>
    </div>
    <div className="progress-grid">
      <div>
        <Week profile={p}/>
        <section className="panel achievements">
          <h2>Пройдено</h2>
          {([['Уроки', lessons], ['Ловушки', traps]] as const).map(([label, group]) => {
            const n = done(group)
            return <div key={label}>
              <span>{label}<b>{n} из {group.length}</b></span>
              <progress max={group.length} value={n}/>
            </div>
          })}
        </section>
      </div>
      <div>
        <section className="panel">
          <h2>На повторение · {queue.length}</h2>
          <p className="note">{missed.length
            ? 'Сначала позиции, где были ошибки или подсказки.'
            : 'После обучения пройдите вариант самостоятельно. Интервал между успешными повторениями растёт от дня до двух месяцев.'}</p>
          {queue.length > 0 ? queue.map(line => <ReviewRow key={line.id} line={line}/>) :
            <div className="empty small-empty">
              <PieceArt piece={{ type: 'n', color: 'w' }}/>
              <strong>{attempts ? 'Всё повторено' : 'Пока нет заданий'}</strong>
              <button className="text-button" onClick={() => go('train')}>К тренировке<ChevronRight size={17}/></button>
            </div>}
        </section>
        {latest.length > 0 && <section className="panel"><h2>Недавние варианты</h2>
          {latest.map(([id, r]) => {
            const l = findLine(p, id)!
            return <button key={id} className="line-row" onClick={() => start(l, 'practice')}>
              <History className="muted"/>
              <span><b>{l.name}</b><small>{byCourse.get(l.course)?.title ?? 'Мой вариант'} · {r.correct}/{r.answers}</small></span>
              <ChevronRight className="muted"/>
            </button>
          })}
        </section>}
      </div>
    </div>
  </main>
}
