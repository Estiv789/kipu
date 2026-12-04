import {peruDay,periodReport,movementDate} from '../release3/logic.js'
import {calculateBalance} from '../domain/balance.js'
import {money} from '../domain/money.js'
export function shiftDay(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
export function dateRange(mode,now=new Date()){
 const today=peruDay(now);const weekday=new Date(today+'T12:00:00Z').getUTCDay();
 return mode==='today'?{from:today,to:today}:mode==='week'?{from:shiftDay(today,-((weekday+6)%7)),to:today}:mode==='month'?{from:today.slice(0,7)+'-01',to:today}:{from:'',to:''}
}
export function consolidated(spaces){return spaces.reduce((a,s)=>{const b=calculateBalance(s);for(const k of ['income','spent','available','receivable','payable'])a[k]+=b[k];a.net+=b.income-b.spent;return a},{income:0,spent:0,available:0,receivable:0,payable:0,net:0})}
export function goalProgress(space,goal,now=new Date()){
 const {from,to}=dateRange(goal.period,now);const r=periodReport(space,from,to);const actual=goal.kind==='saving'?Math.max(0,r.totals.available):r.categories.find(([c])=>c===goal.category)?.[1]||0;
 return {actual,ratio:actual/goal.cents}
}
export function nextDue(day,frequency,anchorDay){if(frequency==='weekly')return shiftDay(day,7);const [y,m,d]=day.split('-').map(Number);const last=new Date(Date.UTC(y,m+1,0)).getUTCDate();return new Date(Date.UTC(y,m,Math.min(anchorDay||d,last),12)).toISOString().slice(0,10)}
export function dueStatus(item,now=new Date()){const today=peruDay(now);const days=Math.round((Date.parse(item.due)-Date.parse(today))/86400000);return {days,due:days<=item.lead,label:days<0?`Venció hace ${-days} d` :days===0?'Vence hoy':`Vence en ${days} d`}}
export function reminderText(space,m){return `Hola, te escribo para recordarte amablemente el pago pendiente de ${money(m.amountCents)} por ${m.description} (${space.name}). ¿Me confirmas cuándo podrías realizarlo? Gracias.`}
export function csvCell(value){let s=String(value??'');if(/^\s*[=+\-@\t\r\n]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
export function csvReport(space,from,to){const r=periodReport(space,from,to);return '\ufeff'+[['Fecha','Descripción','Categoría','Tipo','Estado','Importe PEN'],...r.movements.map(m=>[peruDay(movementDate(m)),m.description,m.category,m.type==='income'?'Ingreso':'Gasto',m.status==='paid'?'Confirmado':'Pendiente',(m.amountCents/100).toFixed(2)])].map(row=>row.map(csvCell).join(';')).join('\r\n')}
export function downloadCsv(space,from,to){const url=URL.createObjectURL(new Blob([csvReport(space,from,to)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='kipu-'+space.name.replace(/[^\p{L}\p{N}-]+/gu,'-')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export const quickOptions={commerce:[['Venta rápida','income','paid','Ventas'],['Mercadería','expense','paid','Mercadería'],['Fiado','income','pending','Fiados']],service:[['Adelanto','income','paid','Adelantos'],['Materiales','expense','paid','Materiales'],['Jornales','expense','paid','Jornales']],group:[['Cuota','income','paid','Cuotas'],['Compra','expense','paid','Compras'],['Pendiente','expense','pending','Pendientes']]}
