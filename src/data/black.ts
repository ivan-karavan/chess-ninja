import type { Course } from './course.ts'
import sicilian from './courses/sicilian.ts'
import caro from './courses/caro.ts'
import french from './courses/french.ts'
import scandi from './courses/scandi.ts'
import indian from './courses/indian.ts'
import stafford from './courses/stafford.ts'
import albin from './courses/albin.ts'
import englund from './courses/englund.ts'
import traxler from './courses/traxler.ts'
import viennaCounter from './courses/vienna-counter.ts'

export const black: Course[] = [
  sicilian, caro, french, scandi, indian, stafford, albin,
  englund, traxler, viennaCounter,
]
