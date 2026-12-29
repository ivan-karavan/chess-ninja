import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope/wght.css'
import { Store, useController } from './store.ts'
import { PieceSymbols } from './Pieces.tsx'
import { Header, ModeChoices, Sheet } from './UI.tsx'
import { Trainer } from './Trainer.tsx'
import { AnalysisSheet } from './AnalysisSheet.tsx'
import { Catalog, CourseSheet, PgnSheet, Traps } from './Catalog.tsx'
import { Progress } from './Progress.tsx'
import { Game } from './Game.tsx'
import { SettingsSheet } from './Settings.tsx'
import { usePlatform } from './platform.ts'
import { getLine } from './training.ts'
import './styles.css'
import './board.css'
import './pages.css'
import './mobile.css'

function App() {
  const app = useController()
  const device = usePlatform()
  const { page, p, sheet, run } = app
  return <Store value={app}>
    <PieceSymbols/>
    <Header/>
    {app.problem && <button className="storage-warning" onClick={() => app.show('settings')}>
      {app.problem === 'read'
        ? 'Сохранение не прочитано. Восстановите копию или сбросьте прогресс в настройках.'
        : 'Не удалось сохранить прогресс. Скачайте копию в настройках.'}
    </button>}
    {page === 'train' && <Trainer key={run}/>}
    {page === 'openings' && <Catalog/>}
    {page === 'traps' && <Traps/>}
    {page === 'game' && <Game/>}
    {page === 'progress' && <Progress/>}
    {sheet === 'settings' && <SettingsSheet device={device}/>}
    {sheet === 'modes' && <Sheet title="Режим тренировки">
      <ModeChoices/>
      <p className="note">При смене режима позиция и счёт сохранятся.</p>
    </Sheet>}
    {sheet === 'import' && <PgnSheet/>}
    {sheet === 'lines' && <CourseSheet id={getLine(p).course} compact/>}
    {sheet && typeof sheet === 'object' && ('course' in sheet
      ? <CourseSheet id={sheet.course}/> : <AnalysisSheet initial={sheet.analysis} side={sheet.side} from={sheet.from}/>)}
  </Store>
}

createRoot(document.getElementById('root')!).render(<App/>)
