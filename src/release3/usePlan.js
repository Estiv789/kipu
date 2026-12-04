import {useCallback,useEffect,useState} from 'react'
import {cloud} from '../services/cloud.js'
import {effectivePlan,freePlan} from './logic.js'
export function usePlan(user){
  const key=user?`kipu.plan.${user.id}`:null
  const [raw,setRaw]=useState(()=>{try{return key?JSON.parse(localStorage.getItem(key)):null}catch{return null}})
  const [error,setError]=useState(''),[loading,setLoading]=useState(false),[tick,setTick]=useState(0)
  const refresh=useCallback(async()=>{
    if(!key||!cloud||!navigator.onLine)return {ok:false,message:!key?'Inicia sesión para consultar tu plan.':!cloud?'Falta configurar la conexión.':'Conéctate a internet para consultar tu plan.'}
    setLoading(true);setError('')
    try{const {data,error}=await cloud.rpc('kipu_get_my_plan');if(error||!data||!['free','pro'].includes(data.plan))throw Error(error?.message||'No se pudo consultar el plan.');setRaw(data);try{localStorage.setItem(key,JSON.stringify(data))}catch{};return {ok:true,plan:effectivePlan(data).plan}}
    catch(e){setError(e.message);return {ok:false,message:e.message}}finally{setLoading(false)}
  },[key])
  useEffect(()=>{refresh();const timer=setInterval(()=>{setTick(t=>t+1);refresh()},30000);window.addEventListener('online',refresh);return()=>{clearInterval(timer);window.removeEventListener('online',refresh)}},[refresh])
  return {plan:effectivePlan(raw||freePlan),loading,error,refresh,tick}
}
