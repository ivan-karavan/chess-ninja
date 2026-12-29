import { useState } from 'react'
import { Bookmark, BookOpen, Check, ChevronRight, CircleCheck, Download, FileUp, Info, Lightbulb, Play,
  Search, Shuffle, Trash2, TriangleAlert, X, Zap } from 'lucide-react'
import type { Color } from 'chess.js'
import { byCourse, courses, coversEco, studyLines, traps, type Line } from './library.ts'
import { completed, getLine, importLine, openLine, personal, replay, shouldReveal, trainingName, type Duel, type Mode } from './training.ts'
import { download, useApp } from './store.ts'
import { Diagram } from './Board.tsx'
import { GameSample } from './GameSample.tsx'
import { plural, Sheet, Side } from './UI.tsx'

function normalize(text: string) {
  return text.toLowerCase().replace(/ё/g, 'е').replace(/\d+\.+/g, ' ').replace(/[—–-]/g, ' ').replace(/\s+/g, ' ').trim()
}

function matches(line: Line, query: string) {
  if (line.kind === 'lesson' && /^[a-e]\d\d$/.test(query)) return coversEco(line, query.toUpperCase())
  return normalize([line.name, line.eco, ...line.moves, line.guide?.goal, line.guide?.approach].join(' ')).includes(query)
}

function SearchBox({ value, change, placeholder }: { value: string; change: (s: string) => void; placeholder: string }) {
  return <div className="searchbox">
    <Search size={19}/>
    <input type="search" aria-label={placeholder} placeholder={placeholder} value={value}
      onChange={e => change(e.target.value)} autoCapitalize="off" autoCorrect="off"/>
    {value && <button className="icon" aria-label="Очистить" onClick={() => change('')}><X size={18}/></button>}
  </div>
}

function Filters({ value, select, extra }: { value: string; select: (v: string) => void; extra?: boolean }) {
  return <div className="filters" role="group" aria-label="Фильтр">
    <button aria-pressed={value === 'all'} onClick={() => select('all')}>Все</button>
    {(['w', 'b'] as const).map(s =>
      <button key={s} aria-pressed={value === s} onClick={() => select(s)}><Side side={s}/></button>)}
    {extra && <>
      <button aria-label="Избранное" aria-pressed={value === 'saved'} onClick={() => select('saved')}>
        <Bookmark size={17}/><span>Избранное</span>
      </button>
      <button aria-pressed={value === 'custom'} onClick={() => select('custom')}>Мои</button>
    </>}
  </div>
}

function notation(moves: string[], start = 0) {
  return moves.map((san, i) => {
    const ply = start + i
    const number = Math.floor(ply / 2) + 1
    return (ply % 2 === 0 ? number + '. ' : i === 0 ? number + '… ' : '') + san
  }).join(' ')
}

export function PositionPlan({ line, close }: { line: Line; close: () => void }) {
  const { show } = useApp()
  const { guide, defence } = line
  const from = defence?.from ?? line.moves.length
  const moves = defence?.moves ?? guide?.continuation
  const action = defence ? 'Разобрать защиту' : 'Разобрать пример'
  return <div className="position-plan">
    {guide && <><h3>Оценка позиции</h3><p>{guide.assessment}</p></>}
    {guide && <h3>{moves?.length ? 'Как играть дальше' : 'Что решило партию'}</h3>}
    <p>{line.summary}</p>
    {defence && <><h3>Как защититься</h3><p>{defence.text}</p></>}
    {!!moves?.length && <button className="example" aria-label={action} onClick={() => {
      close()
      show({ analysis: [...line.moves.slice(0, from), ...moves], side: line.side, from })
    }}>
      <span><small>{action}</small>{notation(moves, from)}</span>
      <ChevronRight size={18}/>
    </button>}
  </div>
}

