import {parseMovement} from '../domain/parser.js'
import {money,parseMoney} from '../domain/money.js'
import {calculateBalance} from '../domain/balance.js'
import {peruDay,periodReport,usage,effectivePlan} from '../release3/logic.js'
import {shiftDay,csvCell} from '../plus/logic.js'

const amountStart = /^(?:[+-]\s*)?(?:s\s*\/\.?\s*)?(?:\d+(?:[.,]\d+)*|(?:un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci\w+|veinte|veinti\w+|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|doscientos|trescientos|cuatrocientos|quinientos|seiscientos|setecientos|ochocientos|novecientos|mil)\b)/i
export function parseBatch(input,template){
 const text=String(input).trim();if(!text)throw Error('Anota al menos un movimiento.')
 // Commas between digits are decimal or grouping separators; conjunctions inside a spoken amount are not item boundaries.
 const chunks=text.split(/\r?\n|;|(?<!\d),|,(?!\d)/).map(s=>s.trim()).filter(Boolean)
 const pieces=[]
 for(const chunk of chunks){let start=0;for(const match of chunk.matchAll(/\s+y\s+/gi)){const tail=chunk.slice(match.index+match[0].length);if(!amountStart.test(tail))continue;const before=chunk.slice(start,match.index);try{const parsed=parseMovement(before,template);if(parsed.description==='Ingreso'||parsed.description==='Gasto')continue;const next=parseMovement(tail,template);if(next.description==='Ingreso'||next.description==='Gasto')continue;pieces.push(before);start=match.index+match[0].length}catch{}}pieces.push(chunk.slice(start))}
 const rows=[]
 for(const piece of pieces){
  if(rows.length&& !amountStart.test(piece))throw Error('Falta el monto en «'+piece+'». Separa los movimientos con punto y coma.')
  const item=parseMovement(piece,template);if(item.description.length>180)throw Error('Acorta la descripción de cada registro.');rows.push(item)
 }
 if(rows.length>30)throw Error('Registra hasta 30 movimientos a la vez.')
 return rows
}
export function guardBatch(ledger,plan,count,now=new Date()){
 if(effectivePlan(plan,+now).plan!=='pro'&&usage(ledger,plan,now).monthlyMovements+count>30)throw Error('El lote supera los 30 registros del plan Gratis. No se guardó ningún movimiento.')
}
export function closeDay(space,now=new Date()){
 const day=peruDay(now),yesterday=shiftDay(day,-1),today=periodReport(space,day,day),prev=periodReport(space,yesterday,yesterday)
 const net=today.totals.income-today.totals.spent,previous=prev.totals.income-prev.totals.spent
 return {day,today:today.totals,net,previous,change:previous>0?(net-previous)/previous*100:null,count:today.movements.length}
}
export function closeText(space,r){return `Cierre del día · ${space.name}\n${r.day}\nIngresos: ${money(r.today.income)}\nGastos: ${money(r.today.spent)}\nFlujo neto: ${money(r.net)}\nAyer: ${money(r.previous)}${r.change===null?'':` (${r.change>=0?'+':''}${Math.round(r.change)}% vs. ayer)`}`}
export function projection(space,now=new Date(),planned=0){
 const today=peruDay(now),start=today.slice(0,7)+'-01',days=Number(today.slice(-2)),[y,m]=today.split('-').map(Number),monthDays=new Date(Date.UTC(y,m,0)).getUTCDate()
 const r=periodReport(space,start,today).totals,b=calculateBalance(space),daily=r.spent/days
 const remaining=planned?Math.min(b.available,planned-b.spent):b.available
 return {days,monthDays,daily,runway:daily>0?Math.max(0,Math.floor(remaining/daily)):null,net:Math.round((r.income-r.spent)/days*monthDays),sample:r.income+r.spent>0}
}
export function dues(space,now=new Date()){const day=peruDay(now);return space.movements.filter(m=>m.type==='income'&&m.status==='pending').map(m=>({...m,age:Math.max(0,Math.round((Date.parse(day)-Date.parse(peruDay(m.createdAt)))/86400000))})).sort((a,b)=>b.age-a.age||b.amountCents-a.amountCents)}
export function collectionText(space,m,number,method='Yape'){return `Hola, te escribo por el pendiente de ${money(m.amountCents)} (${m.description}, ${space.name}). ${number?`Puedes pagar por ${method} al ${number}. `:''}¿Me confirmas cuando puedas? Gracias.`}
export const wa=text=>'https://wa.me/?text='+encodeURIComponent(text)
export function quoteTotal(items){if(!items.length)throw Error('Agrega al menos un ítem.');return items.reduce((sum,i)=>{const qty=Number(i.qty);if(!i.name.trim()||!Number.isFinite(qty)||qty<=0||qty>100000)throw Error('Revisa el nombre y la cantidad de cada ítem.');const line=Math.round(qty*parseMoney(i.price));if(!Number.isSafeInteger(sum+line)||sum+line>99999999999)throw Error('El total es demasiado alto.');return sum+line},0)}
export function quoteText(q){return `Cotización · ${q.business}\nCliente: ${q.client}\n${q.items.map(i=>`${i.qty} × ${i.name} (${i.kind}): ${money(Math.round(Number(i.qty)*parseMoney(i.price)))}`).join('\n')}\nTotal: ${money(quoteTotal(q.items))}\nSujeto a aprobación.`}
export function executiveCsv(spaces){return '\ufeff'+[['Espacio','Ingresos PEN','Gastos PEN','Flujo neto PEN','Saldo PEN','Por cobrar PEN','Por pagar PEN'],...spaces.map(s=>{const b=calculateBalance(s);return [s.name,...[b.income,b.spent,b.income-b.spent,b.available,b.receivable,b.payable].map(c=>(c/100).toFixed(2))]})].map(r=>r.map(csvCell).join(';')).join('\r\n')}
