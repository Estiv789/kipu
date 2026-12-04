import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dateRange,consolidated,goalProgress,nextDue,dueStatus,reminderText,csvCell,csvReport,quickOptions} from '../src/plus/logic.js'
const now=new Date('2026-12-03T20:00:00Z')
const make=(id,type,status,amountCents,category='Mercadería',createdAt='2026-12-03T18:00:00Z')=>({id,type,status,amountCents,category,createdAt,description:'Pago '+id})
const space={id:'s',name:'Tienda',initialCents:10000,movements:[make('a','income','paid',8000,'Ventas'),make('b','expense','paid',2000),make('c','income','pending',5000,'Fiados'),make('d','expense','paid',1000,'Mercadería','2026-11-25T18:00:00Z')]}
test('Plus: fecha Perú antes de medianoche',()=>assert.deepEqual(dateRange('today',new Date('2026-12-04T03:00:00Z')),{from:'2026-12-03',to:'2026-12-03'}))
test('Plus: semana empieza el lunes, incluso el domingo',()=>assert.deepEqual(dateRange('week',new Date('2026-12-06T20:00:00Z')),{from:'2026-11-30',to:'2026-12-06'}))
test('Plus: mes y todos',()=>{assert.deepEqual(dateRange('month',now),{from:'2026-12-01',to:'2026-12-03'});assert.deepEqual(dateRange('all',now),{from:'',to:''})})
test('Plus: consolidado separa caja y flujo neto de pendientes',()=>assert.deepEqual(consolidated([space,{...space,id:'s2'}]),{income:16000,spent:6000,available:30000,receivable:10000,payable:0,net:10000}))
test('Plus: tope semanal excluye gastos de la semana anterior y pendientes',()=>assert.deepEqual(goalProgress(space,{kind:'cap',category:'Mercadería',period:'week',cents:2500},now),{actual:2000,ratio:.8}))
test('Plus: meta de ahorro conserva saldo de apertura',()=>assert.deepEqual(goalProgress(space,{kind:'saving',period:'month',cents:30000},now),{actual:15000,ratio:.5}))
test('Plus: vencimiento semanal cruza año',()=>assert.equal(nextDue('2026-12-28','weekly'),'2027-01-04'))
test('Plus: vencimiento mensual respeta fin de mes y ancla',()=>{assert.equal(nextDue('2027-01-31','monthly',31),'2027-02-28');assert.equal(nextDue('2027-02-28','monthly',31),'2027-03-31');assert.equal(nextDue('2028-01-31','monthly',31),'2028-02-29')})
test('Plus: aviso previo y pago vencido',()=>{assert.equal(dueStatus({due:'2026-12-06',lead:3},now).due,true);assert.equal(dueStatus({due:'2026-12-07',lead:3},now).due,false);assert.equal(dueStatus({due:'2026-12-01',lead:0},now).days,-2)})
test('Plus: recordatorio de fiado contiene monto exacto',()=>assert.match(reminderText(space,space.movements[2]),/S\/ 50\.00/))
test('Plus: CSV neutraliza fórmulas y escapa comillas',()=>{assert.equal(csvCell('=1+1'),'"\'=1+1"');assert.equal(csvCell('texto "a"'),'"texto ""a"""');assert.equal(csvCell('  +cmd'),'"\'  +cmd"')})
test('Plus: CSV exporta solo periodo elegido y mantiene céntimos',()=>{const csv=csvReport(space,'2026-12-01','2026-12-03');assert.equal(csv.charCodeAt(0),0xfeff);assert.match(csv,/"80\.00"/);assert.match(csv,/"Pendiente"/);assert.doesNotMatch(csv,/Pago d/)})
test('Plus: accesos rápidos corresponden a rubros y fiado no aumenta caja',()=>{assert.deepEqual(Object.keys(quickOptions),['commerce','service','group']);assert.deepEqual(quickOptions.commerce[2],['Fiado','income','pending','Fiados'])})
test('Plus: SQL oculta importes y descripciones antes de devolver JSON',()=>{const sql=readFileSync(new URL('../supabase/release3-next.sql',import.meta.url),'utf8');assert.match(sql,/case when l\.hide_amounts then null else m\.amount_cents end/);assert.match(sql,/case when l\.hide_amounts then null else m\.description end/);assert.match(sql,/m\.category = any\(l\.visible_categories\)/);assert.match(sql,/l\.hide_amounts or l\.visible_categories is not null or l\.expenses_only then null else s\.initial_cents/);assert.match(sql,/s\.plan = 'pro' and s\.status = 'active' and s\.expires_at > now\(\)/)})
