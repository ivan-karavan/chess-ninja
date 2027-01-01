import { test, expect, type Page } from '@playwright/test'

const tap = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).tap()
async function openModes(page: Page) {
  await tap(page, 'Меню тренировки')
  await page.getByRole('button', { name: /^Режим тренировки/ }).tap()
}

async function layout(page: Page, selectors: string[]) {
  return page.evaluate(async selectors => {
    await document.fonts.ready
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return Object.fromEntries(selectors.map(selector => {
      const { x, y, width, height } = document.querySelector(selector)!.getBoundingClientRect()
      return [selector, { x, y, width, height }]
    }))
  }, selectors)
}

const trainingSizes = [[320,568],[360,640],[390,844],[480,320],[844,390],[600,740],[768,768],[768,1024],[1024,768],[1280,720]]
for (const [width, height] of trainingSizes) {
  test(`hints and feedback keep the board and controls in place at ${width}×${height}`, async ({ page }) => {
    await page.goto('/')
    await openModes(page)
    await tap(page, 'Практика')
    await page.setViewportSize({ width, height })
    const selectors = ['.cover', '.chessboard', '.board-tools', '.training-panel', '.step-header',
      '.progress-track', '.restart', '.coach', '.actions .inspect', '.actions .primary', '.lesson-more', '.nav']
    const initial = await layout(page, selectors)
    async function check(state: string) {
      // Let the pressed button return to its unscaled size.
      await expect(page.locator('button:active')).toHaveCount(0)
      expect(await layout(page, selectors), state).toEqual(initial)
    }

    await tap(page, 'Подсказка')
    await expect(page.locator('.move-arrow')).toBeVisible()
    await check('hint')
    for (const square of ['d2','d4']) await page.locator('[data-square="' + square + '"]').tap()
    await expect(page.locator('.coach.mistake')).toBeVisible()
    await check('correction')
    await tap(page, 'Сыграть e4')
    await expect(page.locator('.coach .opponent')).toContainText('e5')
    await check('reply')
    await tap(page, 'Подсказка')
    await expect(page.getByRole('button', { name: 'Сыграть Nf3' })).toBeVisible()
    await check('hint after reply')
    await tap(page, 'Предыдущий ход')
    await expect(page.locator('.coach.review')).toBeVisible()
    await check('review')
  })
}

async function fitsScreen(page: Page) {
  const sizes = [[320,568],[390,664],[390,844],[480,320],[520,320],[568,320],[667,375],[600,740],[768,1024],[1024,768],[1280,720]]
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    const problems = await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const dialog = document.querySelector('dialog[open]')
      const root = dialog ?? document.documentElement
      const issues: string[] = []
      if (root.scrollHeight > root.clientHeight + 1) issues.push('vertical scroll')
      if (root.scrollWidth > root.clientWidth + 1) issues.push('horizontal scroll')
      const nav = document.querySelector('nav')!.getBoundingClientRect()
      const bottom = !dialog && nav.top > innerHeight / 2 ? nav.top : innerHeight
      const board = root.querySelector('.chessboard')?.getBoundingClientRect()
      if (board && board.width < Math.min(innerWidth, innerHeight) * .55) issues.push('board too small')
      const notes = root.querySelector('.lesson .coach > div')
      if (notes && board && innerWidth <= 540 && innerWidth < innerHeight) {
        if (notes.scrollHeight > notes.clientHeight + 1) issues.push('scrolling explanation')
        if (notes.getBoundingClientRect().bottom > board.top) issues.push('explanation overlaps board')
      }
      for (const element of root.querySelectorAll('.chessboard,.training-panel,.coach,.evaluation,.actions,.game-actions,.finish-links')) {
        const rect = element.getBoundingClientRect()
        if (rect.bottom > bottom + 1 || rect.top < -1) issues.push(element.className + ' outside viewport')
        if (element.scrollWidth > element.clientWidth + 1) issues.push(element.className + ' horizontal overflow')
        if (element.matches('.evaluation') && element.scrollHeight > element.clientHeight + 1) issues.push('evaluation overflow')
      }
      const rail = root.querySelector('.notation')?.getBoundingClientRect()
      const move = root.querySelector('.notation .active')?.getBoundingClientRect()
      if (move && rail && (move.left < rail.left - 1 || move.top < rail.top - 1 ||
          move.right > rail.right + 1 || move.bottom > rail.bottom + 1)) issues.push('current move clipped')
      return issues
    })
    expect.soft(problems, width + '×' + height).toEqual([])
  }
}

