import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

function offlineShell() {
  return {
    name: 'kipu-offline-shell',
    apply: 'build',
    generateBundle(_, bundle) {
      const assets = Object.keys(bundle).filter(name => !name.endsWith('.map'))
      const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)])
      const publicFiles = walk('public')
      const version = createHash('sha256')
      for (const name of assets.sort()) {
        const item = bundle[name]
        version.update(name).update(item.type === 'chunk' ? item.code : item.source)
      }
      for (const file of publicFiles.sort()) version.update(file).update(readFileSync(file))
      const worker = readFileSync('src/services/sw-template.js', 'utf8')
      version.update(worker)
      const source = worker
        .replace('__CACHE_VERSION__', version.digest('hex').slice(0, 16))
        .replace('__PRECACHE_LIST__', JSON.stringify([...new Set(['/', '/index.html', ...assets.map(a => '/' + a), ...publicFiles.map(a => '/' + a.replace(/\\/g, '/').replace(/^public\//, ''))])]))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    }
  }
}
export default defineConfig({ plugins: [react(), offlineShell()] })
