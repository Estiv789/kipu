import {readReceipt,peruDay} from '../release3/logic.js'
import {parseMoney} from '../domain/money.js'
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const clean=s=>String(s??'').trim().replace(/\s+/g,' ')
const banks=[['Yape',/\byape(?:aste|o|ado)?\b/],['Plin',/\bplin(?:easte|eado)?\b/],['BCP',/\bbcp\b|banco de credito/],['Interbank',/\binterbank\b/],['BBVA',/\bbbva\b/],['Scotiabank',/\bscotiabank\b/],['Banco de la Nación',/banco de la nacion/],['BanBif',/\bbanbif\b/]]
const transferLabel=/transferencia|operacion|transaccion|enviaste|recibiste|yapeaste|plineaste|pago exitoso|pago realizado/
const label=(lines,re)=>{for(let i=0;i<lines.length;i++){const l=lines[i], n=norm(l), m=n.match(re);if(!m)continue;let v=l.slice(m[0].length).replace(/^\s*[:#–-]\s*/,'').trim();if(!v&&lines[i+1]&&!/^(?:monto|fecha|hora|numero|nro|n[°º]|operaci|destinatario|origen|destino|s\s*\/|total|codigo|estado|banco)\b/i.test(norm(lines[i+1])))v=lines[i+1];if(v)return clean(v)}return ''}
const refNorm=s=>String(s??'').replace(/[^a-zA-Z0-9]/g,'').toUpperCase()
export function extractReceipt(text,confidence=null){
 const raw=String(text??''),lines=raw.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),n=norm(raw),base=readReceipt(raw)
 const amounts=[]
 for(let i=0;i<lines.length;i++){const match=norm(lines[i]).match(/^(?:importe(?: de la transferencia)?|monto(?: de la transferencia| transferido| de operacion| de pago)?|total pagado|valor de la transferencia)\s*[:=]?\s*(?:(?:s\s*\/\.?|pen|soles)\s*)?(\d+(?:[.,]\d+)*)\s*$/);if(match){try{amounts.push(parseMoney(match[1]))}catch{}}}
 const explicit=[...new Set(amounts)];if(explicit.length){base.candidates=[...new Set([...base.candidates,...explicit])];if(base.amountCents===null||!base.candidates.includes(base.amountCents)||explicit.length>1)base.amountCents=explicit.length===1?explicit[0]:null;else if(!explicit.includes(base.amountCents))base.amountCents=null}
 if(!base.date){const iso=raw.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1];if(iso&&Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().slice(0,10)===iso)base.date=iso}
 const source=banks.find(([,re])=>re.test(n))?.[0]||(/\b(?:boleta|factura|ruc)\b/.test(n)?'Boleta / factura':'Otro comprobante')
 const isTransfer=banks.some(([,re])=>re.test(n))||transferLabel.test(n)
 const status=/\b(?:rechazad[oa]|fallid[oa]|anulad[oa]|cancelad[oa]|no se realiz[oó]|no se complet[oó]|sin exito|no exitos[oa]|no aprobad[oa])\b/.test(n)?'failed':/\b(?:pendiente|en proceso|procesando|por confirmar|programad[oa])\b/.test(n)?'pending':/\b(?:exitos[oa]|exitosa|realizad[oa]|completad[oa]|yapeaste|plineaste|recibiste|enviad[oa]|confirmad[oa])\b/.test(n)?'reported':'unknown'
 let recipient=label(lines,/^(?:para|destinatario|beneficiario|enviado a|recibido de|comercio|razon social)\s*(?::|\s|$)/)||base.recipient
 if(!recipient&&['Yape','Plin'].includes(source)){const i=lines.findIndex(l=>/^\s*(?:s\s*\/\.?\s*)\d+(?:[.,]\d+)*\s*$/i.test(l));const v=lines[i+1]||'';if(i>=0&&/^[\p{L}*][\p{L}* .'-]{3,99}$/u.test(v)&&!/fecha|hora|operacion|codigo|yape|plin|soles|total|destino/i.test(norm(v)))recipient=v}
 const operation=label(lines,/^(?:(?:n(?:ro|umero|[°ºo.])?\.?\s*(?:de\s*)?)?(?:operacion|transaccion)|codigo de operacion|id de transaccion|referencia)\s*(?::|#|\s|$)/)||base.operation
 const reference=refNorm(operation);const op=reference.length>=4&&reference.length<=40&&/\d/.test(reference)?reference:''
 const hour=raw.match(/\b(\d{1,2}):([0-5]\d)(?::([0-5]\d))?\s*(a\.?\s*m\.?|p\.?\s*m\.?)?/i)
 let time='';if(hour){let h=Number(hour[1]);const suffix=norm(hour[4]);if(suffix&&h>=1&&h<=12)h=h%12+(suffix.startsWith('p')?12:0);else if(suffix)h=99;if(h<24)time=`${String(h).padStart(2,'0')}:${hour[2]}${hour[3]?':'+hour[3]:''}`}
 const sender=label(lines,/^(?:de|remitente|ordenante|titular de origen|nombre del ordenante)\s*(?::|$)/)
 const origin=label(lines,/^(?:cuenta de origen|cuenta origen|origen|desde|banco origen)\s*(?::|$)/)
 const destination=label(lines,/^(?:cuenta de destino|cuenta destino|destino|banco destino|cci)\s*(?::|$)/)
 const phone=label(lines,/^(?:celular|telefono|numero de celular|nro\.? de celular)\s*(?::|$)/)
 const securityCode=label(lines,/^(?:codigo de seguridad|codigo de verificacion)\s*(?::|$)/)
 const taxId=raw.match(/\bRUC\s*[:#]?\s*(\d{11})\b/i)?.[1]||''
 const receiptNumber=raw.match(/\b([BF][A-Z0-9]{3})\s*[-–]\s*(\d{1,12})\b/i)?.slice(1).join('-')||''
 const foreign=/\b(?:usd|dolares|eur|euros)\b|[$€]\s*\d/.test(n),soles=/s\s*\/|\b(?:pen|soles)\b/.test(n);const currency=foreign&&soles?'mixed':foreign?(/\b(?:eur|euros)\b|€/.test(n)?'EUR':'USD'):soles?'PEN':'unknown'
 const incoming=/\b(?:recibiste|recibido de|transferencia recibida|te yapearon|te plinearon)\b/.test(n),outgoing=/\b(?:yapeaste|plineaste|enviaste|enviado a|transferencia enviada)\b/.test(n)
 return {...base,source,raw,confidence:Number.isFinite(confidence)?confidence:null,isTransfer,status,recipient,sender,operation:op,time,origin,destination,phone,securityCode,taxId,receiptNumber,currency,type:incoming&&!outgoing?'income':outgoing&&!incoming?'expense':'',description:recipient||sender||source}
}
export function receiptIssues(draft,original,{references=[],fingerprintDuplicate=false,today=peruDay()}={}){
 const issues=[];const add=(level,code,message)=>issues.push({level,code,message})
 let amount;try{amount=parseMoney(draft.amount)}catch{add('block','amount','Ingresa un monto válido en soles.')}
 if(original.status==='failed'||original.status==='pending')add('block','status','El comprobante indica una operación fallida, anulada o pendiente. No la registres como pagada; escanea la confirmación final.')
 if(['USD','EUR','mixed'].includes(draft.currency))add('block','currency','El comprobante está en otra moneda. Kipu registra soles; convierte y registra manualmente.')
 if(!['income','expense'].includes(draft.type))add('block','type','Indica si recibiste o enviaste el dinero.')
 if(draft.date&&(!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)||!Number.isFinite(Date.parse(draft.date))||new Date(draft.date).toISOString().slice(0,10)!==draft.date||draft.date>today))add('block','date','La fecha es inválida o posterior a hoy.')
 if(fingerprintDuplicate)add('block','image_duplicate','Esta misma imagen ya está asociada a un movimiento en este dispositivo.')
 const op=refNorm(draft.operation);if(draft.operation&&(!op||op.length<4||op.length>40||!/[0-9]/.test(op)))add('block','operation_format','Revisa el número de operación; debe contener al menos cuatro caracteres y algún número.');if(op&&references.some(r=>refNorm(r.operation)===op&&norm(r.source)===norm(draft.source)))add('block','reference_duplicate','Ya existe un registro con ese número de operación y entidad.')
 else if(op&&references.some(r=>refNorm(r.operation)===op))add('review','reference_match','El número de operación coincide con otro movimiento. Comprueba que sea distinto.')
 if(!original.raw.trim())add('review','empty','No se reconoció texto; verifica toda la imagen.')
 if(original.confidence===null||original.confidence<70)add('review','confidence','Lectura OCR limitada o de confianza baja.')
 if(original.candidates.length>1)add('review','multiple_amounts','Se encontraron varios montos. Confirma el importe total.')
 if(original.amountCents!==amount)add('review','edited_amount','El importe elegido no coincide con la sugerencia inicial del OCR.')
 if(draft.time&&!/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(draft.time))add('block','time','La hora ingresada no es válida.');if(!draft.date)add('review','missing_date','No hay fecha legible; el registro usará la fecha de hoy.')
 if(draft.currency==='unknown')add('review','unknown_currency','No se identificó la moneda. Confirma que el monto esté en soles.')
 if(original.isTransfer){if(!draft.operation)add('review','missing_operation','No se encontró un número de operación legible.');if(!draft.recipient&&!draft.sender)add('review','missing_person','No se encontró un nombre de origen o destino.');if(original.status!=='reported')add('review','unknown_status','No se encontró una indicación clara de operación completada.');if(!original.type||original.type!==draft.type)add('review','direction','Confirma si el dinero entró o salió de tu cuenta.')}
 return issues
}
export function movementReferences(spaces){return spaces.flatMap(s=>s.movements.flatMap(m=>{const desc=m.description||'', op=desc.match(/\bop\.\s*([A-Z0-9-]{4,40})/i)?.[1];if(!op)return [];const src=desc.match(/\[([^\]]+)\]/)?.[1]||'';return [{source:src,operation:op}]}))}
export async function imageFingerprint(file){if(!file||!globalThis.crypto?.subtle)return '';const bytes=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')}
