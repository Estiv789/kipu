import { useCallback,useEffect,useRef,useState } from 'react'
import { createId } from '../services/storage.js'
import { loadLedger,changeLedger } from '../services/idb.js'
import { applyState,view,newLedger,resolveConflict } from '../services/ledger.js'
import { syncLedger } from '../services/sync.js'
import { cloud } from '../services/cloud.js'
export function useLedger(user){
  const scope=user?`user:${user.id}`:'guest'
  const [ledger,setLedger]=useState(newLedger), [ready,setReady]=useState(false),[error,setError]=useState(''),[syncing,setSyncing]=useState(false),[syncError,setSyncError]=useState(''),[lastSync,setLastSync]=useState(null)
  const running=useRef(null), mounted=useRef(false), channel=useRef(null)
  const refresh=useCallback(async()=>{const l=await loadLedger(scope);if(mounted.current)setLedger(l);return l},[scope])
  useEffect(()=>{mounted.current=true;refresh().then(()=>{if(mounted.current)setReady(true)}).catch(e=>{if(mounted.current)setError(e.message)});if(typeof BroadcastChannel!=='undefined'){channel.current=new BroadcastChannel('kipu-ledger');channel.current.onmessage=e=>{if(e.data===scope)refresh().catch(e=>setError(e.message))}}return()=>{mounted.current=false;channel.current?.close()}},[scope,refresh])
  const update=async(fn)=>{const l=await changeLedger(scope,fn);if(mounted.current)setLedger(l);channel.current?.postMessage(scope);return l}
  const sync=useCallback(async()=>{if(!user||!cloud||!navigator.onLine)return null;if(running.current)return running.current
    if(mounted.current){setSyncing(true);setSyncError('')}
    const task=syncLedger(cloud,user.id).then(async result=>{if(!result)return null;const l=await refresh();if(mounted.current)setLastSync(new Date());channel.current?.postMessage(scope);return l}).catch(async e=>{if(mounted.current)setSyncError(e.message);await refresh().catch(()=>{});return null}).finally(()=>{running.current=null;if(mounted.current)setSyncing(false)})
    running.current=task;return task
  },[user,scope,refresh])
  const pending=Object.keys(ledger.pending).length
  useEffect(()=>{if(!ready||!user)return;const timer=setTimeout(sync,500);const interval=setInterval(sync,20000);const resume=()=>{if(document.visibilityState==='visible'){refresh().catch(e=>setError(e.message));sync()}};window.addEventListener('online',sync);window.addEventListener('focus',resume);document.addEventListener('visibilitychange',resume);return()=>{clearTimeout(timer);clearInterval(interval);window.removeEventListener('online',sync);window.removeEventListener('focus',resume);document.removeEventListener('visibilitychange',resume)}},[ready,sync,pending,user,refresh])
  const commit=async transform=>{if(!ready)throw new Error('El almacenamiento aún no está disponible.');await update(l=>applyState(l,transform(view(l),l),Boolean(user),createId))}
  const importGuest=async()=>{const guest=view(await loadLedger('guest'));await update(l=>{if(l.imported)return l;const state=view(l);const ids=new Set(state.spaces.map(s=>s.id));state.spaces.push(...guest.spaces.filter(s=>!ids.has(s.id)));applyState(l,state,true,createId);l.imported=true;return l})}
  const resolve=async(k,keep)=>{await update(l=>resolveConflict(l,k,keep,createId));await sync()}
  return {state:view(ledger),ready,error,commit,sync,syncing,syncError,lastSync,pending,conflicts:ledger.conflicts,rows:ledger.rows,imported:ledger.imported,importGuest,resolve}
}
