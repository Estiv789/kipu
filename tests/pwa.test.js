import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import vm from 'node:vm'
const read = path => readFileSync(new URL(`../${path}`, import.meta.url))
test('PWA: manifest e iconos PNG con dimensiones correctas', () => {
  const manifest = JSON.parse(read('public/manifest.json'))
  assert.equal(manifest.display, 'standalone')
  assert.equal(manifest.start_url, '/')
  for (const icon of manifest.icons) {
    const bytes = read('public' + icon.src)
    const [width, height] = icon.sizes.split('x').map(Number)
    assert.equal(bytes.readUInt32BE(16), width)
    assert.equal(bytes.readUInt32BE(20), height)
  }
  assert.ok(existsSync(new URL('../vercel.json', import.meta.url)))
})
test('PWA: precache, activación y respuesta offline simulada', async () => {
  const handlers = {}, removed = [], precached = []
  const shell = { addAll: async files => precached.push(...files), match: async request => (typeof request === 'string' ? request : request.url) }
  let claimed = false
  const context = {
    self: { location: {origin:'https://kipu.example'}, addEventListener:(name,fn)=>handlers[name]=fn, clients:{claim:async()=>{claimed=true}} },
    caches:{open:async()=>shell, keys:async()=>['kipu-shell-old','kipu-shell-test','other'],delete:async key=>removed.push(key)},
    URL, fetch:async()=>{throw new Error('Sin conexión')}
  }
  const assets = ['/','/index.html','/assets/app.js']
  vm.runInNewContext(read('src/services/sw-template.js').toString().replace('__CACHE_VERSION__','test').replace('__PRECACHE_LIST__',JSON.stringify(assets)),context)
  let promise
  handlers.install({waitUntil:p=>promise=p});await promise;assert.deepEqual(precached,assets)
  handlers.activate({waitUntil:p=>promise=p});await promise;assert.deepEqual(removed,['kipu-shell-old']);assert.equal(claimed,true)
  handlers.fetch({request:{url:'https://kipu.example/',method:'GET',mode:'navigate'},respondWith:p=>promise=p});assert.equal(await promise,'/index.html')
  handlers.fetch({request:{url:'https://kipu.example/assets/app.js',method:'GET',mode:'cors'},respondWith:p=>promise=p});assert.equal(await promise,'https://kipu.example/assets/app.js')
})