function LineRow({ line, mode, suffix, compact, preview }: {
  line: Line; mode?: Mode; suffix?: string; compact?: boolean; preview?: () => void
}) {
  const { p, start } = useApp()
  const done = completed(p, line)
  const side = line.kind === 'custom' ? (line.side === 'w' ? 'Белые' : 'Чёрные') : line.eco
  const guide = line.guide
  const row = <button className="line-row" onClick={() => start(line, mode)}>
    <span className={'line-status' + (done ? ' done' : '')}>
      {done ? <Check size={18}/> : <Play fill="currentColor" size={14}/>}
    </span>
    <span><b>{compact ? trainingName(p, line) : line.name}</b>
      {preview && <span className="line-goal">{guide?.goal}</span>}
      <small>
        {guide && <><span className="approach" data-approach={guide.approach}>
          {guide.approach === 'Основа' ? 'Начните здесь' : guide.approach}
        </span> · </>}
        {suffix ?? (side + ' · ' + notation(line.moves.slice(0, 6)) + (line.moves.length > 6 ? ' …' : ''))}
      </small>
    </span>
    {!preview && <ChevronRight className="muted" size={18}/>}
  </button>
  if (!guide) return row
  return <div className="lesson-row">
    {row}
    {preview && <button className="icon" aria-label="План варианта" aria-description={line.name}
      aria-haspopup="dialog" title="Оценка и план игры" onClick={preview}><Info size={19}/></button>}
  </div>
}

export function Catalog() {
  const { p, show, star } = useApp()
  const [filter, select] = useState('all')
  const [search, change] = useState('')
  const query = normalize(search)
  const filtered = courses.filter(c => {
    const fits = filter === 'all' || filter === c.side || (filter === 'saved' && p.stars.includes(c.id))
    return fits && (!query || normalize(c.title).includes(query)
      || studyLines.get(c.id)!.some(l => matches(l, query)))
  })
  const personal = p.custom.filter(l => matches(l, query))
  return <main className="page">
    <div className="page-title">
      <h1>Дебюты</h1>
      <button className="icon" aria-label="Загрузить партию (PGN)" title="Загрузить партию (PGN)"
        aria-haspopup="dialog" onClick={() => show('import')}><FileUp size={21}/></button>
    </div>
    <div className="catalog-tools">
      <SearchBox value={search} change={change} placeholder="Название или ходы"/>
      <Filters value={filter} select={select} extra/>
    </div>
    {filter === 'custom' ? personal.length
      ? <div className="panel">{personal.map(l => <PersonalLine key={l.id} line={l}/>)}</div>
      : <div className="empty"><BookOpen/><h2>{query ? 'Ничего не найдено' : 'Мои варианты'}</h2>
          <p>{query ? 'Проверьте название или ходы.' : 'Здесь появятся партии, которые вы загрузите или сохраните из разбора.'}</p>
        </div>
      : <div className="catalog">
        {filtered.map(c => {
          const group = studyLines.get(c.id)!
          const first = group[0]
          const saved = p.stars.includes(c.id)
          const count = group.filter(v => completed(p, v)).length
          return <div className="course-card" key={c.id}>
            <button className="card-load" onClick={() => show({ course: c.id })}>
              <Diagram side={c.side} moves={first.moves} ply={Math.min(8, first.moves.length)}/>
              <span className="card-text">
                <small><Side side={c.side}/></small>
                <b>{c.title}</b>
                <span>{count > 0 && <CircleCheck size={14}/>}
                  {count > 0 ? count + ' из ' : ''}{group.length} {plural(group.length, 'вариант', 'варианта', 'вариантов')}
                </span>
              </span>
            </button>
            <button className={'icon bookmark' + (saved ? ' active' : '')} onClick={() => star(c.id)}
              aria-label={(saved ? 'Убрать из избранного ' : 'В избранное ') + c.title} aria-pressed={saved}>
              <Bookmark size={18} fill={saved ? 'currentColor' : 'none'}/>
            </button>
          </div>
        })}
      </div>}
    {!filtered.length && filter !== 'custom' && <div className="empty">
      {filter === 'saved' && !p.stars.length ? <><Bookmark/><h2>Пока нет избранных</h2><p>Нажмите на закладку в карточке дебюта.</p></>
        : <><Search/><h2>Нет совпадений</h2><p>Проверьте название или попробуйте запись вида e4 e5 Nf3.</p></>}
      <button className="secondary" onClick={() => { select('all'); change('') }}>Все дебюты</button>
    </div>}
  </main>
}

function PersonalLine({ line }: { line: Line }) {
  const { p, set } = useApp()
  function remove() {
    if (!confirm('Удалить «' + line.name + '» и статистику этого варианта?')) return
    const next = p.session.id === line.id ? openLine(p, studyLines.get('italian')![0], 'learn') : p
    const stats = { ...next.stats }
    delete stats[line.id]
    set({ ...next, stats, custom: next.custom.filter(l => l.id !== line.id) })
  }
  return <div className="personal-row">
    <LineRow line={line}/>
    <button className="icon" aria-label={'Удалить ' + line.name} onClick={remove}><Trash2 size={18}/></button>
  </div>
}

