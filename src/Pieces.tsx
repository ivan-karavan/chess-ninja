import type { Color, Piece, PieceSymbol } from 'chess.js'

export const names: Record<PieceSymbol, string> = {
  p: 'пешка', n: 'конь', b: 'слон', r: 'ладья', q: 'ферзь', k: 'король',
}

function shapes(color: Color) {
  const dark = color === 'b'
  const detail = dark ? '#ede9d9' : '#141616'
  const sheen = dark ? '#606565' : '#ffffff'
  const base = <>
    <path d="M17 44 Q15.5 46 16 48 L11.2 53.5 Q9.5 56 12.5 56.5 H51.5 Q54.5 56 52.8 53.5 L48 48 Q48.5 46 47 44Z" />
    <path stroke={detail} strokeWidth="1.85" d="M16.5 48.5H47.5" />
  </>
  return <g>
    <linearGradient id={'body-' + color} x1="0.2" y1="0" x2="0.65" y2="1">
      <stop stopColor={dark ? '#36393a' : '#fffefa'}/>
      <stop offset="0.75" stopColor={dark ? '#232525' : '#fffdf5'}/>
      <stop offset="1" stopColor={dark ? '#1c1e1f' : '#e5e2d9'}/>
    </linearGradient>
    <g id={color + 'p'}>
      <path d="M26.6 27.1a9.5 9.5 0 1 1 10.8 0c5.4 3.2 6.6 7.3 6.1 11.6h-23c-.5-4.3.7-8.4 6.1-11.6Z"/>
      <path d="M23 37.6C23.8 44 14.5 44.5 14 54c0 .9.8 1.5 1.7 1.5h32.6c.9 0 1.7-.6 1.7-1.5C49.5 44.5 40.2 44 41 37.6Z"/>
      <path d="M21.5 37.8h21" stroke={detail} strokeWidth="2"/>
      <path d="M25.8 17.7q.5-4.1 5.2-5.3" fill="none" stroke={sheen} strokeWidth="1.8"/>
    </g>
    <g id={color + 'r'}>
      <path d="M12.5 9.5h8.7v7h6.6v-7h8.4v7h6.6v-7h8.7v13L45 28v13l3 4H16l3-4V28l-6.5-5.5Z"/>
      <path d="M14 22.8h36M19.5 28h25M19.4 41h25.2" stroke={detail} strokeWidth="1.9" fill="none"/>
      {base}
    </g>
    <g id={color + 'b'}>
      <path d="M31.8 10C25 16 17.2 21.3 17.2 29.5c0 6 4.2 8.4 7.4 10.2V43L19 47.8h26L39.4 43v-3.3c3.2-1.8 7.4-4.2 7.4-10.2C46.8 21.3 39 16 31.8 10Z"/>
      <circle cx="32" cy="8.7" r="4.3"/>
      <path d="m39.8 17.6-8.4 10.5" stroke={detail} strokeWidth="3.1"/>
      <path d="M20.5 35c4.5-3 18.5-3 23 0M24.3 40h15.4" fill="none" stroke={detail} strokeWidth="1.95"/>
      <path d="M32 46c-7.5 1-12 4.3-21.8 1.4l-3.4 6.7c10 3.6 19.7 2.5 25.2-.8 5.5 3.3 15.2 4.4 25.2.8l-3.4-6.7C44 50.3 39.5 47 32 46Z"/>
    </g>
    <g id={color + 'n'}>
      <path d="M24 13Q47.8 4 52.4 34c.7 5.2.3 11-1 16.8H17.2c.2-6 2.7-10.2 7-14.4 5.7-5.6 6.5-8.5 5.2-12.5Z"/>
      <path d="M32 11Q46 17.5 46 47" fill="none" stroke={detail} strokeWidth="1.95"/>
      <path d="M19.7 16Q17.4 11 19 5.8l7 6.3L31.2 6l1.5 9.1C39 23.3 33.2 35.6 22 36L15.3 42c-3.8 1.5-7.9-2.2-7.4-6.3l7.8-11.6Q15.5 19.8 19.7 16Z"/>
      <path d="M19.5 37.5c5.3-4.7 11.7-5.2 12.9-13" fill="none" stroke={detail} strokeWidth="2.05"/>
      <path d="m19.8 22.2 5-2.7q-.5 5.7-5 2.7Z" stroke={detail} strokeWidth="1.5" fill={detail}/>
      <path d="m12.2 36 1.5-2.1" stroke={detail} strokeWidth="2.4"/>
      <path d="M17.5 47.8h33.4l2.4 7.9H11.4Z"/>
      <path d="M19 48H49" stroke={detail} strokeWidth="1.7"/>
    </g>
    <g id={color + 'q'}>
      <path d="M10 19.8 21.7 31l-2-16.5 8 15 4.3-18 4.3 18 8-15-2 16.5L54 19.8l-6.7 20-1 6.2H17.7l-1-6.2Z"/>
      {[[9,18],[19.1,12],[32,8.7],[44.9,12],[55,18]].map(([x,y]) =>
        <circle key={x} cx={x} cy={y} r="3.4" strokeWidth="2.25"/>)}
      <path d="M16.5 38c7-4.4 24-4.4 31 0M17.6 42c7.1-3.7 21.7-3.7 28.8 0" fill="none" stroke={detail} strokeWidth="1.9"/>
      {base}
    </g>
    <g id={color + 'k'}>
      <path d="M32 5v13m-6-8h12" fill="none" strokeWidth="3.6"/>
      <path d="M26 35C25 29 21 24 24 19Q32 10 40 19c3 5-1 10-2 16Z"/>
      <path d="M17.5 43c0-6-9.1-6.5-9.1-15.5C8.4 17 23 15 32 31c9-16 23.6-14 23.6-3.5 0 9-9.1 9.5-9.1 15.5v3h-29Z"/>
      <path d="M32 30v7M16.5 39.5c6-4.4 25-4.4 31 0M18 44c6.3-4.1 21.7-4.1 28 0" fill="none" stroke={detail} strokeWidth="2"/>
      {base}
    </g>
  </g>
}

// One shared set of symbols keeps the catalogue's miniature diagrams light.
export function PieceSymbols() {
  return <svg aria-hidden="true" focusable="false" width="0" height="0" style={{ position: 'absolute' }}>
    <defs>{shapes('w')}{shapes('b')}</defs>
  </svg>
}

export function PieceArt({ piece }: { piece: Piece }) {
  return <svg className="piece" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <use href={'#' + piece.color + piece.type} stroke="#141616" strokeWidth="2.45"
      strokeLinecap="round" strokeLinejoin="round" fill={'url(#body-' + piece.color + ')'} />
  </svg>
}
