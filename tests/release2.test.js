import test from 'node:test'
import assert from 'node:assert/strict'
import {newLedger,applyState,view,recordKey,acknowledge,mergeRemote,resolveConflict,same} from '../src/services/ledger.js'
import {calculateBalance} from '../src/domain/balance.js'
import {summaryText} from '../src/services/report.js'
const d='2026-12-03T10:00:00Z', id=(()=>{let n=0;return()=>`op${++n}`})()
const state=()=>({version:1,activeId:'s',spaces:[{id:'s',name:'Tienda',templateId:'commerce',initialCents:100000,createdAt:d,movements:[{id:'m',description:'Compra',category:'Mercadería',type:'expense',status:'paid',amountCents:85000,createdAt:d}]}]})
const k=recordKey('kipu_movements','m'),sk=recordKey('kipu_spaces','s')
const fresh=()=>applyState(newLedger(),state(),true,id)
test('HU-05: migración local preserva saldo, identificadores y activo',()=>{const l=applyState(newLedger(),state(),false,id);assert.deepEqual(view(l),state());assert.equal(calculateBalance(view(l).spaces[0]).available,15000);assert.equal(Object.keys(l.pending).length,0)})
test('HU-05: creación sin red produce una operación por registro',()=>{const l=fresh();assert.equal(Object.keys(l.pending).length,2);assert.equal(l.pending[k].base,null);assert.deepEqual(view(l),state())})
test('HU-05: confirmar sincronización no duplica movimientos',()=>{const l=fresh();const p=l.pending[k];const remote={...l.rows[k].row,revision:1};acknowledge(l,k,p,remote);mergeRemote(l,[{table:'kipu_movements',row:remote}]);assert.equal(view(l).spaces[0].movements.length,1);assert.equal(l.pending[k],undefined)})
test('HU-05: una edición durante una subida sigue en cola',()=>{const l=fresh(), sent=l.pending[k],remote={...l.rows[k].row,revision:1};const next=view(l);next.spaces[0].movements[0].amountCents=80000;applyState(l,next,true,id);acknowledge(l,k,sent,remote);assert.equal(l.pending[k].base,1);assert.equal(view(l).spaces[0].movements[0].amountCents,80000)})
test('HU-05: eliminación genera tombstone, no reaparece por descarga',()=>{const l=fresh();acknowledge(l,k,l.pending[k],{...l.rows[k].row,revision:1});const remote={...l.rows[k].row};const next=view(l);next.spaces[0].movements=[];applyState(l,next,true,id,d);mergeRemote(l,[{table:'kipu_movements',row:remote}]);assert.equal(view(l).spaces[0].movements.length,0);assert.equal(l.rows[k].row.deleted_at,d);assert.equal(l.pending[k].base,1)})
test('HU-05: conflicto conserva cambios hasta elección explícita',()=>{const l=fresh();const remote={...l.rows[k].row,revision:2,amount_cents:123};l.conflicts[k]={remote};mergeRemote(l,[{table:'kipu_movements',row:remote}]);assert.equal(view(l).spaces[0].movements[0].amountCents,85000);resolveConflict(l,k,true,id);assert.equal(l.pending[k].base,2);l.conflicts[k]={remote};resolveConflict(l,k,false,id);assert.equal(view(l).spaces[0].movements[0].amountCents,123);assert.equal(l.pending[k],undefined)})
test('HU-05: reintento idempotente admite formato de fecha y bigint de PostgreSQL',()=>{const l=fresh(),row=l.rows[k].row;assert.ok(same('kipu_movements',row,{...row,amount_cents:'85000',created_at:'2026-12-03T10:00:00+00:00',revision:1}));assert.ok(!same('kipu_movements',row,{...row,amount_cents:'85001'}))})
test('HU-05: seleccionar espacio no crea otra operación',()=>{const l=fresh();const before=structuredClone(l.pending);applyState(l,{...view(l),activeId:null},true,id);assert.deepEqual(l.pending,before)})
test('HU-04: resumen textual incluye saldo e importes pagados',()=>{const text=summaryText(state().spaces[0]);assert.match(text,/Saldo disponible: S\/ 150\.00/);assert.match(text,/Gastos: S\/ 850\.00/)})