export function CourseSheet({ id, compact = false }: { id: string; compact?: boolean }) {
  const { p, start, go } = useApp()
  const [preview, setPreview] = useState<Line>()
  const [search, change] = useState('')
  const query = normalize(search)
  const group = studyLines.get(id) ?? p.custom
  const course = byCourse.get(id)
  const related = traps.filter(t => t.course === id)
  const selected = group.filter(l => matches(l, query))
  const mode = compact ? p.session.mode : 'learn'
  const current = getLine(p)
  const showPlans = !compact || p.session.ply === current.moves.length || (mode === 'learn' && shouldReveal(p))
  function lengthLabel(line: Line) {
    const n = Math.ceil(line.moves.length / 2)
    return n + ' ' + plural(n, 'ход', 'хода', 'ходов')
  }
  function random() {
    const candidates = selected.filter(l => l.id !== current.id)
    const line = candidates[Math.floor(Math.random() * candidates.length)] ?? selected[0]
    start(line, 'practice')
  }
  if (preview) {
    const close = () => setPreview(undefined)
    return <Sheet key="preview" title={preview.name} onClose={close}>
      <p>{preview.guide?.goal}</p>
      <PositionPlan line={preview} close={close}/>
      <button className="primary start-lesson" onClick={() => start(preview, mode)}><Play size={16}/>Начать урок</button>
    </Sheet>
  }
  return <Sheet title={compact ? 'Варианты' : course?.title ?? 'Мои варианты'}>
    {course && (compact ? <h3>{course.title}</h3> : <div className="intro">
      <p>{course.idea}</p>
      <details>
        <summary>Как играть и чего опасаться</summary>
        <div className="tip"><Lightbulb/>{course.plan}</div>
        <div className="tip caution"><TriangleAlert/>{course.danger}</div>
        <button className="text-button" onClick={() => go('openings')}>Другие дебюты<ChevronRight size={16}/></button>
      </details>
      <GameSample course={course}/>
    </div>)}
    <div className="line-tools">
      <SearchBox value={search} change={change} placeholder="Вариант или ходы"/>
      <button className="secondary small" disabled={!selected.length} onClick={random}
        title="Случайный вариант для практики" aria-label="Случайная практика"><Shuffle size={18}/></button>
    </div>
    {selected.length > 0 && <>
      <h3 className="section-title">{course ? 'Уроки' : 'Мои варианты'}</h3>
      {selected.map(l => <LineRow key={l.id} line={l} mode={mode} compact={compact}
        preview={l.guide && showPlans ? () => setPreview(l) : undefined}
        suffix={course ? lengthLabel(l) + (completed(p, l) ? ' · Пройдено' : '')
          : compact ? lengthLabel(l) + (l.side === 'w' ? ' · За белых' : ' · За чёрных') : undefined}/>)}
    </>}
    {related.length > 0 && !query && <details className="related">
      <summary>Ловушки · {related.length}</summary>
      {related.map(l => <LineRow key={l.id} line={l} mode="practice" compact={compact} suffix={l.side === 'w' ? 'За белых' : 'За чёрных'}/>)}
    </details>}
    {!selected.length && <p className="note">Нет подходящих вариантов</p>}
  </Sheet>
}

