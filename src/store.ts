import { createContext, useContext, useEffect, useState } from 'react'
import type { Color } from 'chess.js'
import { createProfile, openLine, restore, type Mode, type Profile, type Settings } from './training.ts'
import type { Line } from './library.ts'

export const storageKey = 'chess-ninja-v1'
export const pages = ['train', 'openings', 'traps', 'game', 'progress'] as const
export type Page = (typeof pages)[number]
export type Sheet = 'settings' | 'modes' | 'import' | 'lines' | 'lesson' | { course: string }
  | { analysis: string[]; side: Color; from?: number } | null

function route() {
  const page = location.hash.slice(1) as Page
  return pages.includes(page) ? page : 'train'
}

function read() {
  try {
    const raw = localStorage.getItem(storageKey)
    return { data: raw ? restore(raw) : createProfile(), failed: false }
  } catch {
    return { data: createProfile(), failed: true }
  }
}

export function useController() {
  const [loaded] = useState(read)
  const [p, set] = useState(loaded.data)
  const [page, setPage] = useState(route)
  const [sheet, show] = useState<Sheet>(null)
  const [problem, setProblem] = useState(loaded.failed ? 'read' : '')
  const [run, setRun] = useState(0)

  useEffect(() => {
    if (problem === 'read') return
    try {
      localStorage.setItem(storageKey, JSON.stringify(p))
      if (problem) setProblem('')
    } catch { setProblem('write') }
  }, [p, problem])

  useEffect(() => {
    const navigate = () => {
      setPage(route())
      show(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  function go(to: Page) {
    show(null)
    if (page !== to) {
      location.hash = to
      setPage(to)
    }
    window.scrollTo(0, 0)
  }

  function start(line: Line, mode: Mode = line.kind === 'trap' ? 'practice' : 'learn', ply = line.start) {
    set(current => openLine(current, line, mode, ply))
    setRun(n => n + 1)
    go('train')
  }

  function configure(patch: Partial<Settings>) {
    set(current => ({ ...current, settings: { ...current.settings, ...patch } }))
  }

  function replace(profile: Profile) {
    set(profile)
    setProblem('')
    setRun(n => n + 1)
    go('train')
  }

  function star(id: string) {
    set(current => ({ ...current, stars: current.stars.includes(id)
      ? current.stars.filter(s => s !== id) : [...current.stars, id] }))
  }

  return { p, set, page, go, sheet, show, run, start, configure, replace, problem, star }
}

export const Store = createContext<ReturnType<typeof useController> | null>(null)
export function useApp() {
  return useContext(Store)!
}

export function download(name: string, type: string, content: string) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(new Blob([content], { type }))
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

let audio: AudioContext | undefined
export function feedback(settings: Settings, type: 'move' | 'error' | 'capture') {
  if (settings.haptics && type === 'error') navigator.vibrate?.(45)
  if (!settings.sound || !window.AudioContext) return
  try {
    audio ??= new AudioContext()
    if (audio.state !== 'running') void audio.resume().catch(() => {})
    const duration = type === 'error' ? .105 : .065
    const noise = audio.createBuffer(1, Math.floor(audio.sampleRate * duration), audio.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) {
      const t = i / audio.sampleRate
      const decay = Math.exp(-t * (type === 'error' ? 42 : 90))
      data[i] = (Math.random() * 2 - 1) * decay
    }
    const source = audio.createBufferSource()
    const filter = audio.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = type === 'error' ? 320 : type === 'capture' ? 1700 : 970
    source.buffer = noise
    source.connect(filter).connect(audio.destination)
    source.start()
  } catch { /* Silent mode must never interrupt a move. */ }
}
