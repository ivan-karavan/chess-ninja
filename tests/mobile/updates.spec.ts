import { expect, test } from '@playwright/test'
import { createServer } from 'node:http'
import { extname, relative } from 'node:path'
import { readFile, readdir } from 'node:fs/promises'
import { once } from 'node:events'

const mime: Record<string, string> = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain',
}

test('a scoped upgrade preserves progress and replaces only this app cache', async ({ context, page }) => {
  // Serve two immutable revisions of the built app, without modifying dist on disk.
  const assets = new Map<string, Buffer>()
  for (const file of await readdir('dist', { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue
    const path = file.parentPath + '/' + file.name
    assets.set('/chess/' + relative('dist', path).replaceAll('\\', '/'), await readFile(path))
  }
  const server = createServer((req, res) => {
    const path = req.url === '/chess/' ? '/chess/index.html' : req.url ?? ''
    const content = assets.get(path)
    if (!content) return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Type': mime[extname(path)], 'Cache-Control': 'no-cache' })
    res.end(content)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('No test port')
    const url = 'http://127.0.0.1:' + address.port + '/chess/'
    await page.goto(url)
    await page.evaluate(async () => { await navigator.serviceWorker.ready })
    await page.getByRole('button', { name: 'Сыграть e4', exact: true }).tap()
    await expect(page.locator('.chessboard')).toHaveAttribute('data-ply', '2')
    const scoped = await page.evaluate(async () => {
      await caches.open('chess-ninja:elsewhere:keep')
      return (await navigator.serviceWorker.getRegistration())?.scope
    })
    expect(scoped).toBe(url)
    assets.set('/chess/sw.js', Buffer.from(assets.get('/chess/sw.js')!.toString()
      .replace(/const REVISION = "[a-f0-9]+"/, 'const REVISION = "second"')))
    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update() })
    await page.getByRole('button', { name: 'Меню тренировки' }).tap()
    await page.getByRole('button', { name: 'Настройки' }).tap()
    const apply = page.getByRole('button', { name: 'Применить обновление' })
    await expect(apply).toBeVisible({ timeout: 9000 })
    await Promise.all([page.waitForEvent('load'), apply.tap()])
    await expect(page.locator('.chessboard')).toHaveAttribute('data-ply', '2')
    expect((await page.evaluate(() => caches.keys())).sort()).toEqual(['chess-ninja:elsewhere:keep', 'chess-ninja:' + url + ':second'].sort())
    await context.setOffline(true)
    await page.reload()
    await expect(page.locator('.chessboard')).toHaveAttribute('data-ply', '2')
    await page.getByRole('button', { name: 'Разбор', exact: true }).tap()
    await expect(page.getByText(/Глубина/)).toBeVisible({ timeout: 15000 })
  } finally {
    server.close()
    server.closeAllConnections()
  }
})
