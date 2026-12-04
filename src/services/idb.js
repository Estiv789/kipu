import { applyState,newLedger } from './ledger.js'
import { createId,readState } from './storage.js'
const TIMEOUT=10000
let opening
function db(){
  if(opening)return opening
  const task=new Promise((resolve,reject)=>{
    const req=indexedDB.open('kipu.release2',1)
    let finished=false
    const fail=error=>{if(finished)return;finished=true;clearTimeout(timer);reject(error)}
    const timer=setTimeout(()=>fail(Error('No se pudo abrir tus cuentas. Cierra las otras ventanas de Kipu y vuelve a intentar.')),TIMEOUT)
    req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('ledgers'))req.result.createObjectStore('ledgers')}
    req.onsuccess=()=>{const d=req.result;if(finished){d.close();return}finished=true;clearTimeout(timer);d.onversionchange=()=>{d.close();opening=null};d.onclose=()=>{opening=null};resolve(d)}
    req.onerror=()=>fail(req.error||Error('No se pudo abrir el almacenamiento.'))
    req.onblocked=()=>fail(Error('Otra ventana está usando tus cuentas. Ciérrala y vuelve a intentar.'))
  })
  opening=task
  task.catch(()=>{if(opening===task)opening=null})
  return task
}
function initial(scope){const l=newLedger();if(scope==='guest')applyState(l,readState(),false,createId);return l}
async function transaction(scope,fn){
  const database=await db()
  return new Promise((resolve,reject)=>{
    let tx
    try{tx=database.transaction('ledgers',fn?'readwrite':'readonly')}catch(e){opening=null;database.close();reject(e);return}
    const store=tx.objectStore('ledgers'),get=store.get(scope);let result,problem,finished=false
    const finish=(error)=>{if(finished)return;finished=true;clearTimeout(timer);if(error)reject(error);else resolve(result)}
    const timer=setTimeout(()=>{problem=Error('El almacenamiento local no responde. Vuelve a intentar.');try{tx.abort()}catch{};finish(problem);database.close();opening=null},TIMEOUT)
    get.onsuccess=()=>{try{const ledger=get.result||initial(scope);result=fn?(fn(ledger)||ledger):ledger;if(fn)store.put(result,scope)}catch(e){problem=e;try{tx.abort()}catch{};finish(e)}}
    tx.oncomplete=()=>finish();tx.onerror=()=>finish(problem||tx.error||Error('Error de almacenamiento.'));tx.onabort=()=>finish(problem||tx.error||Error('No se guardaron los datos.'))
  })
}
export const changeLedger=(scope,fn)=>transaction(scope,fn)
export async function loadLedger(scope){return transaction(scope,null)}
