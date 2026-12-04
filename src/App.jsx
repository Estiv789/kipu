import React, { useEffect, useState } from 'react'
import templates from './data/templates.json'
import { createId } from './services/storage.js'
import {useLedger} from './hooks/useLedger.js'
import Account from './components/Account.jsx'
import ShareSpace from './components/ShareSpace.jsx'
import { calculateBalance } from './domain/balance.js'
import { money } from './domain/money.js'
import { useInstall } from './hooks/useInstall.js'
import Icon from './components/Icon.jsx'
import Modal from './components/Modal.jsx'
import CreateSpace from './components/CreateSpace.jsx'
import {BalanceDeck,QuickActions,ActionDock} from './plus/Dashboard.jsx'
import QuickEntry from './plus/QuickEntry.jsx'
import {Tools,Reminders,Goals,ToolAlerts} from './plus/Tools.jsx'
import {usePreferences,useTheme} from './plus/usePreferences.js'
import MovementList from './components/MovementList.jsx'
import MovementEditor from './components/MovementEditor.jsx'
import Composer from './components/Composer.jsx'
import {usePlan} from './release3/usePlan.js'
import {guardCreation,usage} from './release3/logic.js'
import Plans from './release3/Plans.jsx'
import Scan from './release3/Scan.jsx'
import Reports from './release3/Reports.jsx'
import KipuLogo from './next/KipuLogo.jsx'
import {Insights,WelcomeTools} from './next/Insights.jsx'
import {DailyClose,Projection,RubroCard,Collections,Quotes,Vault,Executive} from './next/Workflows.jsx'
import {movementReferences} from './next/receiptAudit.js'
import {guardBatch} from './next/logic.js'
import {saveReceipt,removeReceipt,receiptKeys} from './next/receipts.js'

