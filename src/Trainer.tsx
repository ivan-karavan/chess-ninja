import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { BookOpen, Bookmark, Bot, Check, ChevronDown, ChevronRight, CircleCheck, Crosshair, ScanSearch,
  GraduationCap, History, Lightbulb, ListTree, Play, RotateCcw, Target, Zap } from 'lucide-react'
import type { Move } from 'chess.js'
import { Board } from './Board.tsx'
import { commentary, identify } from './coach.ts'
import { BoardTools, Side, opposite } from './UI.tsx'
import { byCourse, studyLines, traps, type Line } from './library.ts'
import { feedback, useApp } from './store.ts'
import { answer, getLine, giveHint, isUserTurn, modes, replay, reply, shouldReveal, trainingName, type Mode } from './training.ts'

const modeIcons = { learn: BookOpen, practice: Crosshair, exam: GraduationCap }

function Cover({ line }: { line: Line }) {
  const { p, show, go, star } = useApp()
  const course = byCourse.get(line.course)
  const isTrap = line.kind === 'trap'
  const active = p.session.ply < line.moves.length
  const name = active ? trainingName(p, line) : line.name
  const favorite = p.stars.includes(line.course)
  const title = isTrap || !course ? name : course.title
  const subtitle = isTrap ? course!.title : !course ? 'Мой вариант' : line.kind === 'book' ? line.eco + ' · ' + name : name
  return <section className="cover">
    <div className="cover-meta">
      {isTrap ? <span className="trap-tag"><Zap size={14}/> Ловушка</span> : <span>{line.eco}</span>}
      <span className="separator"/><Side side={line.side}/>
    </div>
    <h1 className={title.length > 23 ? 'long' : ''}>
      <button onClick={() => {
        if (active && !shouldReveal(p)) return isTrap ? go('traps') : show('lines')
        return course ? show({ course: course.id }) : go('openings')
      }}>{title}</button>
    </h1>
    <button className="subtitle" onClick={() => isTrap ? go('traps') : show('lines')}>
      <span>{subtitle}</span><ChevronDown size={16}/>
    </button>
    {course && <button className={'favorite icon' + (favorite ? ' active' : '')}
      aria-label={favorite ? 'Убрать из избранного' : 'В избранное'} aria-pressed={favorite} onClick={() => star(course.id)}>
      <Bookmark size={19} fill={favorite ? 'currentColor' : 'none'}/>
    </button>}
  </section>
}

