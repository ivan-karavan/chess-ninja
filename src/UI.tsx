import { useEffect, useRef, type ReactNode } from 'react'
import type { Color } from 'chess.js'
import {
  ArrowDownUp, BookOpen, Bot, ChartNoAxesColumn, ChevronLeft, ChevronRight, ChevronsLeft,
  ChevronsRight, Crosshair, Flame, Settings, Volume2, VolumeX, X, Zap,
} from 'lucide-react'
import { pages, useApp } from './store.ts'
import { streak } from './training.ts'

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

export function Header() {
  const { p, page, go, show } = useApp()
  const days = streak(p)
  return <header className="top">
    <div className="bar">
      <button className="brand" onClick={() => go('train')} aria-label="Chess Ninja">
        <img src="./ninja.svg" alt="" width="44" height="44"/>
        <span>Chess<span>Ninja</span></span>
      </button>
      <nav className="nav" aria-label="Разделы">
        {pages.map(k => {
          const { title, icon: Icon } = nav[k]
          return <button key={k} onClick={() => go(k)} aria-current={page === k ? 'page' : undefined}>
            <Icon size={20} strokeWidth={2}/><span>{title}</span>
          </button>
        })}
      </nav>
      <div className="head-actions">
        <button className="streak" aria-label={'Серия тренировок, ' + days + ' ' + plural(days, 'день', 'дня', 'дней')} onClick={() => go('progress')}>
          <Flame size={20} fill="currentColor"/><b>{days}</b>
        </button>
        <span className="vline"/>
        <button className="icon" aria-label="Настройки" onClick={() => show('settings')}><Settings size={22}/></button>
      </div>
    </div>
  </header>
}

export function Sheet({ title, children }: { title: string; children: ReactNode }) {
  const { show } = useApp()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-labelledby="modal-heading" onCancel={() => show(null)}
    onClick={e => { if (e.target === e.currentTarget) show(null) }}>
    <div className="dialog-content">
      <div className="sheet-heading">
        <h2 id="modal-heading">{title}</h2>
        <button className="icon" aria-label="Закрыть" onClick={() => show(null)}><X/></button>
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
    const bar = rail.current
    const active = bar?.querySelector('button.active') as HTMLElement | null
    if (active && bar) bar.scrollLeft = active.offsetLeft - bar.clientWidth / 2 + active.clientWidth / 2
    else if (bar) bar.scrollLeft = 0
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