function describeRow(row){if(!row)return 'No existe';if(row.deleted_at)return 'Eliminado';if(row.amount_cents!=null)return `${row.description} · ${money(Number(row.amount_cents))} · ${row.type==='income'?'Ingreso':'Gasto'} · ${row.status==='pending'?'Pendiente':'Confirmado'} · ${row.category}`;return `${row.name} · ${money(Number(row.initial_cents))}`}
export default function App({user}) {
  const ledger=useLedger(user)
  const {state,commit}=ledger
  const entitlement=usePlan(user)
  const pro=entitlement.plan.plan==='pro'
  useEffect(()=>{const link=document.querySelector('link[rel="icon"]');if(link)link.href=pro?'/icons/kipu-pro.png':'/icons/icon-192.png';return()=>{if(link)link.href='/icons/icon-192.png'}},[pro])
  const counts=usage(ledger,entitlement.plan)
  const [prefs,savePrefs]=usePreferences(user)
  const demo=Boolean(prefs.demoPro),toolsPro=pro||demo
  const [theme,toggleTheme]=useTheme()
  const [receiptIds,setReceiptIds]=useState([])
  const [receiptFocus,setReceiptFocus]=useState(null)
  const [quick,setQuick]=useState(null)
  const [pendingView,setPendingView]=useState(0)
  const [error,setError]=useState('')
  const [modal, setModal] = useState(null)
  const [createTemplate,setCreateTemplate]=useState('commerce')
  function startSpace(id='commerce'){setCreateTemplate(id);setModal('create')}
  useEffect(()=>{receiptKeys(user?.id).then(setReceiptIds).catch(()=>{})},[user?.id,modal])
  const [editing, setEditing] = useState(null)
  const [notice, setNotice] = useState('')
  const [online, setOnline] = useState(navigator.onLine)
  const install = useInstall()
  const active = state.spaces.find(s => s.id === state.activeId)
  const template = active && templates.find(t => t.id === active.templateId)
  useEffect(() => {
    const connection = () => setOnline(navigator.onLine)
    window.addEventListener('online',connection);window.addEventListener('offline',connection)
    return () => {window.removeEventListener('online',connection);window.removeEventListener('offline',connection)}
  },[])
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 2500); return () => clearTimeout(timer) }, [notice])
  async function safe(fn) {try {await fn();setError('')} catch(e) {setError(e.message)}}
  async function updateSpace(fn,kind) {
    await commit((s,rawLedger) => {
      if(kind)guardCreation(kind,rawLedger,entitlement.plan)
      if (!s.spaces.some(x => x.id === active.id)) throw new Error('Este espacio ya no está disponible.')
      return {...s, spaces:s.spaces.map(x => x.id === active.id ? fn(x) : x)}
    })
  }
  async function create(data,explicitId) {
    const space = {...data, id:explicitId||createId(), createdAt:new Date().toISOString(), movements:[]}
    await commit((s,rawLedger) => {if(explicitId&&s.spaces.some(x=>x.id===explicitId))return {...s,activeId:explicitId};guardCreation('space',rawLedger,entitlement.plan);return {...s, activeId:space.id, spaces:[space,...s.spaces]}}); setModal(null); setNotice('Espacio creado');return space.id
  }
  async function convert(q,total){await create({name:('Obra · '+q.client.trim()).slice(0,180),templateId:'service',initialCents:0,plannedCents:total},'quote-'+q.id)}
  async function addBatch(items){const records=items.map(data=>({...data,id:createId(),createdAt:new Date().toISOString()}));await commit((s,l)=>{guardBatch(l,entitlement.plan,records.length);if(!s.spaces.some(x=>x.id===active?.id))throw Error('Este espacio ya no está disponible.');return {...s,spaces:s.spaces.map(x=>x.id===active.id?{...x,movements:[...records,...x.movements]}:x)}});setNotice(`${records.length} movimiento${records.length===1?'':'s'} guardado${records.length===1?'':'s'}`)}
  async function settle(m){await updateSpace(s=>({...s,movements:s.movements.map(x=>x.id===m.id&&x.status==='pending'?{...x,status:'paid',settledAt:new Date().toISOString()}:x)}));setNotice(m.type==='income'?'Cobro confirmado':'Pago confirmado')}
  async function addScanned(data,file,metadata){if(!toolsPro)throw Error('Activa Pro o el modo demo.');const id=createId();if(file)await saveReceipt(user?.id,id,file,metadata);try{await add(data,id,metadata)}catch(e){if(file)await removeReceipt(user?.id,id).catch(()=>{});throw e}}
  async function add(data, occurrenceId, metadata) {
    const id=occurrenceId||createId()
    await commit((s,rawLedger)=>{
      if(occurrenceId&&rawLedger.rows[`kipu_movements:${id}`])return s
      if(metadata?.confirmed?.operation&&movementReferences(s.spaces).some(r=>r.source.toLowerCase()===metadata.confirmed.source.toLowerCase()&&r.operation.replace(/[^a-zA-Z0-9]/g,'').toUpperCase()===metadata.confirmed.operation.replace(/[^a-zA-Z0-9]/g,'').toUpperCase()))throw Error('Ya existe un movimiento con ese número de operación y entidad.');
      guardCreation('movement',rawLedger,entitlement.plan)
      if(!s.spaces.some(x=>x.id===active?.id))throw Error('Este espacio ya no está disponible.')
      return {...s,spaces:s.spaces.map(x=>x.id===active.id?{...x,movements:[{...data,id,createdAt:new Date().toISOString()},...x.movements]}:x)}
    });setNotice('Movimiento guardado')
  }
  async function edit(m) {await updateSpace(s => ({...s,movements:s.movements.map(x => x.id === m.id ? {...m,settledAt:m.status==='pending'?null:x.status==='pending'?new Date().toISOString():m.settledAt} : x)}));setEditing(null);setNotice('Movimiento actualizado')}
  async function remove() {await updateSpace(s => ({...s,movements:s.movements.filter(x => x.id !== editing.id)}));await removeReceipt(user?.id,editing.id).catch(()=>{});setEditing(null);setNotice('Movimiento eliminado')}
  function select(id) {setPendingView(0);safe(async () => {await commit(s => ({...s,activeId:id}));setModal(null);window.scrollTo(0,0)})}
  async function installApp() {if (!await install.install()) setModal('install')}
  function openTool(id){if(id==='vault')setReceiptFocus(null);setModal(['scan','consolidated','recurring','goals','quote','projection','vault','crm'].includes(id)&&!toolsPro?'plans':id)}
  if(!ledger.ready)return <main className="home"><KipuLogo word size={48} pro={pro}/><p role="status">{ledger.error||'Abriendo tus cuentas…'}</p><button className="secondary w-full" onClick={()=>location.reload()}>Volver a intentar</button><p className="r3-muted">No borres los datos de Kipu. Si no abre, cierra sus otras ventanas y vuelve a entrar.</p></main>
  return <div className={`app-shell ${active ? 'has-composer' : ''}`}>
    <header className="topbar"><button className="brand-button" aria-label="Inicio de Kipu" onClick={()=>active?select(null):setModal('spaces')}><KipuLogo word pro={pro} size={48}/></button><div className="flex items-center gap-1"><button className="icon-button" aria-label={theme==='dark'?'Activar tema claro':'Activar tema oscuro'} onClick={toggleTheme}><Icon name={theme==='dark'?'sun':'moon'}/></button><button className="icon-button" aria-label="Mi cuenta" onClick={()=>setModal('account')}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg></button><button className="icon-button" aria-label="Configuración" onClick={()=>setModal('settings')}><Icon name="more"/></button></div></header>
    {!online&&!active&&<div className="offline-banner"><Icon name="offline" size={16}/> Offline</div>}
    {user&&(ledger.pending>0||ledger.syncError||Object.keys(ledger.conflicts).length>0)&&<button className="tool-alert" onClick={()=>setModal('sync')}>{ledger.syncError||Object.keys(ledger.conflicts).length?'Revisar sincronización':ledger.syncing?'Sincronizando…':ledger.pending?`${ledger.pending} cambios por sincronizar`:ledger.lastSync?'Sincronización al día':'Consultar sincronización'} <Icon name="chevron" size={16}/></button>}
    <div className="plan-line"><button onClick={()=>setModal('plans')} className={pro?'pro-pill':'free-pill'}>{pro?'Kipu Pro':demo?'Demo Pro':'Kipu Gratis'} <Icon name="chevron" size={14}/></button><span>{pro?`${counts.monthlyMovements} registros`:`${counts.monthlyMovements}/30 este mes`}</span></div>
    {error && <div role="alert" className="global-error">{error}<button type="button" className="icon-button shrink-0" aria-label="Cerrar aviso" onClick={() => setError('')}><Icon name="close" size={18}/></button></div>}
    {active ? <><main className="workspace"><div className="overview"><div className="sticky-panel"><div className="space-head-wrap"><button className="space-heading" onClick={()=>setModal('spaces')}><span className="tile-icon"><Icon name={template.icon}/></span><span className="flex-1 min-w-0 text-left"><span className="block text-xs text-slate-600">{template.name}</span><span className="block truncate font-bold text-lg">{active.name}</span></span><Icon name="down" size={20}/></button><button className="cloud-dot-button" aria-label={online?'Estado de conexión':'Offline'} title={ledger.pending?'Cambios pendientes':ledger.syncError?'Revisar sincronización':online?'Con conexión':'Offline'} onClick={()=>setModal(user?'sync':'account')}><i className={online?'cloud-dot':'cloud-dot waiting'}/>{!online&&<small>Offline</small>}</button></div><BalanceDeck key={active.id} space={active} onPending={()=>{setPendingView(v=>v+1);document.getElementById('movements')?.scrollIntoView({behavior:'smooth'})}}/></div><button className="daily-close" onClick={()=>setModal('daily')}><Icon name="sun"/><span><strong>Cerrar el día</strong><small>Mira cómo te fue hoy</small></span><Icon name="chevron"/></button><ActionDock onOpen={openTool}/><RubroCard space={active} onOpen={openTool}/>{active.movements.length>0&&<QuickActions template={template} onQuick={d=>{setQuick(d);setModal('quick')}} onScan={()=>openTool('scan')}/>} {toolsPro&&<ToolAlerts space={active} prefs={prefs} onOpen={openTool}/>}</div>
      <MovementList key={active.id} movements={active.movements} space={active} pendingView={pendingView} onEdit={setEditing} onSettle={m=>safe(()=>settle(m))} receiptIds={receiptIds} onReceipt={m=>{setReceiptFocus(m.id);setModal('vault')}} template={template} onQuick={d=>{setQuick(d);setModal('quick')}} onScan={()=>openTool('scan')}/>
      <aside className="desktop-insights"><Insights spaces={[active]} compact/></aside></main><Composer key={active.id} template={template} onAdd={addBatch}/>
    </> : <main className="home home-dashboard"><div className="home-intro"><div className="hero"><span className="hero-kicker"><span className="status-dot"/> TUS CUENTAS, EN ORDEN</span><h1>Tu dinero, claro.<br/>Tu día, en orden.</h1><p>Registra, revisa y toma decisiones sin perder tiempo.</p><button type="button" className="hero-button" onClick={() => startSpace()}><Icon name="plus"/> Crear espacio</button><div className="hero-decoration" aria-hidden="true"><KipuLogo size={190} pro={pro}/></div></div><WelcomeTools pro={pro} hasSpaces={state.spaces.length>0} onCreate={id=>startSpace(id==='trade'?'commerce':id)} onAccount={()=>setModal('account')} onPlans={()=>setModal('plans')} onScan={()=>{if(!toolsPro)setModal('plans');else if(!state.spaces.length)startSpace();else setModal('scan-space')}}/></div><div className="home-data"><Insights spaces={state.spaces}/>
      <button className="secondary w-full mt-4" onClick={()=>openTool('consolidated')}>Vista de todos mis espacios {pro?'':'· Pro'}</button><div className="flex items-center justify-between mt-7 mb-3"><h2 className="text-lg font-bold">Mis espacios</h2><span className="text-sm text-slate-600">{state.spaces.length} {state.spaces.length === 1 ? 'espacio' : 'espacios'}</span></div>
      {state.spaces.length ? <div className="grid gap-2">{state.spaces.map(s => {const t=templates.find(t => t.id===s.templateId);return <button type="button" className="space-card" key={s.id} onClick={() => select(s.id)}><span className="tile-icon"><Icon name={t.icon}/></span><span className="flex-1 min-w-0 text-left"><strong className="block truncate">{s.name}</strong><span className="text-xs text-slate-600">{t.name}</span></span><span className="text-right"><span className="block text-xs text-slate-600">Saldo</span><strong className="block text-pine text-sm">{money(calculateBalance(s).available)}</strong></span><Icon name="chevron" size={17}/></button>})}</div> : <div className="home-empty"><span className="tile-icon"><Icon name="wallet" size={24}/></span><div><strong>Tu negocio, tu espacio</strong><p className="text-sm text-slate-600 mt-1">Crea tu primera caja, obra o actividad para empezar a registrar.</p></div></div>}
      <div className="home-note"><Icon name="info" size={19}/><p>Tus cuentas se guardan en este dispositivo. Inicia sesión para respaldarlas y compartir enlaces. Evita borrar los datos del navegador.</p></div></div>
    </main>}
    {notice && <div className={`toast ${active ? 'above-composer' : ''}`} role="status"><Icon name="check" size={18}/>{notice}</div>}
    {modal === 'create' && <CreateSpace initialTemplate={createTemplate} onCreate={create} onClose={() => setModal(null)}/>}
    {modal === 'spaces' && <Modal title="Mis espacios" onClose={() => setModal(null)}><div className="space-y-2">{state.spaces.map(s => <button type="button" key={s.id} className={`space-card ${s.id === active?.id ? 'selected' : ''}`} onClick={() => select(s.id)}><span className="tile-icon"><Icon name={templates.find(t => t.id === s.templateId).icon}/></span><span className="flex-1 text-left min-w-0"><strong className="block truncate">{s.name}</strong><span className="text-xs text-slate-600">{money(calculateBalance(s).available)} disponible</span></span><Icon name={s.id === active?.id ? 'check' : 'chevron'}/></button>)}<button className="primary w-full" type="button" onClick={() => startSpace()}><Icon name="plus"/> Crear espacio</button>{active && <button className="secondary w-full" type="button" onClick={() => select(null)}><Icon name="back"/> Ir al inicio</button>}</div></Modal>}
    {modal === 'install' && <Modal title="Instalar Kipu" onClose={() => setModal(null)}><p className="text-sm text-slate-700 leading-relaxed">Abre Kipu en Chrome desde una dirección HTTPS. Pulsa el menú de tres puntos y elige «Instalar aplicación» o «Agregar a la pantalla principal». Si no aparece, espera a que termine de cargar y vuelve a abrir el menú.</p><button type="button" className="primary w-full mt-4" onClick={() => setModal(null)}>Entendido</button></Modal>}
    {modal==='settings'&&<Modal title="Configuración" onClose={()=>setModal(null)}><div className="r3-stack"><button className="secondary w-full" onClick={toggleTheme}>{theme==='dark'?'Tema claro':'Tema oscuro'}</button><button className="secondary w-full" onClick={()=>setModal('spaces')}>Mis espacios</button><button className="secondary w-full" onClick={()=>setModal(user?'sync':'account')}>{user?'Estado de sincronización':'Guardar en la nube'}</button><button className="secondary w-full" onClick={()=>setModal('tools')}>Herramientas</button><button className="secondary w-full" onClick={()=>setModal('plans')}>Mi plan</button>{!install.installed&&<button className="secondary w-full" onClick={installApp}>Instalar Kipu</button>}<label className="next-toggle"><span><strong>Activar modo demo Pro</strong><small>Prueba herramientas locales. No cambia tu suscripción ni habilita enlaces privados reales.</small></span><input type="checkbox" role="switch" checked={demo} onChange={e=>{const value=e.target.checked;safe(()=>savePrefs(p=>({...p,demoPro:value})))}}/></label><p className="r3-muted">Kipu 3.3 · Piloto</p></div></Modal>}
    {modal==='quick'&&active&&quick&&<QuickEntry draft={quick} template={template} onAdd={add} onClose={()=>setModal(null)}/>}
    {modal==='tools'&&<Tools active={active} pro={toolsPro} onOpen={openTool} onClose={()=>setModal(null)}/>}
    {modal==='consolidated'&&toolsPro&&<Executive spaces={state.spaces} logo={prefs.logos[active?.id]||Object.values(prefs.logos)[0]} onClose={()=>setModal(null)}/>}
    {modal==='daily'&&active&&<DailyClose space={active} onClose={()=>setModal(null)}/>}
    {modal==='projection'&&active&&toolsPro&&<Projection space={active} onGoals={()=>setModal('goals')} onClose={()=>setModal(null)}/>}
    {(modal==='dues'||modal==='crm')&&active&&<Collections space={active} pro={toolsPro} prefs={prefs} save={savePrefs} onAdd={add} onSettle={settle} onClose={()=>setModal(null)}/>}
    {modal==='quote'&&toolsPro&&<Quotes prefs={prefs} save={savePrefs} spaces={state.spaces} logo={prefs.logos[active?.id]||''} onConvert={convert} onClose={()=>setModal(null)}/>}
    {modal==='vault'&&(toolsPro||receiptFocus)&&<Vault initialSelected={receiptFocus} owner={user?.id} spaces={state.spaces} onClose={()=>setModal(null)}/>}
    {modal==='recurring'&&active&&toolsPro&&<Reminders space={active} template={template} prefs={prefs} save={savePrefs} onAdd={add} onClose={()=>setModal(null)}/>}
    {modal==='goals'&&active&&toolsPro&&<Goals space={active} template={template} prefs={prefs} save={savePrefs} onClose={()=>setModal(null)}/>}
    {modal==='plans'&&<Plans entitlement={entitlement} demo={demo} counts={counts} user={user} onAccount={()=>setModal('account')} onClose={()=>setModal(null)}/>}
    {modal==='scan-space'&&<Modal title="¿En qué espacio registrarás?" onClose={()=>setModal(null)}><div className="r3-stack">{state.spaces.map(s=><button className="secondary w-full" key={s.id} onClick={()=>safe(async()=>{await commit(x=>({...x,activeId:s.id}));setModal('scan')})}>{s.name}<Icon name="chevron" size={16}/></button>)}</div></Modal>}
    {modal==='scan'&&active&&toolsPro&&<Scan template={template} spaces={state.spaces} owner={user?.id} onAdd={addScanned} onClose={()=>setModal(null)}/>}
    {modal==='reports'&&active&&<Reports logo={prefs.logos[active.id]||''} onLogo={logo=>savePrefs(p=>({...p,logos:{...p.logos,[active.id]:logo}}))} space={active} canExport={toolsPro} onPlans={()=>setModal('plans')} onClose={()=>setModal(null)}/>}
    {modal==='account'&&<Account user={user} ledger={ledger} onClose={()=>setModal(null)}/>}
    {modal==='share'&&active&&<ShareSpace pro={pro} demo={demo} categories={template.categories} space={active} user={user} ledger={ledger} onClose={()=>setModal(null)}/>}
    {modal==='sync'&&<Modal title="Sincronización" onClose={()=>setModal(null)}><div className="space-y-3"><p>{ledger.pending} cambios por sincronizar.</p>{ledger.lastSync&&<p className="r3-muted">Última consulta: {ledger.lastSync.toLocaleTimeString('es-PE')}</p>}{ledger.syncError&&<p className="error-text">{ledger.syncError}</p>}<button className="primary w-full" disabled={ledger.syncing||!online} onClick={()=>safe(()=>ledger.sync())}>Sincronizar ahora</button>{Object.entries(ledger.conflicts).map(([k,c])=><div key={k} className="border rounded-xl p-3 space-y-2"><p className="font-bold break-words">{ledger.rows[k]?.row.description||ledger.rows[k]?.row.name||'Registro'}</p><p className="text-sm">Este registro cambió en otro dispositivo. Elige qué versión conservar.</p><p className="text-xs break-words">Local: {describeRow(ledger.rows[k]?.row)}</p><p className="text-xs break-words">Nube: {describeRow(c.remote)}</p><button className="secondary w-full" onClick={()=>safe(()=>ledger.resolve(k,true))}>Conservar mi cambio local</button><button className="secondary w-full" onClick={()=>{if(confirm('¿Descartar el cambio local de este registro?'))safe(()=>ledger.resolve(k,false))}}>Usar versión de la nube</button></div>)}</div></Modal>}
    {editing && active && <MovementEditor key={editing.id} movement={editing} template={template} onSave={edit} onDelete={remove} onClose={() => setEditing(null)}/>}
  </div>
}
