import test from 'node:test'
import assert from 'node:assert/strict'
import {readReceipt,peruDay,effectivePlan,guardCreation,usage,periodReport,filterMovements} from '../src/release3/logic.js'
const now=new Date('2026-12-04T02:00:00Z'), free={plan:'free',periodStart:'2026-12-01T05:00:00Z',activeSpaces:0,monthlyMovements:0}
const m=(id,amountCents,type='expense',status='paid',createdAt='2026-12-03T17:00:00Z')=>({id,amountCents,type,status,createdAt,description:'Compra de cemento',category:'Materiales'})
test('HU-06: monto, fecha, destinatario y número de operación de Yape',()=>{const r=readReceipt('Yape\nS/ 45.00\nPara: Rosa Pérez\n03/12/2026\nN° operación: 123456');assert.equal(r.amountCents,4500);assert.equal(r.date,'2026-12-03');assert.equal(r.recipient,'Rosa Pérez');assert.equal(r.operation,'123456');assert.equal(r.source,'Yape')})
test('HU-06: reconoce Plin y coma decimal',()=>{assert.equal(readReceipt('PLIN\nMonto enviado: S/ 87,50').amountCents,8750)})
test('HU-06: total de boleta tiene prioridad sobre subtotal, IGV y vuelto',()=>{assert.equal(readReceipt('Subtotal S/ 100.00\nIGV S/ 18.00\nTOTAL S/ 118.00\nVuelto S/ 2.00').amountCents,11800)})
test('HU-06: montos ambiguos requieren confirmación manual',()=>{const r=readReceipt('S/ 20.00\nS/ 30.00');assert.equal(r.amountCents,null);assert.deepEqual(r.candidates,[2000,3000])})
test('HU-06: no convierte número de operación en dinero',()=>assert.equal(readReceipt('N° operación 12345678\n31/02/2026').amountCents,null))
test('Plan: Pro vencido pasa a Gratis',()=>{assert.equal(effectivePlan({plan:'pro',expiresAt:'2026-12-01'},+now).plan,'free');assert.equal(effectivePlan({plan:'pro',expiresAt:'2027-01-01'},+now).plan,'pro')})
test('Plan: límite de espacio no elimina datos existentes',()=>{const l={rows:{a:{table:'kipu_spaces',row:{id:'a'}}}};assert.throws(()=>guardCreation('space',l,free,now),/1 espacio/);assert.equal(Object.keys(l.rows).length,1)})
test('Plan: cuenta eliminaciones del mes y permite mes nuevo',()=>{const l={rows:Object.fromEntries(Array.from({length:30},(_,i)=>[i,{table:'kipu_movements',row:{created_at:'2026-12-03T17:00:00Z',deleted_at:i===0?'2026-12-04':null}}]))};assert.equal(usage(l,free,now).monthlyMovements,30);assert.throws(()=>guardCreation('movement',l,free,now),/30 registros/);assert.doesNotThrow(()=>guardCreation('movement',l,free,new Date('2027-01-01T05:00:00Z')));assert.doesNotThrow(()=>guardCreation('movement',l,{plan:'pro',expiresAt:'2027-01-02'},now))})
test('Plan: horario Perú no cambia el mes antes de medianoche local',()=>assert.equal(peruDay('2027-01-01T03:30:00Z'),'2026-12-31'))
test('Reporte: conserva saldo de apertura y excluye pendientes de efectivo',()=>{const space={initialCents:10000,movements:[m('a',2000,'expense','paid','2026-12-01T17:00:00Z'),m('b',3000,'income'),m('c',1000),m('d',4000,'income','pending')]};const r=periodReport(space,'2026-12-03','2026-12-03');assert.equal(r.opening,8000);assert.equal(r.totals.available,10000);assert.equal(r.totals.receivable,4000);assert.deepEqual(r.categories,[['Materiales',1000]])})
test('Búsqueda por texto y categoría sin depender de tildes',()=>{assert.equal(filterMovements([m('a',100)],{query:'matériales'}).length,1);assert.equal(filterMovements([m('a',100)],{from:'2026-12-04'}).length,0)})
test('Reporte: rechaza intervalo invertido',()=>assert.throws(()=>periodReport({initialCents:0,movements:[]},'2026-12-05','2026-12-01')))
test('HU-06: reconoce fechas con mes en español',()=>assert.equal(readReceipt('Yape\nS/ 45.00\n3 dic. 2026').date,'2026-12-03'))
