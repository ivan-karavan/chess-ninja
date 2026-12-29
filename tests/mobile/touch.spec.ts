import { expect, test } from '@playwright/test'

test('finger drag with pointer capture, interruption and release', async ({ page, context }) => {
  await page.goto('/')
  const cdp = await context.newCDPSession(page)
  const board = page.locator('.chessboard')
  const square = async (s: string) => {
    const r = (await page.locator('[data-square="' + s + '"]').boundingBox())!
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }
  const start = await square('e2')
  const middle = await square('e3')
  const end = await square('e4')
  for (const cancel of [true, false]) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [middle] })
    await expect(board.locator('.dragging')).toBeVisible()
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] })
    await cdp.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] })
    await expect(board.locator('.dragging')).toHaveCount(0)
    await expect(board).toHaveAttribute('data-ply', cancel ? '0' : '2')
    if (cancel) await expect(board.locator('[aria-pressed=true]')).toHaveCount(0)
  }
})
