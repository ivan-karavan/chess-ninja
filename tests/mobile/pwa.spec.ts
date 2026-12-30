import { expect, test } from '@playwright/test'

test('private app shell is complete and all manifest icons have the declared sizes', async ({ context, page, browserName }) => {
  const unexpected: string[] = []
  page.on('request', req => {
    const url = new URL(req.url())
    if (url.protocol.startsWith('http') && url.hostname !== '127.0.0.1') unexpected.push(url.hostname)
  })
  await page.goto('/')
  const data = await page.evaluate(async () => {
    const sw = await navigator.serviceWorker.ready
    const manifest = await (await fetch(document.querySelector<HTMLLinkElement>('link[rel=manifest]')!.href)).json()
    const files = await (await caches.open((await caches.keys()).find(k => k.startsWith('chess-ninja:'))!)).keys()
    const icons = []
    for (const icon of manifest.icons) {
      const img = new Image()
      img.src = icon.src
      await img.decode()
      icons.push({ declared: icon.sizes, size: img.naturalWidth + 'x' + img.naturalHeight, purpose: icon.purpose })
    }
    return {
      icons, scope: sw.scope, start: new URL(manifest.start_url, location.href).href,
      mode: manifest.display, urls: files.map(f => new URL(f.url).pathname),
    }
  })
  expect(data.icons).toContainEqual({ declared: '192x192', size: '192x192', purpose: 'any' })
  expect(data.icons).toContainEqual({ declared: '512x512', size: '512x512', purpose: 'maskable' })
  expect(data.scope).toBe(data.start)
  expect(data.mode).toBe('standalone')
  expect(data.urls).toEqual(expect.arrayContaining(['/index.html', '/manifest.webmanifest', '/shinobi.webp', '/engine/stockfish-19-lite-single.wasm']))
  expect(unexpected).toEqual([])
  if (browserName === 'chromium') {
    const cdp = await context.newCDPSession(page)
    const result = await cdp.send('Page.getAppManifest')
    expect(result.errors).toEqual([])
    const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
    expect(installabilityErrors).toEqual([])
  }
})

test('offline reopening in a new tab keeps state, fonts, analysis and a direct shortcut', async ({ context, page }) => {
  await page.goto('/')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.getByRole('button', { name: 'Сыграть e4', exact: true }).tap()
  await expect(page.locator('.chessboard')).toHaveAttribute('data-ply', '2')
  await page.close()
  await context.setOffline(true)
  const reopened = await context.newPage()
  await reopened.goto('/#traps')
  await expect(reopened.getByRole('heading', { name: 'Ловушки' })).toBeVisible()
  await reopened.goto('/index.html?from=icon#openings')
  await expect(reopened.getByRole('heading', { name: 'Дебюты' })).toBeVisible()
  await reopened.goto('/?from=icon#game')
  await expect(reopened.getByRole('heading', { name: 'Игра с компьютером' })).toBeVisible()
  await reopened.getByRole('button', { name: 'Тренировка', exact: true }).tap()
  await expect(reopened.locator('.chessboard')).toHaveAttribute('data-ply', '2')
  await expect(reopened.getByRole('status')).toContainText('Чёрные · e5')
  await expect(reopened.getByRole('status')).toContainText('f8')
  expect(await reopened.evaluate(async () => {
    await document.fonts.ready
    return document.fonts.check('16px "Manrope Variable"', 'Обучение')
  })).toBe(true)
  await reopened.getByRole('button', { name: 'Разбор', exact: true }).tap()
  await expect(reopened.getByText(/Глубина/)).toBeVisible({ timeout: 15000 })
})

test('the offline worker does not replace licence links with the app', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  const extra = await context.newPage()
  const response = await extra.goto('/credits.txt')
  expect(response?.headers()['content-type']).toMatch(/^text\/plain/)
  expect((await response?.text())?.includes('Stockfish.js')).toBe(true)
})
