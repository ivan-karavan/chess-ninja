import { useEffect, useRef, type ReactNode } from 'react'
import type { Color } from 'chess.js'
import {
  ArrowDownUp, BookOpen, Bot, ChartNoAxesColumn, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft,
  ChevronsRight, Crosshair, Flame, GraduationCap, Settings, Volume2, VolumeX, X, Zap,
} from 'lucide-react'
import { pages, useApp } from './store.ts'
import { changeMode, modes, streak, type Mode } from './training.ts'

const nav = {
  train: { title: 'Тренировка', icon: Crosshair },
  openings: { title: 'Дебюты', icon: BookOpen },
  traps: { title: 'Ловушки', icon: Zap },
  game: { title: 'Игра', icon: Bot },
  progress: { title: 'Прогресс', icon: ChartNoAxesColumn },
}

export function Side({ side, label = true }: { side: Color; label?: boolean }) {
  return <span className="side">
    <i className={side === 'w' ? 'disc white' : 'disc black'}/>
    {label && (side === 'w' ? 'За белых' : 'За чёрных')}
  </span>
}

export function plural(n: number, one: string, few: string, many: string) {
  return n % 100 >= 11 && n % 100 <= 14 ? many : n % 10 === 1 ? one : n % 10 >= 2 && n % 10 <= 4 ? few : many
}

const modeIcons = { learn: BookOpen, practice: Crosshair, exam: GraduationCap }

export function ModeChoices() {
  const { p, set, show } = useApp()
  const description = {
    learn: p.settings.arrows
      ? 'Новые ходы показываем стрелкой. Знакомые сыграйте сами.'
      : 'Стрелки выключены. Чтобы увидеть ход, нажмите «Подсказка».',
    practice: 'Подскажем по просьбе или после ошибки.',
    exam: 'Без подсказок даже после ошибки. Разбор в конце.',
  }
  return <div className="mode-choices" role="group" aria-label="Режим тренировки">
    {(Object.keys(modes) as Mode[]).map(mode => {
      const Icon = modeIcons[mode]
      const current = mode === p.session.mode
      return <button key={mode} aria-pressed={current} aria-label={modes[mode]}
        aria-description={description[mode]} onClick={() => {
          set(profile => changeMode(profile, mode))
          show(null)
        }}>
        <Icon size={20}/>
        <span><b>{modes[mode]}</b><small>{description[mode]}</small></span>
        {current && <Check size={18}/>}
      </button>
    })}
  </div>
}

export function Navigation({ className }: { className: string }) {
  const { page, go } = useApp()
  return <nav className={className} aria-label="Разделы">
    {pages.map(k => {
      const { title, icon: Icon } = nav[k]
      return <button key={k} onClick={() => go(k)} aria-current={page === k ? 'page' : undefined}>
        <Icon size={20}/><span>{title}</span>
      </button>
    })}
  </nav>
}

export function ModePicker() {
  const { p, show, sheet } = useApp()
  const ModeIcon = modeIcons[p.session.mode]
  return <button className="mode-picker" aria-haspopup="dialog" aria-expanded={sheet === 'modes'}
    aria-label={'Режим тренировки. ' + modes[p.session.mode]} onClick={() => show('modes')}>
    <ModeIcon size={17}/>{modes[p.session.mode]}<ChevronDown size={16}/>
  </button>
}

export function Header() {
  const { p, page, go, show } = useApp()
  const days = streak(p)
  return <header className="top">
    <div className="bar">
      <button className="brand" onClick={() => go('train')} aria-label="Chess Ninja">
        <img src="./ninja.svg" alt="" width="44" height="44"/>
        <span>Chess<span>Ninja</span></span>
      </button>
      <Navigation className="nav"/>
      <div className="head-actions">
        {page === 'train' && <ModePicker/>}
        <button className="streak" aria-label={'Серия тренировок, ' + days + ' ' + plural(days, 'день', 'дня', 'дней')} onClick={() => go('progress')}>
          <Flame size={20} fill="currentColor"/><b>{days}</b>
        </button>
        <span className="vline"/>
        <button className="icon" aria-label="Настройки" onClick={() => show('settings')}><Settings size={22}/></button>
      </div>
    </div>
  </header>
}

export function Sheet({ title, children, actions, onClose, className }: {
  title: string; children: ReactNode; actions?: ReactNode; onClose?: () => void; className?: string
}) {
  const { show } = useApp()
  const ref = useRef<HTMLDialogElement>(null)
  const close = onClose ?? (() => show(null))
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} className={className} aria-labelledby="modal-heading"
    onCancel={e => { e.preventDefault(); close() }}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="dialog-content">
      <div className="sheet-heading">
        <h2 id="modal-heading">{title}</h2>
        {actions}
        <button className="icon" aria-label="Закрыть" onClick={close}><X/></button>
      </div>
      {children}
    </div>
  </dialog>
}

export function BoardTools({ flip, ply, live, jump, moves }: {
  flip: () => void; ply: number; live: number; jump: (ply: number) => void; moves: string[]
}) {
  const { p: { settings }, configure } = useApp()
  return <div className="board-tools">
    <div>
      <button className="icon" onClick={flip} aria-label="Перевернуть доску" title="Перевернуть доску"><ArrowDownUp/></button>
      <button className="icon" aria-label={settings.sound ? 'Выключить звук' : 'Включить звук'}
        onClick={() => configure({ sound: !settings.sound })}>
        {settings.sound ? <Volume2/> : <VolumeX/>}
      </button>
    </div>
    {live > 0 ? <Notation moves={moves} ply={ply} jump={jump}/>
      : <span className="turn"><Side side="w" label={false}/>Ход белых</span>}
    <div>
      <button className="icon" onClick={() => jump(0)} disabled={ply === 0} aria-label="К началу записи"><ChevronsLeft/></button>
      <button className="icon" onClick={() => jump(ply - 1)} disabled={ply === 0} aria-label="Предыдущий ход"><ChevronLeft/></button>
      <button className="icon" onClick={() => jump(ply + 1)} disabled={ply === live} aria-label="Следующий ход"><ChevronRight/></button>
      <button className="icon" onClick={() => jump(live)} disabled={ply === live} aria-label="К последнему ходу"><ChevronsRight/></button>
    </div>
  </div>
}

export function Notation({ moves, ply, jump }: { moves: string[]; ply: number; jump: (ply: number) => void }) {
  const rail = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const bar = rail.current!
    const active = bar.querySelector<HTMLElement>('button.active')
    const follow = () => {
      bar.scrollTop = active?.parentElement?.offsetTop ?? 0
    }
    follow()
    const observer = new ResizeObserver(follow)
    observer.observe(bar)
    if (active) observer.observe(active)
    return () => observer.disconnect()
  }, [ply])
  return <div className="notation" ref={rail} aria-label="Запись ходов">
    {moves.map((san, i) => <span className="half" key={i}>
      {i % 2 === 0 && <span className="number">{i / 2 + 1}.</span>}
      <button className={ply === i + 1 ? 'active' : ''} onClick={() => jump(i + 1)}>{san}</button>
    </span>)}
  </div>
}

export function opposite(side: Color): Color {
  return side === 'w' ? 'b' : 'w'
}
