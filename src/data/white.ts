import type { Course } from './course.ts'
import italian from './courses/italian.ts'
import ruyLopez from './courses/ruy-lopez.ts'
import london from './courses/london.ts'
import scotch from './courses/scotch.ts'
import viennaGambit from './courses/vienna-gambit.ts'
import fegatello from './courses/fegatello.ts'
import english from './courses/english.ts'
import qga from './courses/qga.ts'
import qgd from './courses/qgd.ts'
import ponziani from './courses/ponziani.ts'
import vienna from './courses/vienna.ts'
import danish from './courses/danish.ts'
import kingsGambit from './courses/kings-gambit.ts'

export const white: Course[] = [
  italian, ruyLopez, london, scotch, viennaGambit, fegatello, english,
  qga, qgd, ponziani, vienna, danish, kingsGambit,
]