test('a correction and the last successful move stay readable above the phone controls', async ({ page }, info) => {
  await page.goto('/')
  await openModes(page)
  await page.getByRole('button', { name: 'Практика', exact: true }).tap()
  await page.evaluate(() => document.fonts.ready)
  const square = (name: string) => page.locator('[data-square="' + name + '"]')
  const sizes = [[320,568],[360,740],[390,664],[390,844],[430,932]]
  for (const [from, to, next] of [['d2','d4','0'],['e2','e4','2']]) {
    await square(from).tap()
    await square(to).tap()
    await expect(page.locator('.chessboard')).toHaveAttribute('data-ply', next)
    await expect(page.getByRole('status')).toContainText('e4')
    await fitsScreen(page)
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      const bounds = await page.evaluate(() => ({
        actionsEnd: document.querySelector('.actions')!.getBoundingClientRect().bottom + scrollY,
        nav: document.querySelector('nav')!.getBoundingClientRect().top || innerHeight,
        overflow: document.documentElement.scrollWidth - innerWidth,
      }))
      expect.soft(bounds.overflow).toBeLessThanOrEqual(0)
      expect.soft(bounds.actionsEnd, from + ' ' + width + '×' + height).toBeLessThanOrEqual(bounds.nav - 3)
      await page.screenshot({ path: info.outputPath('feedback-' + from + '-' + width + 'x' + height + '.png'), scale: 'css' })
    }
  }
})

test('a long pair of move explanations leaves room for the board and controls', async ({ page }, info) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Итальянская партия' })).toBeVisible()
  await page.addInitScript(() => {
    const profile = JSON.parse(localStorage.getItem('chess-ninja-v1')!)
    Object.assign(profile.session, { id: 'ponziani/advance', ply: 10, answers: 5, correct: 5 })
    localStorage.setItem('chess-ninja-v1', JSON.stringify(profile))
  })
  await page.reload()
  const coach = page.getByRole('status')
  await expect(coach).toContainText('Верно · d5')
  await expect(coach).toContainText('Чёрные · Ne7')
  await fitsScreen(page)
  for (const [width, height] of [[320,568],[360,640],[375,667],[390,664],[390,844],[480,320]]) {
    await page.setViewportSize({ width, height })
    if (width < height) {
      const bounds = await layout(page, ['.coach', '.coach .opponent', '.chessboard', '.actions', '.board-tools', '.nav'])
      const notes = bounds['.coach']
      const reply = bounds['.coach .opponent']
      const board = bounds['.chessboard']
      expect(reply.y + reply.height).toBeLessThanOrEqual(notes.y + notes.height + 1)
      expect(notes.y + notes.height).toBeLessThanOrEqual(board.y)
      expect(board.y + board.height).toBeLessThanOrEqual(bounds['.actions'].y)
      expect(bounds['.actions'].y).toBe(bounds['.board-tools'].y)
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height + 1)
      expect(bounds['.actions'].y + bounds['.actions'].height).toBeLessThanOrEqual(bounds['.nav'].y - 3)
      expect(bounds['.nav'].y + bounds['.nav'].height).toBe(height)
      await expect(page.getByRole('navigation')).toBeVisible()
    }
    await page.screenshot({ path: info.outputPath('reply-' + width + 'x' + height + '.png'), scale: 'css' })
  }
  const [width, height, top, bottom] = info.project.name === 'android' ? [360, 780, 28, 24] : [375, 812, 44, 34]
  await page.setViewportSize({ width, height })
  await page.evaluate(({ top, bottom }) => {
    document.documentElement.style.setProperty('--safe-top', top + 'px')
    document.documentElement.style.setProperty('--safe-bottom', bottom + 'px')
  }, { top, bottom })
  const safe = await layout(page, ['.cover', '.actions', '.nav', '.nav button'])
  expect(safe['.cover'].y).toBeGreaterThanOrEqual(top)
  expect(safe['.actions'].y + safe['.actions'].height).toBeLessThanOrEqual(safe['.nav'].y - 3)
  expect(safe['.nav button'].y + safe['.nav button'].height).toBe(height - bottom)
  expect(await coach.locator('div').evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
  await page.evaluate(() => {
    document.documentElement.style.removeProperty('--safe-top')
    document.documentElement.style.removeProperty('--safe-bottom')
  })
  await page.setViewportSize({ width: 320, height: 568 })
  const controls = ['.chessboard', '.board-tools', '.step-header', '.actions']
  const before = await layout(page, controls)
  const notes = coach.locator('div')
  expect(await notes.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
  await tap(page, 'Предыдущий ход')
  await expect(coach).toContainText('Просмотр')
  expect(await notes.evaluate(el => el.scrollTop)).toBe(0)
  expect(await layout(page, controls)).toEqual(before)
})

