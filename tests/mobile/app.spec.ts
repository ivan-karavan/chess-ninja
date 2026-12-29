import { expect, test, type Page } from '@playwright/test'

const square = (page: Page, name: string) => page.locator('[data-square="' + name + '"]')
const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function move(page: Page, from: string, to: string) {
  await square(page, from).tap()
  await square(page, to).tap()
}
async function hasPiece(page: Page, at: string, piece: string) {
  await expect(square(page, at)).toHaveAttribute('data-piece', piece)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Итальянская партия' })).toBeVisible()
})

test('tap, incorrect line, automatic reply, history, reload, flip and reset', async ({ page }) => {
  await move(page, 'd2', 'd4')
  await expect(page.getByText('Другой вариант', { exact: true })).toBeVisible()
  await hasPiece(page, 'd2', 'wp')
  await move(page, 'e2', 'e4')
  await hasPiece(page, 'e4', 'wp')
  await hasPiece(page, 'e5', 'bp')
  await btn(page, 'Предыдущий ход').tap()
  await hasPiece(page, 'e7', 'bp')
  await btn(page, 'Следующий ход').tap()
  await hasPiece(page, 'e5', 'bp')
  await page.reload()
  await hasPiece(page, 'e4', 'wp')
  await btn(page, 'Перевернуть доску').tap()
  await expect(page.locator('[data-square]').first()).toHaveAttribute('data-square', 'h1')
  await btn(page, 'Начать заново').tap()
  await hasPiece(page, 'e2', 'wp')
})

test('the first guided course can be completed without leaving the board', async ({ page }) => {
  for (const [from, to, target, piece] of [
    ['e2', 'e4', 'e5', 'bp'], ['g1', 'f3', 'c6', 'bn'], ['f1', 'c4', 'c5', 'bb'],
    ['c2', 'c3', 'f6', 'bn'], ['d2', 'd3', 'd6', 'bp'], ['e1', 'g1', 'g8', 'bk'],
    ['f1', 'e1', 'a6', 'bp'], ['c4', 'b3', 'b3', 'wb'],
  ]) {
    await move(page, from, to)
    await hasPiece(page, target, piece)
  }
  await expect(page.getByText('Вариант пройден', { exact: true })).toBeVisible()
  await expect(page.getByText('8 из 8', { exact: false }).first()).toBeVisible()
  await btn(page, 'Прогресс').tap()
  await expect(page.getByText('100%', { exact: true }).first()).toBeVisible()
  await page.reload()
  await expect(page.getByText('100%', { exact: true }).first()).toBeVisible()
})

test('the catalogue finds black openings, sets orientation, and separates practice from exam', async ({ page }) => {
  await btn(page, 'Дебюты').tap()
  await page.getByRole('searchbox').fill('Сицилианская')
  await page.getByRole('button', { name: /Сицилианская защита/ }).first().tap()
  await page.getByRole('button', { name: /Вариант Найдорфа/ }).first().tap()
  await expect(page.locator('[data-square]').first()).toHaveAttribute('data-square', 'h1')
  await hasPiece(page, 'e4', 'wp')
  await btn(page, 'Практика').tap()
  await hasPiece(page, 'e4', 'wp')
  await btn(page, 'Подсказка').tap()
  await expect(page.locator('.move-arrow')).toBeVisible()
  await move(page, 'c7', 'c5')
  await hasPiece(page, 'f3', 'wn')
  await btn(page, 'Экзамен').tap()
  await expect(btn(page, 'Подсказка')).toBeDisabled()
})

test('a puzzle begins at the critical position and ends with checkmate', async ({ page }) => {
  await btn(page, 'Ловушки').tap()
  await page.getByRole('button', { name: /Спёртый мат/ }).tap()
  await hasPiece(page, 'e4', 'wn')
  await move(page, 'e4', 'd6')
  await expect(page.getByText('Ловушка решена', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Ловушка решена', { exact: true })).toBeVisible()
})

test('documents fit narrow touch screens and the chessboard is square', async ({ page }) => {
  for (const [width, height] of [[320, 568], [360, 740], [390, 844], [430, 932], [844, 390], [1280, 800]]) {
    await page.setViewportSize({ width, height })
    const board = await page.locator('.chessboard').boundingBox()
    expect(board).toBeTruthy()
    expect(Math.abs(board!.width - board!.height)).toBeLessThan(1.5)
    expect(board!.width).toBeGreaterThanOrEqual(Math.min(width, height) * 0.66)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  }
})

test('phone can cold-start offline with cached pieces, fonts, lessons and engine', async ({ page, context }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await move(page, 'e2', 'e4')
  await hasPiece(page, 'e5', 'bp')
  await context.setOffline(true)
  await page.reload()
  await hasPiece(page, 'e4', 'wp')
  await btn(page, 'Дебюты').tap()
  await page.getByRole('searchbox').fill('Каро')
  await expect(page.getByRole('button', { name: /Защита Каро/ }).first()).toBeVisible()
  await btn(page, 'Игра').tap()
  await btn(page, 'Начать партию').tap()
  await move(page, 'e2', 'e4')
  await expect(page.locator('.chessboard')).toHaveAttribute('data-ply', '2', { timeout: 15000 })
})