function Coach({ title, text, tone = '', next }: { title: string; text: string; tone?: string; next?: string }) {
  return <div className={'coach ' + tone} role="status" aria-live="polite">
    <span className="coach-icon">
      {tone === 'review' ? <History size={22}/> : tone === 'success' ? <Check/> :
        <img src="./ninja.svg" width="38" height="38" alt=""/>}
    </span>
    <div>
      <h3>{title}{next && <span>{next}</span>}</h3>
      {text.split('\n').map((row, i) => <p key={i}>
        {row.split(/\b((?:[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|O-O(?:-O)?)(?:[+#])?)/g)
          .map((part, j) => j % 2 ? <b key={j}>{part}</b> : part)}
      </p>)}
    </div>
  </div>
}

function prompt(line: Line, ply: number, mode: Mode) {
  if (mode === 'exam') return 'Вспомните продолжение без подсказок. Засчитывается первая попытка.'
  if (line.task && ply === line.start) return line.task
  if (line.kind === 'trap') return 'Найдите продолжение комбинации.'
  return 'Сыграйте по памяти. После ошибки появится подсказка.'
}

function Finish({ line, children }: { line: Line; children: ReactNode }) {
  const { p, start, set, go, show } = useApp()
  const { session: s } = p
  const group = line.kind === 'trap' ? traps : studyLines.get(line.course) ?? p.custom
  const next = group[(group.findIndex(l => l.id === line.id) + 1) % group.length]
  const failed = p.stats[line.id]?.missed[0]
  const clean = s.correct === s.answers
  const title = s.start > line.start ? 'Повтор завершён' : line.kind === 'trap' ? 'Ловушка решена' : 'Вариант пройден'
  function playOn() {
    if (p.duel && !p.duel.resigned && !replay(p.duel.moves).isGameOver()
      && !confirm('Заменить текущую партию позицией из урока?')) return
    set({ ...p, duel: { moves: line.moves, side: line.side, start: line.moves.length, resigned: false } })
    go('game')
  }
  return <div className="finish">
    <div className="finish-head"><CircleCheck size={26}/><h2>{title}</h2></div>
    <strong>{s.correct} из {s.answers} с первой попытки</strong>
    {children}
    <p>{line.summary}</p>
    {line.defence && <p><b>Как защититься. </b>{line.defence}</p>}
    <div className="finish-links">
      <button onClick={() => start(line, s.mode)}><RotateCcw/>Ещё раз</button>
      <button onClick={() => show({ analysis: line.moves, side: line.side })}><ScanSearch/>Разбор</button>
      {!replay(line.moves).isGameOver() && <button onClick={playOn}><Bot/>Доиграть</button>}
    </div>
    <div className="actions">
      {!clean && failed !== undefined
        ? <button className="secondary" onClick={() => start(line, 'practice', failed)}>К ошибке</button>
        : s.mode === 'learn' && <button className="secondary" onClick={() => start(line, 'practice')}>Закрепить</button>}
      {group.length > 1 && <button className="primary" onClick={() => start(next, s.mode)}>Дальше<ChevronRight/></button>}
    </div>
  </div>
}

export function Trainer() {
  const { p, set, sheet, show, start, go } = useApp()
  const { session: s, settings } = p
  const line = getLine(p)
  const [flip, setFlip] = useState(false)
  const [cursor, setCursor] = useState<number | null>(null)
  const ply = cursor ?? s.ply
  const live = cursor == null
  const complete = s.ply === line.moves.length
  const user = isUserTurn(line, s.ply)
  const played = (n: number) => Math.floor((n + (line.side === 'w' ? 1 : 0)) / 2)
  const turns = played(line.moves.length) - played(s.start)
  const step = Math.max(1, Math.min(turns, played(ply) - played(s.start) + Number(isUserTurn(line, ply))))
  const chess = useMemo(() => replay(line.moves, ply), [line, ply])
  const history = useMemo(() => chess.history({ verbose: true }), [chess])
  const last = history.at(-1)
  const ownPly = ply - (last?.color === line.side ? 1 : 2)
  const own = ownPly >= s.start ? history[ownPly] : undefined
  const legal = useMemo(() => chess.moves({ verbose: true }), [chess])
  const expected = legal.find(m => m.san === line.moves[ply])
  const wrong = legal.find(m => m.san === s.wrong)
  const reveal = live && shouldReveal(p)
  const arrow = reveal && (s.mode !== 'learn' || settings.arrows)
  const jump = (i: number) => setCursor(i >= s.ply ? null : Math.max(0, i))

  useEffect(() => {
    if (user || complete || !live || sheet) return
    const id = window.setTimeout(() => {
      const now = Date.now()
      set(current => current.session === s ? reply(current, now) : current)
      if (s.ply > 0) feedback(settings, expected?.captured ? 'capture' : 'move')
    }, settings.delay)
    return () => clearTimeout(id)
  }, [s, settings, expected, user, complete, live, sheet, set])

  function submit(move: Move, help = false) {
    if (!user || !live || complete) return
    const now = Date.now()
    const right = move.san === line.moves[ply]
    feedback(settings, right ? move.captured ? 'capture' : 'move' : 'error')
    set(current => current.session === s ? answer(help ? giveHint(current) : current, move.san, now) : current)
  }

  const hint = () => {
    if (!user || !expected || s.mode === 'exam') return
    if (reveal) submit(expected, true)
    else set(giveHint)
  }

  function instructions() {
    if (!live) {
      return <Coach tone="review" title={last ? 'Просмотр · ' + last.san : 'Начальная позиция'}
        text={last ? commentary(line, ply - 1, last) : 'Перемещайтесь по записи под доской. Для продолжения вернитесь к текущему ходу.'}/>
    }
    if (wrong && expected) {
      const alternative = identify(line, ply, wrong.san)
      const tried = wrong.san + (alternative ? ' · ' + alternative : '') + '. ' + commentary(line, ply, wrong)
      const correction = reveal ? '\nЗдесь ' + expected.san + '. ' + commentary(line, ply, expected) : ''
      return <Coach tone="mistake" title="Другой вариант" text={tried + correction}/>
    }
    const turn = chess.isCheck() ? 'Шах! Ваш ход' : 'Ваш ход'
    if (reveal && expected && (s.hint || !own)) {
      return <Coach title={(s.hint ? 'Подсказка' : turn) + ' · ' + expected.san} text={commentary(line, ply, expected)}/>
    }
    if (own) {
      const next = complete ? undefined : !user ? 'Ход соперника' : reveal && expected ? 'Сыграйте ' + expected.san : turn
      return <Coach tone="success" title={'Верно · ' + own.san} text={commentary(line, ownPly, own)} next={next}/>
    }
    if (!user) return <Coach title="Ход соперника" text="Соперник делает ход…"/>
    return <Coach title={turn} text={prompt(line, ply, s.mode)}/>
  }

  const initial = s.start === 0 || !line.start
  return <main className="workspace">
    <Cover line={line}/>
    <div className="playfield">
      <Board chess={chess} last={last} hint={arrow ? expected : undefined} wrong={live ? wrong : undefined}
        locked={!user || !live || complete} side={flip ? opposite(line.side) : line.side} settings={settings} ply={ply}
        onMove={submit}/>
      <BoardTools flip={() => setFlip(v => !v)} ply={ply} live={s.ply} moves={line.moves.slice(0, s.ply)} jump={jump}/>
    </div>
    <section className="training-panel">
      <div className="mode-tabs" role="group" aria-label="Режим тренировки">
        {(Object.keys(modes) as Mode[]).map(mode => {
          const Icon = modeIcons[mode]
          return <button key={mode} aria-pressed={mode === s.mode}
            onClick={() => { if (mode !== s.mode) start(line, mode) }}>
            <Icon size={18}/>{modes[mode]}
          </button>
        })}
      </div>
      {complete && live ? <Finish line={line}>{instructions()}</Finish> :
        <div className="lesson-body">
          <div className="step-area">
            <div className="step-header">
              <strong>Ход {step} <span>из {turns}</span></strong>
              {s.mode !== 'exam' && <button className="inspect" aria-label="Разбор" onClick={() => {
                if (s.mode === 'practice' && live && user) set(current => giveHint(current, 'analysis'))
                show({ analysis: line.moves.slice(0, ply), side: line.side })
              }}><ScanSearch size={17}/>Разбор</button>}
              <button onClick={() => line.kind === 'trap' ? go('traps') : show('lines')}>
                <ListTree size={18}/>{line.kind === 'trap' ? 'Все ловушки' : 'Варианты'}
              </button>
            </div>
            <div className="progress-track" aria-hidden="true">
              {Array.from({ length: Math.min(turns, 36) }, (_, i) =>
                <i className={i < Math.ceil(step * Math.min(turns, 36) / turns) ? 'lit' : ''} key={i}/>)}
            </div>
          </div>
          {instructions()}
          <div className="actions">
            {live ? <>
              <button className="secondary" aria-label="Начать заново" title="Начать заново" onClick={() => start(line, s.mode, 0)}>
                <RotateCcw size={19}/>{initial ? 'Сначала' : 'С хода 1'}
              </button>
              <button className="primary" disabled={!user || s.mode === 'exam'} onClick={hint}
                aria-label={reveal && expected ? 'Сыграть ' + expected.san : 'Подсказка'}>
                {reveal && expected ? <><Play size={18} fill="currentColor"/>Сыграть <b>{expected.san}</b></> : s.mode === 'exam'
                  ? <><Target size={19}/>Без подсказок</> : <><Lightbulb size={19}/>Подсказка</>}
              </button>
            </> : <button className="primary" onClick={() => setCursor(null)}>Вернуться к партии<ChevronRight/></button>}
          </div>
        </div>}
    </section>
  </main>
}