test('a trap ending in the opponent’s reply keeps the result, explanation and actions visible', async ({ page }) => {
  await page.goto('/#traps')
  await page.getByRole('button', { name: /Размен ферзей с шахом/ }).tap()
  for (const [from, to, reply] of [['e8', 'f7', 'Qxd8'], ['f8', 'b4', 'Qd2'], ['b4', 'd2', 'Nxd2']]) {
    for (const square of [from, to]) await page.locator('[data-square="' + square + '"]').tap()
    await expect(page.locator('.notation .active')).toHaveText(reply)
  }
  await expect(page.getByRole('heading', { name: 'Ловушка решена' })).toBeVisible()
  await expect(page.getByRole('status')).toContainText('Верно · Bxd2+')
  await expect(page.getByRole('status')).toContainText('Белые · Nxd2')
  await expect(page.getByRole('button', { name: 'Итоги тренировки' })).toContainText('3 из 3')
  await fitsScreen(page)
})

test('a named alternative and both move explanations fit on a short landscape screen', async ({ page }) => {
  await page.goto('/#openings')
  await page.locator('.card-load').filter({ hasText: 'Защита Каро' }).tap()
  await page.getByRole('button', { name: /Белые закрывают центр/ }).tap()
  await openModes(page)
  await page.getByRole('button', { name: 'Практика', exact: true }).tap()
  await expect(page.locator('.chessboard')).toHaveAttribute('data-ply', '1')
  await page.setViewportSize({ width: 568, height: 320 })
  for (const square of ['e7','e6']) await page.locator('[data-square="' + square + '"]').tap()
  const coach = page.getByRole('status')
  await expect(coach).toContainText('Французская защита')
  await expect(coach).toContainText('Сыграйте c6')
  await fitsScreen(page)
})

test('a capture at move ten stays visible after rotating a small phone', async ({ page }) => {
  await page.goto('/#traps')
  await page.getByRole('button', { name: /Сибирская ловушка/ }).tap()
  for (const square of ['c6','d4']) await page.locator('[data-square="' + square + '"]').tap()
  await expect(page.locator('.notation .active')).toHaveText('Nxd4')
  await fitsScreen(page)
})

