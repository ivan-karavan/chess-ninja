import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ArrowLeft, Bookmark, Bot, Check, ChevronDown, ChevronRight, CircleCheck, Ellipsis, History, Info, Lightbulb,
  Play, RotateCcw, ScanSearch, Settings, Zap } from 'lucide-react'
import type { Move } from 'chess.js'
import { Board } from './Board.tsx'
import { PositionPlan } from './Catalog.tsx'
import { commentary, identify } from './coach.ts'
import { names } from './Pieces.tsx'
import { BoardTools, ModeChoices, ModePicker, Sheet, Side, opposite } from './UI.tsx'
import { byCourse, studyLines, traps, type Line } from './library.ts'
import { feedback, useApp } from './store.ts'
import { answer, getLine, giveHint, isUserTurn, recordGuidance, replay, reply, shouldReveal, trainingName, type Mode } from './training.ts'

function Favorite({ line }: { line: Line }) {
  const { p, star } = useApp()
  const favorite = p.stars.includes(line.course)
  return <button className={'favorite icon' + (favorite ? ' active' : '')}
    aria-label={favorite ? 'Убрать из избранного' : 'В избранное'} aria-pressed={favorite} onClick={() => star(line.course)}>
    <Bookmark size={19} fill={favorite ? 'currentColor' : 'none'}/>
  </button>
}

function Cover({ line, step, turns }: { line: Line; step: number; turns: number }) {
  const { p, show, go } = useApp()
  const course = byCourse.get(line.course)
  const isTrap = line.kind === 'trap'
  const active = p.session.ply < line.moves.length
  const name = active || line.kind === 'book' ? trainingName(p, line) : line.name
  // Imported file names can be several lines tall. Keep the full name in the list.
  const personalTitle = !course && name.length > 36 ? 'Вариант №' + (p.custom.indexOf(line) + 1) : name
  const title = !course ? personalTitle : isTrap ? name : course.title
  const subtitle = isTrap ? course!.title : !course ? 'Мои варианты' : name
  return <section className="cover">
    <button className="lesson-back icon" aria-label={isTrap ? 'Назад к ловушкам' : 'Назад к дебютам'}
      onClick={() => go(isTrap ? 'traps' : 'openings')}><ArrowLeft size={21}/></button>
    <div className="cover-meta">
      {isTrap && <span className="trap-tag"><Zap size={14}/> Ловушка</span>}
      <Side side={line.side}/>
    </div>
    <h1 className={title.length > 23 ? 'long' : ''}>
      <button title={!course ? name : undefined} onClick={() => {
        if (!course) return show('lines')
        if (active && !shouldReveal(p)) return isTrap ? go('traps') : show('lines')
        show({ course: course.id })
      }}>{title}</button>
    </h1>
    <button className="subtitle" aria-label={subtitle} title={isTrap ? 'Все ловушки' : 'Выбрать вариант'}
      onClick={() => isTrap ? go('traps') : show('lines')}>
      <span>{subtitle}</span><ChevronDown size={16}/>
    </button>
    {course && <Favorite line={line}/>}
    <span className="lesson-count" aria-label={`Ход ${step} из ${turns}`}>{step} / {turns}</span>
    <button className="lesson-more icon" aria-label="Меню тренировки" aria-haspopup="dialog"
      onClick={() => show('lesson')}><Ellipsis size={22}/></button>
  </section>
}

