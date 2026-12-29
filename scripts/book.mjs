import { writeFile } from 'node:fs/promises'
import { rawGraph } from 'chess-openings-graph'
import { Chess } from 'chess.js'

// Order matters: a specialised course owns its lines before its parent family.
const families = [
  ['stafford', /: Stafford Gambit/],
  ['albin', /^Queen's Gambit Declined: Albin Countergambit/],
  ['fegatello', /: Two Knights Defense, Fried Liver/],
  ['traxler', /^Italian Game: Two Knights Defense, Traxler/],
  ['vienna-gambit', /^Vienna (Gambit|Game: Vienna Gambit)/],
  ['vienna', /^Vienna Game/],
  ['london', /London System/],
  ['english', /^English Opening/],
  ['french', /^French Defense/],
  ['ruy-lopez', /^Ruy Lopez/],
  ['ponziani', /^Ponziani Opening/],
  ['scandi', /^Scandinavian Defense/],
  ['sicilian', /^Sicilian Defense/],
  ['caro', /^Caro-Kann Defense/],
  ['italian', /^Italian Game/],
  ['qga', /^Queen's Gambit Accepted/],
  ['qgd', /^Queen's Gambit Declined/],
  ['scotch', /^Scotch Game/],
  ['indian', /^King's Indian Defense/],
  ['danish', /^Danish Gambit/],
  ['kings-gambit', /^King's Gambit/],
  ['englund', /^Englund Gambit/],
]

const rows = []
for (const { eco, name, pgn } of Object.values(rawGraph)) {
  const course = families.find(([, match]) => match.test(name))?.[0]
  if (!course) continue
  const board = new Chess()
  board.loadPgn(pgn)
  const moves = board.history()
  // Skip labels for early positions without a continuation to practise.
  if (moves.length < 8) continue
  const title = name.split(': ').at(-1)
  rows.push([course, eco, title, moves.join(' ')])
}
rows.sort((a, b) => a[3].split(' ').length - b[3].split(' ').length || a[3].localeCompare(b[3], 'en'))
await writeFile(new URL('../src/data/book.json', import.meta.url),
  '[\n' + rows.map(row => '  ' + JSON.stringify(row)).join(',\n') + '\n]\n')
console.log('Opening lines:', rows.length)
