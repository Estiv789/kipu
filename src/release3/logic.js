import {parseMoney} from '../domain/money.js'
import {calculateBalance} from '../domain/balance.js'
const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export function peruDay(value=new Date()){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value))
  return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-')
}
export const freePlan={plan:'free',spaceLimit:1,monthlyMovementLimit:30,activeSpaces:0,monthlyMovements:0}
export function effectivePlan(value,now=Date.now()){
  return value?.plan==='pro' && Date.parse(value.expiresAt)>now ? {...freePlan,...value,plan:'pro',spaceLimit:null,monthlyMovementLimit:null} : {...freePlan,activeSpaces:Number(value?.activeSpaces)||0,monthlyMovements:Number(value?.monthlyMovements)||0,periodStart:value?.periodStart,plan:'free'}
}
export function usage(ledger,plan,now=new Date()){
  const month=peruDay(now).slice(0,7); let activeSpaces=0,monthlyMovements=0
  for(const {table,row} of Object.values(ledger.rows||{})){
    if(table==='kipu_spaces'&&!row.deleted_at)activeSpaces++
    if(table==='kipu_movements'&&row.created_at&&!Number.isNaN(Date.parse(row.created_at))&&peruDay(row.created_at).startsWith(month))monthlyMovements++
  }
  const current=plan?.periodStart&&peruDay(plan.periodStart).startsWith(month)
  return {activeSpaces:Math.max(activeSpaces,Number(plan?.activeSpaces)||0),monthlyMovements:Math.max(monthlyMovements,current?Number(plan?.monthlyMovements)||0:0)}
}
export function guardCreation(kind,ledger,plan,now=new Date()){
  if(effectivePlan(plan,+now).plan==='pro')return
  const u=usage(ledger,plan,now)
  if(kind==='space'&&u.activeSpaces>=1)throw Error('Tu plan Gratis permite 1 espacio. Tus espacios existentes se conservan. Consulta Planes.')
  if(kind==='movement'&&u.monthlyMovements>=30)throw Error('Llegaste a 30 registros este mes. Puedes consultar y editar los existentes. Consulta Planes.')
}
export function readReceipt(text){
  const lines=String(text).split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
  const joined=lines.join('\n'), n=normalize(joined), amounts=[]
  const collect=(raw,score)=>{try{const cents=parseMoney(raw);if(!amounts.some(x=>x.cents===cents&&x.score===score))amounts.push({cents,score})}catch{}}
  const number='(\\d+(?:[.,]\\d+)*)'
  for(let i=0;i<lines.length;i++){
    const line=lines[i], norm=normalize(line)
    const isTotal=/\b(?:importe total|total a pagar|monto(?: enviado| recibido| pagado)?|total)\b/.test(norm)&&!/\b(?:subtotal|igv|descuento|vuelto)\b/.test(norm)
    if(isTotal){const after=line.replace(/^.*?\b(?:importe total|total a pagar|monto(?: enviado| recibido| pagado)?|total)\b\s*[:=]?\s*/i,'');const match=after.match(new RegExp('^(?:S\\s*/\\.?\\s*)?'+number+'(?:\\s|$)'))|| (lines[i+1]||'').match(new RegExp('^(?:S\\s*/\\.?\\s*)?'+number+'$'));if(match)collect(match[1],3)}
    if(!/\b(?:subtotal|igv|descuento|vuelto|operacion|referencia)\b/.test(norm))for(const m of line.matchAll(new RegExp('S\\s*/\\.?\\s*'+number,'gi')))collect(m[1],2)
  }
  amounts.sort((a,b)=>b.score-a.score); const best=amounts.filter(x=>x.score===amounts[0]?.score);const candidates=[...new Set(amounts.map(x=>x.cents))]
  let rawDate=joined.match(/\b(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4}|\d{2})\b/)
  if(!rawDate){const months=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];const match=n.match(/\b(\d{1,2})\s+(?:de\s+)?(ene\w*|feb\w*|mar\w*|abr\w*|may\w*|jun\w*|jul\w*|ago\w*|sep\w*|oct\w*|nov\w*|dic\w*)\.?\s+(?:de[l]?\s+)?(\d{4})\b/);if(match)rawDate=[match[0],match[1],String(months.indexOf(match[2].slice(0,3))+1),match[3]]}
  let date='';if(rawDate){const [,d,m,y]=rawDate;const year=y.length===2?'20'+y:y;const iso=`${year}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`;if(!Number.isNaN(Date.parse(iso))&&new Date(iso).toISOString().slice(0,10)===iso)date=iso}
  const named=lines.findIndex(l=>/^(?:para|destinatario|beneficiario|enviado a|recibido de|comercio|razon social)\s*(?::|$)/i.test(normalize(l)))
  const recipient=named<0?'':(lines[named].split(':').slice(1).join(':').trim()||lines[named+1]||'').slice(0,100)
  const operation=joined.match(/(?:n[°ºo.]?\s*(?:de\s*)?)?(?:operaci[oó]n|transacci[oó]n)\s*[:#]?\s*(\d{4,30})/i)?.[1]||''
  return {source:/\byape\b/.test(n)?'Yape':/\bplin\b/.test(n)?'Plin': 'Boleta / comprobante',amountCents:best.length&&new Set(best.map(x=>x.cents)).size===1?best[0].cents:null,candidates,date,recipient,operation}
}
export const movementDate=m=>m.status==='paid'&&m.settledAt?m.settledAt:m.createdAt
export function filterMovements(movements,{query='',from='',to=''}={}){
  const q=normalize(query.trim());return movements.filter(m=>{const day=peruDay(movementDate(m));return (!from||day>=from)&&(!to||day<=to)&&(!q||normalize(`${m.description} ${m.category}`).includes(q))})
}
export function periodReport(space,from='',to=''){
  if(from&&to&&from>to)throw Error('La fecha inicial debe ser anterior a la final.')
  const movements=filterMovements(space.movements,{from,to});const prior=from?space.movements.filter(m=>peruDay(movementDate(m))<from):[]
  const opening=calculateBalance({...space,movements:prior}).available
  const totals=calculateBalance({...space,initialCents:opening,movements})
  const categories={};for(const m of movements)if(m.type==='expense'&&m.status==='paid')categories[m.category]=(categories[m.category]||0)+m.amountCents
  return {movements,opening,totals,categories:Object.entries(categories).sort((a,b)=>b[1]-a[1])}
}