test('a completed black lesson leaves room for the board and links to the right continuation', async ({ page }, info) => {
  await page.goto('/#openings')
  await page.locator('.card-load').filter({ hasText: 'Сицилианская защита' }).tap()
  await page.screenshot({ path: info.outputPath('lesson-list.png'), scale: 'css' })
  await page.getByRole('button', { name: /Вариант Найдорфа/ }).tap()
  await expect(page.locator('.chessboard')).toHaveAttribute('data-ply', '1')
  // The first reply can still be saving after it appears on the board.
  // Seed the last turn before the next page reads the profile.
  await page.addInitScript(() => {
    const profile = JSON.parse(localStorage.getItem('chess-ninja-v1')!)
    if (profile.session.id !== 'sicilian/najdorf') return
    Object.assign(profile.session, { ply: 23, answers: 11, correct: 11 })
    localStorage.setItem('chess-ninja-v1', JSON.stringify(profile))
  })
  await page.reload()
  await expect(page.locator('.chessboard')).toHaveAttribute('data-ply', '23')
  await page.evaluate(() => document.fonts.ready)
  for (const square of ['b5','b4']) await page.locator('[data-square="' + square + '"]').tap()
  await expect(page.getByRole('heading', { name: 'Вариант пройден' })).toBeVisible()
  await page.screenshot({ path: info.outputPath('lesson-finish.png'), scale: 'css' })
  await fitsScreen(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await tap(page, 'Как играть дальше')
  await expect(page.getByRole('dialog')).toContainText('13. Ne2 Nh5')
  await page.screenshot({ path: info.outputPath('lesson-plan.png'), scale: 'css' })
  await tap(page, 'Разобрать пример')
  const analysis = page.getByRole('dialog')
  await expect(analysis.locator('.chessboard')).toHaveAttribute('data-ply', '24')
  await analysis.getByRole('button', { name: /Пример продолжения/ }).tap()
  await expect(analysis.locator('.notation .active')).toHaveText('Ne2')
  await analysis.getByRole('button', { name: /Пример продолжения/ }).tap()
  await expect(analysis.locator('.notation .active')).toHaveText('Nh5')
  await expect(analysis.getByRole('button', { name: 'Вперёд' })).toBeDisabled()
  await tap(page, 'Закрыть')
  await expect(page.locator('.chessboard')).toHaveAttribute('data-ply', '24')
})

test('the board stays central on desktop, with modes and coaching at its sides', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  const board = page.locator('.chessboard')
  await page.getByRole('button', { name: 'Сыграть e4' }).tap()
  await expect(board).toHaveAttribute('data-ply', '2')
  const area = (await board.boundingBox())!
  const left = (await page.locator('.mode-panel').boundingBox())!
  const right = (await page.locator('.training-panel').boundingBox())!
  expect(Math.abs(area.x + area.width / 2 - 683)).toBeLessThan(1)
  expect(left.x + left.width).toBeLessThan(area.x)
  expect(right.x).toBeGreaterThan(area.x + area.width)
  await page.getByRole('button', { name: 'Экзамен', exact: true }).tap()
  await expect(board).toHaveAttribute('data-ply', '2')
  await expect(page.getByRole('button', { name: 'Экзамен', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.move-arrow')).toHaveCount(0)
})

test('mode choices and game setup from a lesson fit without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')
  await tap(page, 'Меню тренировки')
  await tap(page, 'В избранное')
  await expect(page.getByRole('button', { name: 'Убрать из избранного' })).toBeVisible()
  await tap(page, 'Закрыть')
  await tap(page, 'Сыграть e4')
  await expect(page.locator('.chessboard')).toHaveAttribute('data-ply', '2')
  await tap(page, 'Меню тренировки')
  await expect(page.getByRole('dialog').locator('.notation .active')).toHaveText('e5')
  await tap(page, 'Закрыть')
  await openModes(page)
  await fitsScreen(page)
  await page.setViewportSize({ width: 320, height: 568 })
  await tap(page, 'Закрыть')
  await tap(page, 'Игра')
  await expect(page.getByRole('button', { name: 'Из позиции тренировки' })).toBeVisible()
  await fitsScreen(page)
  await page.setViewportSize({ width: 360, height: 640 })
  await tap(page, 'Начать партию')
  const selectors = ['.chessboard', '.board-tools', '.game-info', '.game-actions']
  const initial = await layout(page, selectors)
  await tap(page, 'Подсказка')
  await expect(page.locator('.move-arrow')).toBeVisible({ timeout: 15000 })
  expect(await layout(page, selectors)).toEqual(initial)
  await tap(page, 'Скрыть')
  expect(await layout(page, selectors)).toEqual(initial)
})

test('the analysis board, selected move and save dialog fit without scrolling', async ({ page }) => {
  await page.goto('/')
  await tap(page, 'Сыграть e4')
  await expect(page.locator('.chessboard')).toHaveAttribute('data-ply', '2')
  await tap(page, 'Разбор')
  const dialog = page.getByRole('dialog')
  await dialog.locator('[data-square="g1"]').tap()
  await dialog.locator('[data-square="f3"]').tap()
  await expect(dialog.locator('.notation .active')).toHaveText('Nf3')
  await expect(page.getByText(/Глубина/)).toBeVisible({ timeout: 15000 })
  await fitsScreen(page)
  await tap(page, 'Сохранить вариант')
  await fitsScreen(page)
  await tap(page, 'Закрыть')
  await tap(page, 'Закрыть')
  await expect(page.locator('.chessboard')).toHaveAttribute('data-ply', '2')
})

test('analysis keeps the board in place when the engine replies and book moves disappear', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await tap(page, 'Разбор')
  const dialog = page.getByRole('dialog')
  const selectors = ['.analysis-board .chessboard', '.analysis-tools', '.evaluation']
  await expect(dialog.locator('.reply-list')).toBeVisible()
  const initial = await layout(page, selectors)
  await expect(dialog.getByText(/Глубина/)).toBeVisible({ timeout: 15000 })
  expect(await layout(page, selectors)).toEqual(initial)
  for (const square of ['a2','a4','h7','h5','a1','a3']) await dialog.locator('[data-square="' + square + '"]').tap()
  await expect(dialog.locator('.reply-list')).toHaveCount(0)
  expect(await layout(page, selectors)).toEqual(initial)
})