export function PgnSheet({ analysis }: {
  analysis?: { moves: string[]; side: Color; close: (saved: boolean) => void }
}) {
  const { set, start, p } = useApp()
  const [name, setName] = useState('')
  const [pgn, setPgn] = useState('')
  const [side, setSide] = useState<Color>(analysis?.side ?? 'w')
  const [error, fail] = useState('')
  function add(begin: boolean) {
    try {
      const line = analysis ? personal(name, analysis.moves, side) : importLine(name, pgn, side)
      const prev = p.custom.find(l => l.id === line.id)
      if (prev) { fail('Уже сохранено в «Моих» под названием «' + prev.name + '».'); return }
      set(current => ({ ...current, custom: [line, ...current.custom] }))
      if (begin) start(line)
      else analysis?.close(true)
    } catch { fail('Нужна запись с начала партии и хотя бы один ход за выбранный цвет.') }
  }
  return <Sheet className="pgn-sheet" title={analysis ? 'Сохранить вариант' : 'Загрузить партию'}
    onClose={analysis && (() => analysis.close(false))}>
    <form className="pgn-form" onSubmit={e => { e.preventDefault(); add(!analysis) }}>
      {analysis && <p>Сохраним ходы до этой позиции в разделе «Дебюты» → «Мои». Выберите, за кого их повторять.</p>}
      <label>Название<input value={name} onChange={e => setName(e.target.value)} required placeholder="Моя партия"/></label>
      <div className="filters" role="group" aria-label="За кого играть">
        {(['w', 'b'] as const).map(s => <button key={s} type="button" onClick={() => setSide(s)}
          disabled={s === 'b' && analysis?.moves.length === 1} aria-pressed={s === side}><Side side={s}/></button>)}
      </div>
      {analysis ? <details><summary>Посмотреть ходы</summary><p>{notation(analysis.moves)}</p></details> : <>
        <label className="record">Запись партии (PGN)
          <textarea required value={pgn} onChange={e => setPgn(e.target.value)} placeholder="1. e4 e5 2. Nf3 Nc6 3. Bc4" rows={4}
            autoCorrect="off" autoCapitalize="off" spellCheck={false}/>
        </label>
        <p className="note">Вставьте ходы с начала партии или выберите файл. Комментарии пропустим.</p>
        <label className="file"><FileUp size={18}/>Выбрать файл
          <input type="file" accept=".pgn,.txt,application/x-chess-pgn,text/plain" onChange={async e => {
            const file = e.currentTarget.files?.[0]
            if (!file) return
            try { setPgn(await file.text()); if (!name) setName(file.name.replace(/\.\w+$/, '')) }
            catch { fail('Не удалось прочитать файл.') }
          }}/>
        </label>
      </>}
      {error && <p className="warning" role="alert">{error}</p>}
      {analysis ? <>
        <button className="primary" disabled={!name.trim()}>Сохранить</button>
        <button className="secondary" type="button" disabled={!name.trim()} onClick={() => add(true)}>Сохранить и начать</button>
      </> : <button className="primary" disabled={!name.trim() || !pgn.trim()}>Сохранить и начать</button>}
    </form>
  </Sheet>
}

export function ExportPgn({ moves, name, duel }: { moves: string[]; name: string; duel?: Duel }) {
  return <button className="icon export" aria-label="Скачать PGN"
    title={duel ? 'Скачать запись партии (PGN)' : 'Скачать все ходы варианта (PGN)'} onClick={() => {
    const board = replay(moves)
    board.setHeader('Event', name.replace(/["\r\n]/g, ' '))
    if (duel) {
      board.setHeader('White', duel.side === 'w' ? 'Player' : 'Stockfish 19')
      board.setHeader('Black', duel.side === 'b' ? 'Player' : 'Stockfish 19')
    }
    if (duel?.resigned) board.setHeader('Result', duel.side === 'w' ? '0-1' : '1-0')
    else if (board.isCheckmate()) board.setHeader('Result', board.turn() === 'b' ? '1-0' : '0-1')
    else if (board.isDraw()) board.setHeader('Result', '1/2-1/2')
    download('chess-ninja.pgn', 'application/x-chess-pgn', board.pgn())
  }}><Download size={20}/></button>
}

export function Traps() {
  const [filter, select] = useState('all')
  const { p, start } = useApp()
  const group = traps.filter(l => filter === 'all' || filter === l.side)
  const rest = group.filter(l => !p.stats[l.id]?.perfect)
  const choose = rest.length ? rest : group
  return <main className="page">
    <div className="page-title">
      <h1>Ловушки</h1>
      <button className="secondary small" onClick={() => start(choose[Math.floor(Math.random() * choose.length)])}>
        <Shuffle size={18}/>Случайная
      </button>
    </div>
    <Filters value={filter} select={select}/>
    <div className="catalog trap-list">
      {group.map(l => {
        const n = Math.ceil((l.moves.length - l.start) / 2)
        return <button className="card-load course-card" key={l.id} onClick={() => start(l)}>
          <Diagram side={l.side} moves={l.moves} ply={l.start}/>
          <span className="card-text">
            <small><Side side={l.side}/> · {n} {plural(n, 'ход', 'хода', 'ходов')}</small>
            <b>{l.name}</b>
            <span>{p.stats[l.id]?.done ? <CircleCheck size={15}/> : <Zap size={14}/>}{byCourse.get(l.course)?.title}</span>
          </span>
        </button>
      })}
    </div>
  </main>
}
