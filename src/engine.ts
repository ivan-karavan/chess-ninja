import type { Move } from 'chess.js'
import type { Level } from './training.ts'
import { readScore, type Score } from './analysis.ts'

const levels = {
  easy: { skill: 0, depth: 2, time: 160 },
  normal: { skill: 6, depth: 7, time: 450 },
  hard: { skill: 17, depth: 14, time: 1100 },
  analysis: { skill: 20, depth: 15, time: 1200 },
}

// An independent UCI worker per search makes cancellation unambiguous: an old
// result can never be applied to a different position after undo or navigation.
export function search(history: Move[], legal: Move[], level: Level | 'analysis',
  success: (move: Move, score?: Score) => void, failure: () => void) {
  const { skill, depth, time } = levels[level]
  let score: Score | undefined
  let worker: Worker
  try { worker = new Worker('./engine/stockfish-19-lite-single.js') }
  catch { failure(); return }
  const timer = window.setTimeout(fail, 15000)
  function stop() {
    window.clearTimeout(timer)
    worker.terminate()
  }
  function fail() {
    stop()
    failure()
  }
  worker.onerror = fail
  worker.onmessage = ({ data }) => {
    const message = String(data).trim()
    if (message === 'uciok') {
      worker.postMessage('setoption name Skill Level value ' + skill)
      worker.postMessage('isready')
    } else if (message === 'readyok') {
      worker.postMessage('position startpos' + (history.length ? ' moves ' + history.map(m => m.lan).join(' ') : ''))
      worker.postMessage('go depth ' + depth + ' movetime ' + time)
    } else if (message.startsWith('info depth ') && level === 'analysis') {
      score = readScore(message, history.length % 2 ? 'b' : 'w') ?? score
    } else if (message.startsWith('bestmove ')) {
      const best = legal.find(m => m.lan === message.split(/\s+/)[1])
      stop()
      if (best) success(best, score)
      else failure()
    }
  }
  worker.postMessage('uci')
  return stop
}
