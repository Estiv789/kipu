import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseMovement } from '../src/domain/parser.js'
import { parseMoney } from '../src/domain/money.js'
import { calculateBalance } from '../src/domain/balance.js'
import { readState, writeState, emptyState } from '../src/services/storage.js'
const templates = JSON.parse(readFileSync(new URL('../src/data/templates.json',import.meta.url)))
const [commerce,service,group] = templates
const parse = (text,template=service) => parseMovement(text,template)
const state = (initialCents, movements=[]) => ({initialCents,movements})
test('HU-01: tres plantillas y categorías exactas', () => {
  assert.deepEqual(templates.map(t => t.categories), [['Ventas','Mercadería','Fiados','Gastos operativos'],['Adelantos','Materiales','Jornales','Movilidad'],['Cuotas','Compras','Alquileres','Pendientes']])
  assert.equal(calculateBalance(state(parseMoney('1,500'))).available,150000)
})
test('HU-02: compra cemento',()=>assert.deepEqual(parse('120 compra cemento'),{amountCents:12000,type:'expense',status:'paid',description:'compra cemento',category:'Materiales'}))
test('HU-02: cables y cinta',()=>assert.equal(parse('85 cables y cinta').category,'Materiales'))
test('HU-02: venta con signo',()=>assert.deepEqual(parse('+250 venta tarde',commerce),{amountCents:25000,type:'income',status:'paid',description:'venta tarde',category:'Ventas'}))
test('Reconoce ingresos por palabras',()=>{for(const word of ['venta','adelanto','cuota','ingreso','cobro']) assert.equal(parse(`120 ${word}`).type,'income')})
test('Signo explícito y monto al final',()=>{assert.equal(parse('-100 adelanto').type,'expense');assert.equal(parse('compra cemento S/ 120,50').amountCents,12050)})
test('Montos en palabras del dictado',()=>{assert.equal(parse('ciento veinte soles compra cemento').amountCents,12000);assert.equal(parse('ochenta y cinco cables y cinta').amountCents,8500);assert.equal(parse('mil quinientos soles adelanto').amountCents,150000)})
test('Categorías dinámicas',()=>{assert.equal(parse('20 movilidad').category,'Movilidad');assert.equal(parse('80 jornales').category,'Jornales');assert.equal(parse('50 compra azúcar',commerce).category,'Mercadería');assert.equal(parse('50 luz',commerce).category,'Gastos operativos');assert.equal(parse('100 alquiler de local',group).category,'Alquileres')})
test('Fiados y deudas no modifican caja hasta cobrarse o pagarse',()=>{const a=parse('80 fiado Rosa',commerce),b=parse('30 por pagar luz',commerce);assert.equal(a.category,'Fiados');assert.equal(a.status,'pending');const r=calculateBalance(state(100000,[a,b]));assert.equal(r.receivable,8000);assert.equal(r.payable,3000);assert.equal(r.available,100000);assert.equal(calculateBalance(state(100000,[{...a,status:'paid'},{...b,status:'paid'}])).available,105000)})
test('HU-03: 750 + 100 = 850, saldo 150 y alerta',()=>{const b=calculateBalance(state(100000,[parse('750 materiales'),parse('100 cemento')]));assert.equal(b.spent,85000);assert.equal(b.available,15000);assert.equal(b.alert,'warning')})
test('Umbrales exactos y exceso',()=>{for(const [amount,alert] of [[799.99,'none'],[800,'warning'],[999.99,'warning'],[1000,'danger'],[1100,'danger']]) assert.equal(calculateBalance(state(100000,[parse(`${amount} materiales`)])).alert,alert)})
test('Presupuesto fijo e ingresos cobrados',()=>{const b=calculateBalance(state(100000,[parse('850 materiales'),parse('+500 adelanto')]));assert.equal(b.available,65000);assert.equal(b.alert,'warning');assert.equal(b.budget,100000)})
test('Inicio en cero',()=>{assert.equal(calculateBalance(state(0)).alert,'none');assert.equal(calculateBalance(state(0,[parse('10 compra')])).alert,'danger');assert.equal(calculateBalance(state(0,[parse('+100 ingreso'),parse('80 compra')])).alert,'warning')})
test('Precisión de céntimos y formatos',()=>{assert.equal(parseMoney('0.10')+parseMoney('0,20'),30);assert.equal(parseMoney('1.234,56'),123456);assert.equal(parseMoney('1,234.56'),123456);assert.equal(parseMoney('0',true),0)})
test('Entradas inválidas',()=>{for(const val of ['','cemento','0 compra','12,3456 compra','100000000 compra','50 60']) assert.throws(()=>parse(val));assert.throws(()=>parseMoney('-1'));assert.throws(()=>parseMoney('1e4'))})
test('Edición y eliminación recalculan sin acumulación',()=>{const m=parse('100 compra');assert.equal(calculateBalance(state(100000,[m])).available,90000);assert.equal(calculateBalance(state(100000,[{...m,amountCents:20000}])).available,80000);assert.equal(calculateBalance(state(100000)).available,100000)})
test('Persistencia, aislamiento y fallo de datos dañados',()=>{const map=new Map();const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};assert.deepEqual(readState(storage),emptyState());const data={version:1,activeId:'a',spaces:[{id:'a',name:'Obra',templateId:'service',initialCents:100000,movements:[{...parse('120 compra cemento'),id:'m',createdAt:new Date().toISOString()}]},{id:'b',name:'Tienda',templateId:'commerce',initialCents:50000,movements:[]}]};writeState(data,storage);assert.deepEqual(readState(storage),data);assert.equal(calculateBalance(readState(storage).spaces[1]).available,50000);map.set('kipu.release1.v1','{');assert.throws(()=>readState(storage))})
test('Monto con moneda explícita y números de cantidad',()=>{assert.equal(parse('3 sacos por 120 soles').amountCents,12000);assert.equal(parse('compré S/ 120 cemento').description,'compré cemento');assert.equal(parse('ciento veinte soles compra 2 cables').amountCents,12000);assert.throws(()=>parse('120 soles con 50 céntimos'));assert.throws(()=>parse('S/ 120 compra S/ 50'))})
