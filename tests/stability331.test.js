import test from 'node:test'
import assert from 'node:assert/strict'
import {loadLedger,changeLedger} from '../src/services/idb.js'
import {syncLedger} from '../src/services/sync.js'
import {newLedger,applyState,view} from '../src/services/ledger.js'

test('Estabilidad: reintenta apertura bloqueada y lee sin escribir; una subida fallida no impide descargar otros espacios',async()=>{
  const data=new Map();let opens=0,writes=0
  const d={close(){},transaction(_name,mode){
    const tx={objectStore(){return {get(key){const req={};queueMicrotask(()=>{req.result=structuredClone(data.get(key));req.onsuccess();queueMicrotask(()=>tx.oncomplete())});return req},put(value,key){assert.equal(mode,'readwrite');writes++;data.set(key,structuredClone(value))}}},abort(){tx.onabort?.()}};return tx
  }}
  Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:{open(){const r={result:d};const n=++opens;queueMicrotask(()=>n===1?r.onblocked():r.onsuccess());return r}}})
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{}})
  const scope='user:tester'
  await assert.rejects(loadLedger(scope),/Otra ventana/)
  const l=newLedger(),mk=(id)=>({id,name:id,templateId:'commerce',initialCents:0,createdAt:'2026-12-04T01:00:00Z',movements:[]})
  applyState(l,{spaces:[mk('local-failed'),mk('local-ok')],activeId:null},true,()=>Math.random().toString());data.set(scope,l)
  assert.equal(view(await loadLedger(scope)).spaces.length,2);assert.equal(writes,0)
  const remote={kipu_spaces:[{id:'cloud-new',name:'Nuevo de nube',template_id:'commerce',initial_cents:0,planned_cents:0,created_at:'2026-12-04T01:00:00Z',revision:1,owner_id:'tester'}],kipu_movements:[]}
  const client={from(table){let id,body;return {select(){return this},eq(k,v){if(k==='id')id=v;return this},order(){return this},range(){return Promise.resolve({data:remote[table]})},maybeSingle(){return Promise.resolve({data:remote[table].find(r=>r.id===id)||null})},insert(row){body=row;return this},single(){if(body.id==='local-failed')return Promise.resolve({error:{message:'rechazado'}});const row={...body,revision:1};remote[table].push(row);return Promise.resolve({data:row})}}}}
  await assert.rejects(syncLedger(client,'tester'),/No se subieron 1 cambios/)
  const after=await loadLedger(scope);assert.equal(view(after).spaces.length,3);assert.ok(after.pending['kipu_spaces:local-failed']);assert.ok(!after.pending['kipu_spaces:local-ok']);assert.ok(after.rows['kipu_spaces:cloud-new'])
  await changeLedger(scope,x=>x);assert.ok(writes>0)
})