function notation(text: string) {
  return text.split(/\b((?:[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|O-O(?:-O)?)(?:[+#])?)/g)
    .map((part, j) => j % 2 ? <b key={j}>{part}</b> : part)
}

function Coach({ title, text, tone = '', next, detail, assessment }: {
  title: string; text: string; tone?: string; next?: ReactNode; assessment?: string
  detail?: { className: string; title: string; text: string }
}) {
  return <div className={'coach ' + tone} role="status" aria-live="polite">
    <span className="coach-icon">
      {tone === 'review' ? <History size={22}/> : tone === 'success' ? <Check/> :
        <img src="./ninja.svg" width="38" height="38" alt=""/>}
    </span>
    {/* A new explanation starts at the top even if the previous one was scrolled. */}
    <div key={title + text + (detail?.title ?? '')}>
      <h3>{title}{next && <span>{next}</span>}</h3>
      <p>{notation(text)}</p>
      {detail && <p className={detail.className}><strong>{detail.title}</strong>{' '}{notation(detail.text)}</p>}
      {assessment && <p className="assessment">{assessment}</p>}
    </div>
  </div>
}

function prompt(line: Line, ply: number, mode: Mode) {
  if (mode === 'exam') return 'Найдите ход без подсказок. В зачёт идёт первая попытка.'
  if (line.task && ply === line.start) return line.task
  if (line.kind === 'trap') return 'Как продолжить атаку?'
  return mode === 'learn' ? 'Попробуйте сыграть сами. Если нужно, нажмите «Подсказка».'
    : 'Сыграйте по памяти. Если ошибётесь, покажем ход.'
}

function instruction(move: Move) {
  const piece = names[move.piece]
  return piece[0].toUpperCase() + piece.slice(1) + ' ' + move.from + ' → ' + move.to
    + (move.promotion ? ' · ' + names[move.promotion] : '')
}

function Finish({ line, children }: { line: Line; children: (plan?: ReactNode) => ReactNode }) {
  const { p, start, set, go, show } = useApp()
  const [details, setDetails] = useState(false)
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
    <div className="finish-head">
      <CircleCheck size={22}/><h2>{title}</h2>
      <button onClick={() => setDetails(true)} aria-label="Итоги тренировки" title="Итоги тренировки">
        {s.correct} из {s.answers}<Info size={17}/>
      </button>
    </div>
    {children((line.guide || line.defence) && <button className="finish-plan" onClick={() => setDetails(true)} aria-haspopup="dialog">
      {line.defence ? 'Как защититься' : line.guide?.continuation.length ? 'Как играть дальше' : 'Что решило партию'}
      <ChevronRight size={16}/>
    </button>)}
    {details && <Sheet title="Итоги тренировки" onClose={() => setDetails(false)}>
      <p><strong>{s.correct} из {s.answers} с первой попытки</strong></p>
      <PositionPlan line={line} close={() => setDetails(false)}/>
    </Sheet>}
    <div className="finish-links">
      <button onClick={() => start(line, s.mode)}><RotateCcw/>Ещё раз</button>
      <button onClick={() => show({ analysis: line.moves, side: line.side })}><ScanSearch/>Разбор</button>
      {!replay(line.moves).isGameOver() && <button onClick={playOn}><Bot/>Доиграть</button>}
    </div>
    <div className="actions">
      {!clean && failed !== undefined
        ? <button className="secondary" onClick={() => start(line, 'practice', failed)}>К ошибке</button>
        : s.guided && <button className="secondary" onClick={() => start(line, 'practice')}>По памяти</button>}
      {group.length > 1 && <button className="primary" onClick={() => start(next, s.mode)}>Дальше<ChevronRight/></button>}
    </div>
  </div>
}

export function Trainer() {
  const { p, set, sheet, show, start } = useApp()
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
  const turn = chess.isCheck() ? 'Шах! Ваш ход' : 'Ваш ход'
  const next = !live ? 'Просмотр' : !user ? 'Ход соперника' : reveal && expected && own && !s.hint && !wrong ? instruction(expected) : turn
  const jump = (i: number) => setCursor(i >= s.ply ? null : Math.max(0, i))

  useEffect(() => {
    if (reveal && !sheet && s.mode === 'learn' && !s.guided) {
      set(current => current.session === s ? recordGuidance(current) : current)
    }
  }, [s, reveal, sheet, set])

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

  function instructions(plan?: ReactNode) {
    const theirs = last && last.color !== line.side
    const hideReply = s.mode === 'exam' && !complete
    if (!live) {
      return <Coach tone="review" title={last ? 'Просмотр · ' + last.san : 'Начальная позиция'}
        text={!last ? 'Листайте ходы стрелками под доской.' : theirs && hideReply
          ? 'Разбор ответа соперника будет доступен после экзамена.' : commentary(line, ply - 1, last)}/>
    }
    if (wrong && expected) {
      const alternative = identify(line, ply, wrong.san)
      const title = alternative ? wrong.san + ' · ' + alternative : 'Другой вариант · ' + wrong.san
      const text = commentary(line, ply, wrong)
      if (!reveal) return <Coach tone="mistake" title={title} text={text}/>
      return <Coach tone="mistake" title={'Сыграйте ' + expected.san} text={commentary(line, ply, expected)}
        detail={{ className: 'alternative', title: title + '.', text }}/>
    }
    const opponent = theirs && !hideReply ? {
      className: 'opponent', title: (last.color === 'w' ? 'Белые' : 'Чёрные') + ' · ' + last.san,
      text: commentary(line, ply - 1, last),
    } : undefined
    if (reveal && expected && (s.hint || !own)) {
      return <Coach title={instruction(expected)} text={commentary(line, ply, expected)} detail={opponent}/>
    }
    if (own) {
      return <Coach tone="success" title={'Верно · ' + own.san} text={commentary(line, ownPly, own)}
        next={complete ? plan : next} detail={opponent} assessment={complete ? line.guide?.assessment : undefined}/>
    }
    if (!user) return <Coach title="Ход белых" text="Вы играете за чёрных."/>
    return <Coach title={turn} text={prompt(line, ply, s.mode)} detail={opponent}/>
  }

  const initial = s.start === 0 || !line.start
  const restart = <button className="restart" aria-label="Начать заново" title="Начать заново" onClick={() => start(line, s.mode, 0)}>
    <RotateCcw size={17}/>{initial ? 'Сначала' : 'С хода 1'}
  </button>
  const tools = <BoardTools flip={() => setFlip(v => !v)} ply={ply} live={s.ply} moves={line.moves.slice(0, s.ply)} jump={jump}/>
  return <main className="workspace lesson">
    <aside className="lesson-info">
      <Cover line={line} step={step} turns={turns}/>
      <section className="mode-panel">
        <h2>Режим тренировки</h2>
        <ModeChoices/>
      </section>
    </aside>
    <div className="playfield">
      <div className="board-frame">
        <Board chess={chess} last={last} hint={arrow ? expected : undefined} wrong={live ? wrong : undefined}
          locked={!user || !live || complete} side={flip ? opposite(line.side) : line.side} settings={settings} ply={ply}
          onMove={submit}/>
      </div>
      {tools}
    </div>
    <section className="training-panel">
      {complete && live ? <Finish line={line}>{instructions}</Finish> :
        <div className="lesson-body">
          <div className="step-header">
            <strong>Ход {step} <span>из {turns}</span></strong>
            <span className="lesson-turn">{next}</span>
            <div className="progress-track" aria-hidden="true">
              {Array.from({ length: Math.min(turns, 36) }, (_, i) =>
                <i className={i < Math.ceil(step * Math.min(turns, 36) / turns) ? 'lit' : ''} key={i}/>)}
            </div>
            {restart}
          </div>
          {instructions()}
          <div className="actions">
            {s.mode !== 'exam' && <button className="secondary inspect" aria-label="Разбор"
              title={live && user ? 'Разбор считается подсказкой' : 'Разбор позиции'} onClick={() => {
                if (live && user) set(current => giveHint(current, 'analysis'))
                show({ analysis: line.moves.slice(0, ply), side: line.side })
              }}><ScanSearch size={18}/>Разбор</button>}
            {!live ? <button className="primary" aria-label="Вернуться к партии" onClick={() => setCursor(null)}>К партии<ChevronRight/></button>
              : s.mode !== 'exam' && <button className="primary lesson-hint" disabled={!user} onClick={hint}>
                {reveal && expected ? <><Play size={16} fill="currentColor"/>Сыграть {expected.san}</>
                  : <><Lightbulb size={19}/>Подсказка</>}
              </button>}
          </div>
        </div>}
    </section>
    {sheet === 'lesson' && <Sheet title="Тренировка" className="lesson-menu">
      <div className="lesson-options">
        <ModePicker/>
        {byCourse.has(line.course) && <Favorite line={line}/>}
        <button className="icon" aria-label="Настройки" onClick={() => show('settings')}><Settings size={21}/></button>
      </div>
      {tools}
      {restart}
    </Sheet>}
  </main>
}
