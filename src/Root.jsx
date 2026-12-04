import React,{useEffect,useState} from 'react'
import App from './App.jsx'
import KipuLogo from './next/KipuLogo.jsx'
import {cloud} from './services/cloud.js'
import PublicBalance from './components/PublicBalance.jsx'
export default function Root(){const token=new URLSearchParams(location.search).get('share');if(token!==null)return <PublicBalance token={token}/>;return <PrivateRoot/>}
function PrivateRoot(){
  const [session,setSession]=useState(null),[ready,setReady]=useState(!cloud),[recovery,setRecovery]=useState(false),[password,setPassword]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
  useEffect(()=>{if(!cloud)return;let active=true;const {data:{subscription}}=cloud.auth.onAuthStateChange((event,session)=>{if(active){setSession(session);setReady(true);if(event==='PASSWORD_RECOVERY')setRecovery(true)}});cloud.auth.getSession().then(({data})=>{if(active){setSession(data.session);setReady(true)}}).catch(()=>{if(active)setReady(true)});return()=>{active=false;subscription.unsubscribe()}},[])
  if(!ready)return <main className="home"><KipuLogo word size={52}/><p role="status">Abriendo Kipu…</p></main>
  if(recovery)return <main className="home"><form className="space-y-3" onSubmit={async e=>{e.preventDefault();setBusy(true);try{const {error}=await cloud.auth.updateUser({password});if(error)throw error;setRecovery(false);setPassword('')}catch(e){setMessage(e.message)}finally{setBusy(false)}}}><h1 className="text-xl font-bold">Nueva contraseña</h1><input className="field" type="password" minLength={6} required value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password"/><button className="primary w-full" disabled={busy}>Guardar contraseña</button><p role="status">{message}</p></form></main>
  return <App key={session?.user?.id||'guest'} user={session?.user||null}/>
}