test('the import form and the board with a long game name fit without scrolling', async ({ page }) => {
  await page.goto('/')
  await tap(page, 'Дебюты')
  await tap(page, 'Загрузить партию (PGN)')
  const dialog = page.getByRole('dialog')
  await fitsScreen(page)
  const name = 'Моя партия на городском турнире '.repeat(8).trim()
  await dialog.getByLabel('Название', { exact: true }).fill(name)
  await dialog.getByLabel('Запись партии (PGN)').fill('1. e4 e5 2. Nf3')
  await tap(page, 'Сохранить и начать')
  await expect(page.locator('.cover h1')).toHaveText('Вариант №1')
  await fitsScreen(page)
  await tap(page, 'Мои варианты')
  await expect(page.getByRole('dialog')).toContainText(name)
})

test('all phone views have no horizontal overflow and expose thumb controls', async ({ page }, info) => {
  const issues: string[] = []
  page.on('pageerror', err => issues.push(err.message))
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  const sizes: [number, number][] = info.project.name === 'android'
    ? [[390,844],[360,740],[320,568],[430,932],[844,390],[1280,800],[1440,900],[393,760],[412,820],[360,640]]
    : [[375,812],[390,844],[667,375],[375,667],[414,896]]
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    const bounds = await page.evaluate(() => {
      const area = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
      const nav = area('nav')
      return {
        board: area('.chessboard').width, boardEnd: area('.chessboard').bottom,
        actionsEnd: area('.actions').bottom, nav: nav.top || innerHeight,
        overflow: document.documentElement.scrollWidth - innerWidth,
      }
    })
    console.log(info.project.name, width, height, JSON.stringify(bounds))
    expect.soft(bounds.overflow).toBeLessThanOrEqual(0)
    if (width <= 880) expect.soft(bounds.boardEnd).toBeLessThanOrEqual(bounds.nav + 1)
    if (width <= 440) expect.soft(bounds.actionsEnd, width + '×' + height).toBeLessThanOrEqual(bounds.nav - 3)
    const labels = await page.locator('[data-square] span').evaluateAll(elements => elements
      .filter(el => /^[a-h]$/.test(el.textContent || ''))
      .filter(el => {
        const label = el.getBoundingClientRect()
        const cell = el.parentElement!.getBoundingClientRect()
        return label.height > 0 && label.right > cell.right - cell.width / 4 && label.top > cell.top + cell.height / 2
      }).length)
    expect.soft(labels, 'all file labels are inside the bottom corners').toEqual(8)
    await page.screenshot({ path: info.outputPath('train-' + width + 'x' + height + '.png'), scale: 'css' })
  }
  await page.setViewportSize({ width: 390, height: 844 })
  for (const [i, name] of ['Дебюты','Ловушки','Игра','Прогресс','Настройки'].entries()) {
    await page.getByRole('button', { name, exact: true }).tap()
    await expect(page.getByRole(name === 'Настройки' ? 'dialog' : 'main')).toBeVisible()
    if (i === 0) {
      const ys = await page.locator('.filters button').evaluateAll(els => els.map(el => el.getBoundingClientRect().top))
      expect.soft(new Set(ys).size, 'one filter row').toBe(1)
    }
    await page.screenshot({ path: info.outputPath('tab-' + i + '.png'), scale: 'css' })
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  }
  expect(issues).toEqual([])
})
