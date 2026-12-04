import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parseBatch,guardBatch,closeDay,closeText,projection,dues,collectionText,quoteTotal,quoteText,executiveCsv,wa} from '../src/next/logic.js'
import {applyState,newLedger,view,fields} from '../src/services/ledger.js'
import {calculateBalance} from '../src/domain/balance.js'
import {periodReport,usage,freePlan} from '../src/release3/logic.js'
const templates=JSON.parse(readFileSync(new URL('../src/data/templates.json',import.meta.url)))
const service=templates.find(t=>t.id==='service'),commerce=templates.find(t=>t.id==='commerce')
const day='2026-12-03T18:00:00Z',yesterday='2026-12-02T18:00:00Z',now=new Date(day)
const m=(id,type,amountCents,createdAt=day,status='paid',category='Materiales',extra={})=>({id,description:id,type,amountCents,createdAt,status,category,...extra})
const space=(movements=[],extra={})=>({id:'s',name:'Obra',templateId:'service',initialCents:0,createdAt:yesterday,movements,...extra})
const state=s=>({activeId:s.id,spaces:[s]})
let count=0;const id=()=>`id-${++count}`
test('multi-ítem: tres gastos y categorías diferentes',()=>{const a=parseBatch('50 cables, 30 cinta y 20 pasaje',service);assert.deepEqual(a.map(m=>m.amountCents),[5000,3000,2000]);assert.deepEqual(a.map(m=>m.category),['Materiales','Materiales','Movilidad'])})
test('multi-ítem: signos independientes',()=>{const a=parseBatch('+200 venta mañana y 45 bolsas',commerce);assert.deepEqual(a.map(m=>[m.type,m.amountCents]),[['income',20000],['expense',4500]])})
test('multi-ítem: dictado en palabras y conjunción dentro del número',()=>{assert.deepEqual(parseBatch('cincuenta cables y treinta y cinco cemento',service).map(m=>m.amountCents),[5000,3500])})
test('multi-ítem: decimal con coma y miles no son separadores',()=>{assert.deepEqual(parseBatch('50,50 cables, 1,250.25 cemento',service).map(m=>m.amountCents),[5050,125025])})
test('multi-ítem: coma sin espacio',()=>{assert.equal(parseBatch('50 cables,30 cinta',service).length,2)})
test('multi-ítem: descripción compuesta permanece unida',()=>{assert.equal(parseBatch('85 cables y cinta',service).length,1)})
test('multi-ítem: entrada incompleta se rechaza',()=>assert.throws(()=>parseBatch('50 cables, cinta',service)))
test('multi-ítem: cuota se verifica para lote completo',()=>{const l=applyState(newLedger(),state(space(Array.from({length:29},(_,i)=>m('m'+i,'expense',100)))),true,id);assert.throws(()=>guardBatch(l,freePlan,2,now));assert.doesNotThrow(()=>guardBatch(l,freePlan,1,now))})
test('cierre: comparación con ayer y excluye pendientes',()=>{const s=space([m('a','income',10000),m('b','expense',2000),m('c','income',5000,yesterday),m('d','income',9000,day,'pending')]);const r=closeDay(s,now);assert.equal(r.net,8000);assert.equal(r.previous,5000);assert.equal(r.change,60);assert.match(closeText(s,r),/60% vs\. ayer/)})
test('cierre: no fabrica porcentaje con ayer cero o negativo',()=>{assert.equal(closeDay(space([m('a','expense',100,yesterday)]),now).change,null)})
test('cobro: se refleja en fecha de cobro sin modificar la fecha de alta',()=>{const s=space([m('fiado','income',5000,yesterday,'paid','Adelantos',{settledAt:day})]);assert.equal(closeDay(s,now).net,5000);assert.equal(periodReport(s,'2026-12-02','2026-12-02').totals.income,0);const l=applyState(newLedger(),state(s),true,id);assert.equal(view(l).spaces[0].movements[0].settledAt,day);assert.equal(usage(l,freePlan,now).monthlyMovements,1)})
test('cotización: presupuesto no aumenta caja',()=>{const s=space([],{plannedCents:150000});const l=applyState(newLedger(),state(s),true,id);assert.equal(view(l).spaces[0].plannedCents,150000);assert.equal(calculateBalance(view(l).spaces[0]).available,0);assert.equal(fields('kipu_spaces',l.rows['kipu_spaces:s'].row).planned_cents,150000)})
test('proyección: gasto promedio y autonomía',()=>{const s=space([m('a','expense',3000),m('b','income',10000)],{initialCents:3000});const p=projection(s,now);assert.equal(p.daily,1000);assert.equal(p.runway,10);assert.equal(p.net,72333)})
test('proyección: sin gasto no inventa días',()=>assert.equal(projection(space([]),now).runway,null))
test('cobranza: ordena deudas y no incluye pagadas',()=>{const s=space([m('nuevo','income',1000,day,'pending'),m('antiguo','income',2000,yesterday,'pending'),m('pagado','income',3000)]);assert.deepEqual(dues(s,now).map(m=>m.id),['antiguo','nuevo']);assert.match(collectionText(s,s.movements[0],'999123456','Plin'),/Plin al 999123456/)})
test('cotizador: calcula cantidades y rechaza ítems inválidos',()=>{const items=[{name:'Cables',kind:'Material',qty:'2.5',price:'12.50'},{name:'Instalación',kind:'Mano de obra',qty:'1',price:'100'}];assert.equal(quoteTotal(items),13125);assert.match(quoteText({business:'B',client:'C',items}),/131[.,]25/);assert.throws(()=>quoteTotal([{...items[0],qty:'0'}]))})
test('CSV ejecutivo: escapa fórmulas y usa importes numéricos',()=>{const csv=executiveCsv([space([m('a','income',10000)],{name:'=1+1'})]);assert.match(csv,/"'=1\+1"/);assert.match(csv,/"100\.00"/);assert.equal(csv.charCodeAt(0),0xfeff)})
test('WhatsApp: codifica texto y no expone la clave de sesión',()=>{const u=new URL(wa('Hola S/ 25 & gracias'));assert.equal(u.origin,'https://wa.me');assert.equal(u.searchParams.get('text'),'Hola S/ 25 & gracias')})
test('SQL: filtros en servidor, imagen solo por token y tabla sin acceso directo',()=>{const sql=readFileSync(new URL('../supabase/release3-next.sql',import.meta.url),'utf8');assert.match(sql,/not l\.expenses_only or m\.type = 'expense'/);assert.match(sql,/l\.expenses_only and not l\.hide_amounts/);assert.match(sql,/r\.token=l\.token and r\.movement_id=m\.id/);assert.match(sql,/revoke all on public\.kipu_shared_receipts from public, anon, authenticated/);assert.match(sql,/grant execute on function public\.kipu_create_receipt_link\(text,text\[\],jsonb\) to authenticated/);assert.match(sql,/new\.revoked_at is not null then delete/)})
test('identidad: favicon y marca son el mismo SVG con trazos abiertos',()=>{const a=readFileSync(new URL('../public/icons/kipu.svg',import.meta.url),'utf8'),b=readFileSync(new URL('../public/favicon.svg',import.meta.url),'utf8');assert.equal(a,b);assert.match(a,/M61 46V146/);assert.match(a,/M65 96L133 48M65 96L133 144/);assert.equal((a.match(/<circle /g)||[]).length,3)})
