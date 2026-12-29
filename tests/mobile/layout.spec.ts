import { test, expect } from '@playwright/test'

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
        actionsEnd: area('.actions').bottom, nav: nav.top,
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
