import {calculateBalance} from '../domain/balance.js'
import {movementDate,peruDay} from '../release3/logic.js'
export function insightData(spaces,days=7,now=new Date()){
 const today=peruDay(now),end=new Date(today+'T12:00:00Z');const points=Array.from({length:days},(_,i)=>{const d=new Date(+end-(days-1-i)*86400000);return {date:d.toISOString().slice(0,10),income:0,spent:0,count:0}});const index=new Map(points.map(p=>[p.date,p]));let available=0,receivable=0,payable=0,count=0;const cats=new Map()
 for(const s of spaces){const b=calculateBalance(s);available+=b.available;receivable+=b.receivable;payable+=b.payable;for(const m of s.movements){const date=movementDate(m);if(!Number.isFinite(Date.parse(date)))continue;const p=index.get(peruDay(date));if(!p)continue;p.count++;count++;if(m.status!=='paid')continue;if(m.type==='income')p.income+=m.amountCents;else{p.spent+=m.amountCents;cats.set(m.category,(cats.get(m.category)||0)+m.amountCents)}}}
 return {available,receivable,payable,count,points,income:points.reduce((n,p)=>n+p.income,0),spent:points.reduce((n,p)=>n+p.spent,0),categories:[...cats].sort((a,b)=>b[1]-a[1])}
}
