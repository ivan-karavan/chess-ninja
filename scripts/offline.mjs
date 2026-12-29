import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const files = await readdir('dist', { recursive: true, withFileTypes: true })
const assets = files.filter(f => f.isFile() && f.name !== 'sw.js')
  .map(f => (f.parentPath + '/' + f.name).replaceAll('\\', '/').replace(/^dist\//, './')).sort()
const worker = await readFile('src/service-worker.js', 'utf8')
const version = createHash('sha256').update(worker)
for (const file of assets) version.update(file).update(await readFile('dist/' + file))
const config = 'const ASSETS = ' + JSON.stringify(assets) + '\nconst REVISION = "' + version.digest('hex').slice(0, 16) + '"\n'
await writeFile('dist/sw.js', config + worker)
console.log('Offline cache:', assets.length, 'files')
