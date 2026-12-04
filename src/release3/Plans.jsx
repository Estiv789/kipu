import React,{useState} from 'react'
import KipuLogo from '../next/KipuLogo.jsx'
import Modal from '../components/Modal.jsx'
export default function Plans({entitlement,counts,demo,user,onAccount,onClose}){
 const {plan,loading,error,refresh}=entitlement,pro=plan.plan==='pro'
 const [feedback,setFeedback]=useState('')
 async function checkPlan(){
  setFeedback('Consultando tu suscripción…')
  const result=await refresh()
  setFeedback(result?.ok?result.plan==='pro'?'Consulta completada: tu Plan Pro está activo.':'Consulta completada: tu cuenta sigue en el Plan Gratis. La activación Pro se realiza por el administrador del piloto.':result?.message||'No se pudo consultar el plan. Intenta nuevamente.')
 }
 return <Modal title="Tu plan Kipu" onClose={onClose}><div className="r3-stack"><div className="r3-plan-hero"><KipuLogo size={64} pro={pro}/><span>PLAN ACTUAL</span><h3>Kipu {pro?'Pro':'Gratis'}</h3><p>{pro?`Vigente hasta ${new Date(plan.expiresAt).toLocaleDateString('es-PE',{timeZone:'America/Lima'})}`:'Organiza tus cuentas a tu ritmo.'}</p></div><div className="r3-usage"><div><small>Espacios</small><strong>{counts.activeSpaces}{pro?' / ilimitados':' / 1'}</strong></div><div><small>Registros del mes</small><strong>{counts.monthlyMovements}{pro?' / ilimitados':' / 30'}</strong></div></div><div className="r3-card"><h3>Kipu Gratis <strong>S/ 0</strong></h3><p>Texto y voz, presupuesto, respaldo, enlaces y funcionamiento local. 1 espacio y 30 nuevos movimientos por mes.</p></div><div className="r3-card r3-pro"><h3><KipuLogo size={42} pro/> Kipu Pro <strong>S/ 29/mes</strong></h3><p>Espacios y registros ilimitados, cotizador, cobranza, OCR con bóveda privada, proyección mensual, reportes PDF con logo, CSV para Excel, panel consolidado, pagos recurrentes, metas y enlaces privados.</p><p className="r3-muted">Piloto académico: activación por el administrador. No se realizan cobros en esta versión.</p></div>{!user?<button className="primary w-full" onClick={onAccount}>Ingresar a mi cuenta</button>:<button className="secondary w-full" disabled={loading||!navigator.onLine} onClick={checkPlan}>{loading?'Consultando…':'Comprobar mi suscripción'}</button>}{feedback&&<p role="status" className="r3-card">{feedback}</p>}{error&&<p role="alert" className="error-text">No se pudo actualizar el plan: {error}</p>}{demo&&<p className="r3-card">Demo Pro activo en este dispositivo. Las cuotas y permisos reales de Supabase no cambian.</p>}<p className="r3-muted">Tus registros previos permanecen disponibles aunque cambies de plan. · Kipu 3.3 (piloto)</p></div></Modal>
}
