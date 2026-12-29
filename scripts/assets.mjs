import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const mark = await readFile('public/ninja.svg')
for (const [file, size, inset] of [
  ['apple-touch-icon', 180, 0.82], ['icon-192', 192, 0.88], ['icon-512', 512, 0.88], ['maskable-512', 512, 0.7],
]) {
  const logo = await sharp(mark, { density: 720 }).resize(Math.round(size * inset)).png().toBuffer()
  await sharp({ create: { width: size, height: size, channels: 3, background: '#191c1b' } })
    .composite([{ input: logo, gravity: 'center' }]).png().toFile('public/' + file + '.png')
}

// Ship only the small, unmodified single-threaded engine. It locates its own WASM next to the worker.
await mkdir('public/engine', { recursive: true })
for (const ext of ['js', 'wasm']) {
  const file = 'stockfish-19-lite-single.' + ext
  await copyFile('node_modules/stockfish/bin/' + file, 'public/engine/' + file)
}
const notices = [
  'Opening data: Lichess (CC0), https://github.com/lichess-org/chess-openings',
  'Position statistics: selected and reformatted records from SpeakChess, https://speakchess.app/stats/openings/ (Lichess), CC BY 4.0, https://creativecommons.org/licenses/by/4.0/',
  'Stockfish.js 19.0.2 (GPLv3), unmodified Web Worker. Source and build instructions: https://github.com/nmrugg/stockfish.js',
]
for (const name of ['chess.js', 'chess-openings-graph', 'react', 'react-dom', 'scheduler', 'lucide-react', '@fontsource-variable/manrope', 'stockfish']) {
  const file = name === 'stockfish' ? 'Copying.txt' : 'LICENSE'
  notices.push(name + '\n' + await readFile('node_modules/' + name + '/' + file, 'utf8'))
}
await writeFile('public/credits.txt', notices.join('\n\n'))
