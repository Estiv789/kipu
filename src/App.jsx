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
import BalancePanel from './components/BalancePanel.jsx'
import MovementList from './components/MovementList.jsx'
import MovementEditor from './components/MovementEditor.jsx'
import Composer from './components/Composer.jsx'

function describeRow(row){if(!row)return 'No existe';if(row.deleted_at)return 'Eliminado';if(row.amount_cents!=null)return `${row.description} · ${money(Number(row.amount_cents))} · ${row.type==='income'?'Ingreso':'Gasto'} · ${row.status==='pending'?'Pendiente':'Confirmado'} · ${row.category}`;return `${row.name} · ${money(Number(row.initial_cents))}`}
export default function App({user}) {
  const ledger=useLedger(user)
  const {state,commit}=ledger
  const [error,setError]=useState('')
  const [modal, setModal] = useState(null)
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
  async function updateSpace(fn) {
    await commit(s => {
      if (!s.spaces.some(x => x.id === active.id)) throw new Error('Este espacio ya no está disponible.')
      return {...s, spaces:s.spaces.map(x => x.id === active.id ? fn(x) : x)}
    })
  }
  async function create(data) {
    const space = {...data, id:createId(), createdAt:new Date().toISOString(), movements:[]}
    await commit(s => ({...s, activeId:space.id, spaces:[space,...s.spaces]})); setModal(null); setNotice('Espacio creado')
  }
  async function add(data) {await updateSpace(s => ({...s,movements:[{...data,id:createId(),createdAt:new Date().toISOString()},...s.movements]}));setNotice('Movimiento guardado')}
  async function edit(m) {await updateSpace(s => ({...s,movements:s.movements.map(x => x.id === m.id ? m : x)}));setEditing(null);setNotice('Movimiento actualizado')}
  async function remove() {await updateSpace(s => ({...s,movements:s.movements.filter(x => x.id !== editing.id)}));setEditing(null);setNotice('Movimiento eliminado')}
  function select(id) {safe(async () => {await commit(s => ({...s,activeId:id}));setModal(null);window.scrollTo(0,0)})}
  async function installApp() {if (!await install.install()) setModal('install')}
  if(!ledger.ready)return <main className="home"><p role="status">{ledger.error||'Abriendo tus cuentas…'}</p>{ledger.error&&<button className="secondary w-full" onClick={()=>location.reload()}>Volver a intentar</button>}</main>
  return <div className={`app-shell ${active ? 'has-composer' : ''}`}>
    <header className="topbar"><div className="flex items-center gap-2"><button className="brand-button" type="button" aria-label="Mis espacios" onClick={() => active ? select(null) : setModal('spaces')}><span className="brand-mark"><Icon name="logo" size={24}/></span><span className="brand-word">kipu<span>.</span></span></button></div><div className="flex items-center gap-1">{!online && <span className="offline-label"><Icon name="offline" size={16}/> Sin internet</span>}{!install.installed && <button className="icon-button" type="button" aria-label="Instalar Kipu" title="Instalar Kipu" onClick={installApp}><Icon name="download" size={21}/></button>}<button type="button" className="icon-button" aria-label="Mi cuenta" title="Mi cuenta" onClick={()=>setModal('account')}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg></button><button type="button" className="icon-button" aria-label="Ver espacios" title="Mis espacios" onClick={() => setModal('spaces')}><Icon name="more"/></button></div></header>
    <div className="sync-strip"><span>{!user?'En este dispositivo':!online?'Sin internet · cambios guardados':ledger.syncing?'Sincronizando…':Object.keys(ledger.conflicts).length?'Conflictos por resolver':ledger.syncError?'Error de sincronización':ledger.pending?`${ledger.pending} cambios pendientes`:ledger.lastSync?'Al día con la nube':'Esperando primera sincronización'}</span>{user?<button type="button" onClick={()=>setModal('sync')}>Ver estado</button>:<button type="button" onClick={()=>setModal('account')}>Guardar en la nube</button>}</div>
    {error && <div role="alert" className="global-error">{error}<button type="button" className="icon-button shrink-0" aria-label="Cerrar aviso" onClick={() => setError('')}><Icon name="close" size={18}/></button></div>}
    {active ? <><div className="sticky-panel"><button className="space-heading" type="button" onClick={() => setModal('spaces')}><span className="tile-icon"><Icon name={template.icon}/></span><span className="flex-1 min-w-0 text-left"><span className="block text-xs text-slate-600">{template.name}</span><span className="block truncate font-bold text-lg">{active.name}</span></span><Icon name="down" size={20}/></button><BalancePanel space={active}/></div><div className="px-4 pt-3"><button type="button" className="secondary w-full" onClick={()=>setModal('share')}>Compartir balance</button></div>
      <MovementList key={active.id} movements={active.movements} onEdit={setEditing} onSettle={m => safe(async () => {await updateSpace(s => ({...s,movements:s.movements.map(x => x.id === m.id ? {...x,status:'paid'} : x)}));setNotice(m.type === 'income' ? 'Cobro confirmado' : 'Pago confirmado')})}/>
      <Composer key={active.id} template={template} onAdd={add}/>
    </> : <main className="home"><div className="hero"><span className="hero-kicker"><span className="status-dot"/> TUS CUENTAS, EN ORDEN</span><h1>Todo lo que entra.<br/>Todo lo que sale.</h1><p>Controla tu dinero sin cuadernos ni fórmulas. Un movimiento a la vez.</p><button type="button" className="hero-button" onClick={() => setModal('create')}><Icon name="plus"/> Crear espacio</button><div className="hero-decoration" aria-hidden="true"><Icon name="logo" size={155}/></div></div>
      <div className="flex items-center justify-between mt-7 mb-3"><h2 className="text-lg font-bold">Mis espacios</h2><span className="text-sm text-slate-600">{state.spaces.length} {state.spaces.length === 1 ? 'espacio' : 'espacios'}</span></div>
      {state.spaces.length ? <div className="grid gap-2">{state.spaces.map(s => {const t=templates.find(t => t.id===s.templateId);return <button type="button" className="space-card" key={s.id} onClick={() => select(s.id)}><span className="tile-icon"><Icon name={t.icon}/></span><span className="flex-1 min-w-0 text-left"><strong className="block truncate">{s.name}</strong><span className="text-xs text-slate-600">{t.name}</span></span><span className="text-right"><span className="block text-xs text-slate-600">Saldo</span><strong className="block text-pine text-sm">{money(calculateBalance(s).available)}</strong></span><Icon name="chevron" size={17}/></button>})}</div> : <div className="home-empty"><span className="tile-icon"><Icon name="wallet" size={24}/></span><div><strong>Tu negocio, tu espacio</strong><p className="text-sm text-slate-600 mt-1">Crea tu primera caja, obra o actividad para empezar a registrar.</p></div></div>}
      <div className="home-note"><Icon name="info" size={19}/><p>Tus cuentas se guardan en este dispositivo. Inicia sesión para respaldarlas y compartir enlaces. Evita borrar los datos del navegador.</p></div>
    </main>}
    {notice && <div className={`toast ${active ? 'above-composer' : ''}`} role="status"><Icon name="check" size={18}/>{notice}</div>}
    {modal === 'create' && <CreateSpace onCreate={create} onClose={() => setModal(null)}/>}
    {modal === 'spaces' && <Modal title="Mis espacios" onClose={() => setModal(null)}><div className="space-y-2">{state.spaces.map(s => <button type="button" key={s.id} className={`space-card ${s.id === active?.id ? 'selected' : ''}`} onClick={() => select(s.id)}><span className="tile-icon"><Icon name={templates.find(t => t.id === s.templateId).icon}/></span><span className="flex-1 text-left min-w-0"><strong className="block truncate">{s.name}</strong><span className="text-xs text-slate-600">{money(calculateBalance(s).available)} disponible</span></span><Icon name={s.id === active?.id ? 'check' : 'chevron'}/></button>)}<button className="primary w-full" type="button" onClick={() => setModal('create')}><Icon name="plus"/> Crear espacio</button>{active && <button className="secondary w-full" type="button" onClick={() => select(null)}><Icon name="back"/> Ir al inicio</button>}</div></Modal>}
    {modal === 'install' && <Modal title="Instalar Kipu" onClose={() => setModal(null)}><p className="text-sm text-slate-700 leading-relaxed">Abre Kipu en Chrome desde una dirección HTTPS. Pulsa el menú de tres puntos y elige «Instalar aplicación» o «Agregar a la pantalla principal». Si no aparece, espera a que termine de cargar y vuelve a abrir el menú.</p><button type="button" className="primary w-full mt-4" onClick={() => setModal(null)}>Entendido</button></Modal>}
    {modal==='account'&&<Account user={user} ledger={ledger} onClose={()=>setModal(null)}/>}
    {modal==='share'&&active&&<ShareSpace space={active} user={user} ledger={ledger} onClose={()=>setModal(null)}/>}
    {modal==='sync'&&<Modal title="Sincronización" onClose={()=>setModal(null)}><div className="space-y-3"><p>{ledger.pending} cambios por sincronizar.</p>{ledger.syncError&&<p className="error-text">{ledger.syncError}</p>}<button className="primary w-full" disabled={ledger.syncing||!online} onClick={()=>safe(()=>ledger.sync())}>Sincronizar ahora</button>{Object.entries(ledger.conflicts).map(([k,c])=><div key={k} className="border rounded-xl p-3 space-y-2"><p className="font-bold break-words">{ledger.rows[k]?.row.description||ledger.rows[k]?.row.name||'Registro'}</p><p className="text-sm">Este registro cambió en otro dispositivo. Elige qué versión conservar.</p><p className="text-xs break-words">Local: {describeRow(ledger.rows[k]?.row)}</p><p className="text-xs break-words">Nube: {describeRow(c.remote)}</p><button className="secondary w-full" onClick={()=>safe(()=>ledger.resolve(k,true))}>Conservar mi cambio local</button><button className="secondary w-full" onClick={()=>{if(confirm('¿Descartar el cambio local de este registro?'))safe(()=>ledger.resolve(k,false))}}>Usar versión de la nube</button></div>)}</div></Modal>}
    {editing && active && <MovementEditor key={editing.id} movement={editing} template={template} onSave={edit} onDelete={remove} onClose={() => setEditing(null)}/>}
  </div>
}
