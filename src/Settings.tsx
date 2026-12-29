import { useState } from 'react'
import { Check, CloudOff, Download, FileUp, Smartphone, WifiOff } from 'lucide-react'
import { createProfile, dayKey, getLine, restore, type Palette } from './training.ts'
import { download, useApp } from './store.ts'
import { Sheet } from './UI.tsx'
import { ExportPgn } from './Catalog.tsx'
import type { usePlatform } from './platform.ts'

const tones = { sage: 'Шалфей', wood: 'Орех', slate: 'Сланец' }
const switches = {
  sound: 'Звук ходов', haptics: 'Вибрация при ошибке', coordinates: 'Координаты доски',
  markers: 'Доступные ходы', arrows: 'Стрелки в обучении',
}
const states = {
  ready: 'Доступно без сети', loading: 'Загружаем уроки и Stockfish…', insecure: 'Браузер не может сохранить приложение для игры без сети.',
  error: 'Не удалось сохранить приложение. Проверьте интернет и обновите страницу.', local: 'Без сети работает опубликованная версия.',
}

export function SettingsSheet({ device }: { device: ReturnType<typeof usePlatform> }) {
  const { p, configure, replace } = useApp()
  const [error, fail] = useState('')
  const line = getLine(p)
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  async function load(file?: File) {
    if (!file) return
    try {
      const incoming = restore(await file.text())
      if (confirm('Заменить текущий прогресс, настройки и свои варианты данными из копии?')) replace(incoming)
    } catch { fail('Не удалось прочитать копию Chess Ninja. Данные на устройстве сохранены.') }
  }
  return <Sheet title="Настройки">
    <section className="pref-section install">
      <h3><Smartphone size={20}/>{device.installed ? 'Приложение установлено' : 'Установка на телефон'}</h3>
      <p className="status">{device.offline === 'ready' ? <Check/> : <WifiOff/>}{states[device.offline]}</p>
      {device.offline === 'ready' && <p className="note">Уроки, разбор и игра со Stockfish работают без интернета.</p>}
      {!device.installed && (device.canInstall
        ? <button className="primary" onClick={device.install}>Установить Chess Ninja</button>
        : <p className="note">{ios
          ? 'В Safari нажмите «Поделиться» → «На экран Домой». Если появится переключатель «Открывать как веб-приложение», включите его.'
          : 'В Chrome откройте меню ⋮ и нажмите «Установить приложение» или «Добавить на главный экран». На iPhone используйте «Поделиться» → «На экран Домой» в Safari.'}</p>)}
      {device.update && <button className="text-button" onClick={device.apply}>Применить обновление</button>}
    </section>
    <section className="pref-section">
      <h3>Доска</h3>
      <div className="palette">
        {(Object.keys(tones) as Palette[]).map(t =>
          <button key={t} className={t} aria-pressed={p.settings.palette === t} onClick={() => configure({ palette: t })}>
            <span/>{tones[t]}
          </button>)}
      </div>
      {(Object.keys(switches) as (keyof typeof switches)[]).map(k =>
        <button key={k} className="switch" role="switch" aria-checked={p.settings[k]}
          onClick={() => configure({ [k]: !p.settings[k] })}>{switches[k]}<i/></button>)}
      <label className="delay">Ответ соперника
        <select value={p.settings.delay} onChange={e => configure({ delay: Number(e.target.value) })}>
          <option value="200">Быстро</option><option value="500">Обычно</option><option value="900">Медленно</option>
        </select>
      </label>
    </section>
    <section className="pref-section backup">
      <h3><CloudOff size={20}/>Данные на устройстве</h3>
      <p className="note">Прогресс хранится только здесь. Скачайте резервную копию перед очисткой браузера или сменой устройства.</p>
      <button className="text-button" onClick={() => download('chess-ninja-' + dayKey(Date.now()) + '.json', 'application/json', JSON.stringify(p))}>
        <Download size={18}/>Скачать копию
      </button>
      <label className="file"><FileUp size={18}/>Восстановить из копии
        <input type="file" accept=".json,application/json" onChange={e => { void load(e.target.files?.[0]); e.target.value = '' }}/>
      </label>
      {error && <p className="warning" role="alert">{error}</p>}
      <div className="download-row">Ходы текущего варианта <ExportPgn name={line.name} moves={line.moves}/></div>
      <button className="danger-link" onClick={() => {
        if (confirm('Сбросить весь прогресс и текущую партию? Избранное, свои варианты и настройки останутся.')) {
          replace({ ...createProfile(), stars: p.stars, settings: p.settings, custom: p.custom })
        }
      }}>Сбросить прогресс</button>
    </section>
    <p className="note">База дебютов Lichess · Stockfish 19 Lite · <a href="./credits.txt" target="_blank" rel="noreferrer">Лицензии</a></p>
  </Sheet>
}
