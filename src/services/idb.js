import { applyState,newLedger } from './ledger.js'
import { createId,readState } from './storage.js'
let opening
function db(){
  if(!opening)opening=new Promise((resolve,reject)=>{const req=indexedDB.open('kipu.release2',1);req.onupgradeneeded=()=>req.result.createObjectStore('ledgers');req.onsuccess=()=>{req.result.onversionchange=()=>{req.result.close();opening=null};resolve(req.result)};req.onerror=()=>{opening=null;reject(req.error)};req.onblocked=()=>reject(new Error('Cierra otras pestañas de Kipu.'))})
  return opening
}
export async function changeLedger(scope,fn){
  const database=await db()
  return new Promise((resolve,reject)=>{
    const tx=database.transaction('ledgers','readwrite'), store=tx.objectStore('ledgers'), get=store.get(scope);let result,problem
    get.onsuccess=()=>{try{let ledger=get.result;if(!ledger){ledger=newLedger();if(scope==='guest')applyState(ledger,readState(),false,createId)}result=fn(ledger)||ledger;store.put(result,scope)}catch(e){problem=e;tx.abort()}}
    tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(problem||tx.error);tx.onabort=()=>reject(problem||tx.error||new Error('No se guardaron los datos.'))
  })
}
export const loadLedger=scope=>changeLedger(scope,x=>x)
