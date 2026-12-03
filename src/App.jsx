import React, { useEffect, useRef, useState } from 'react'
import templates from './data/templates.json'
import { createId, readState, writeState, STORAGE_KEY, emptyState } from './services/storage.js'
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

export default function App() {
  const [loaded] = useState(() => { try {return {state: readState(), error: ''}} catch {return {state: emptyState(), error: 'No se pudieron leer tus cuentas. No se sobrescribirán los datos existentes. Revisa el almacenamiento del navegador y vuelve a cargar.'}} })
  const [state, setState] = useState(loaded.state)
  const current = useRef(loaded.state)
  const blocked = useRef(Boolean(loaded.error))
  const [error, setError] = useState(loaded.error)
  const [modal, setModal] = useState(null)
  const [editing, setEditing] = useState(null)
  const [notice, setNotice] = useState('')
  const [online, setOnline] = useState(navigator.onLine)
  const install = useInstall()
  const active = state.spaces.find(s => s.id === state.activeId)
  const template = active && templates.find(t => t.id === active.templateId)
  useEffect(() => {
    const connection = () => setOnline(navigator.onLine)
    const sync = e => {if (e.key === STORAGE_KEY || e.key === null) {try {const next = readState(); blocked.current = false; current.current = next; setState(next); setError(''); setEditing(null); setModal(null)} catch {blocked.current = true; setError('No se pudieron leer los datos de otra pestaña. Vuelve a cargar.')}}}
    window.addEventListener('online',connection);window.addEventListener('offline',connection);window.addEventListener('storage',sync)
    return () => {window.removeEventListener('online',connection);window.removeEventListener('offline',connection);window.removeEventListener('storage',sync)}
  },[])
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 2500); return () => clearTimeout(timer) }, [notice])
  function commit(transform) {
    if (blocked.current) throw new Error('El almacenamiento no está disponible. No se guardaron cambios.')
    const next = transform(current.current)
    try {writeState(next)} catch {throw new Error('No se pudo guardar. Libera espacio del navegador e inténtalo nuevamente.')}
    current.current = next; setState(next); setError('')
  }
  function safe(fn) {try {fn()} catch(e) {setError(e.message)}}
  function updateSpace(fn) {
    commit(s => {
      if (!s.spaces.some(x => x.id === active.id)) throw new Error('Este espacio ya no está disponible.')
      return {...s, spaces:s.spaces.map(x => x.id === active.id ? fn(x) : x)}
    })
  }
  function create(data) {
    const space = {...data, id:createId(), createdAt:new Date().toISOString(), movements:[]}
    commit(s => ({...s, activeId:space.id, spaces:[space,...s.spaces]})); setModal(null); setNotice('Espacio creado')
  }
  function add(data) {updateSpace(s => ({...s,movements:[{...data,id:createId(),createdAt:new Date().toISOString()},...s.movements]}));setNotice('Movimiento guardado')}
  function edit(m) {updateSpace(s => ({...s,movements:s.movements.map(x => x.id === m.id ? m : x)}));setEditing(null);setNotice('Movimiento actualizado')}
  function remove() {updateSpace(s => ({...s,movements:s.movements.filter(x => x.id !== editing.id)}));setEditing(null);setNotice('Movimiento eliminado')}
  function select(id) {safe(() => {commit(s => ({...s,activeId:id}));setModal(null);window.scrollTo(0,0)})}
  async function installApp() {if (!await install.install()) setModal('install')}
  return <div className={`app-shell ${active ? 'has-composer' : ''}`}>
    <header className="topbar"><div className="flex items-center gap-2"><button className="brand-button" type="button" aria-label="Mis espacios" onClick={() => active ? select(null) : setModal('spaces')}><span className="brand-mark"><Icon name="logo" size={24}/></span><span className="brand-word">kipu<span>.</span></span></button></div><div className="flex items-center gap-1">{!online && <span className="offline-label"><Icon name="offline" size={16}/> Sin internet</span>}{!install.installed && <button className="icon-button" type="button" aria-label="Instalar Kipu" title="Instalar Kipu" onClick={installApp}><Icon name="download" size={21}/></button>}<button type="button" className="icon-button" aria-label="Ver espacios" title="Mis espacios" onClick={() => setModal('spaces')}><Icon name="more"/></button></div></header>
    {error && <div role="alert" className="global-error">{error}<button type="button" className="icon-button shrink-0" aria-label="Cerrar aviso" onClick={() => setError('')}><Icon name="close" size={18}/></button></div>}
    {active ? <><div className="sticky-panel"><button className="space-heading" type="button" onClick={() => setModal('spaces')}><span className="tile-icon"><Icon name={template.icon}/></span><span className="flex-1 min-w-0 text-left"><span className="block text-xs text-slate-600">{template.name}</span><span className="block truncate font-bold text-lg">{active.name}</span></span><Icon name="down" size={20}/></button><BalancePanel space={active}/></div>
      <MovementList key={active.id} movements={active.movements} onEdit={setEditing} onSettle={m => safe(() => {updateSpace(s => ({...s,movements:s.movements.map(x => x.id === m.id ? {...x,status:'paid'} : x)}));setNotice(m.type === 'income' ? 'Cobro confirmado' : 'Pago confirmado')})}/>
      <Composer key={active.id} template={template} onAdd={add}/>
    </> : <main className="home"><div className="hero"><span className="hero-kicker"><span className="status-dot"/> TUS CUENTAS, EN ORDEN</span><h1>Todo lo que entra.<br/>Todo lo que sale.</h1><p>Controla tu dinero sin cuadernos ni fórmulas. Un movimiento a la vez.</p><button type="button" className="hero-button" onClick={() => setModal('create')}><Icon name="plus"/> Crear espacio</button><div className="hero-decoration" aria-hidden="true"><Icon name="logo" size={155}/></div></div>
      <div className="flex items-center justify-between mt-7 mb-3"><h2 className="text-lg font-bold">Mis espacios</h2><span className="text-sm text-slate-600">{state.spaces.length} {state.spaces.length === 1 ? 'espacio' : 'espacios'}</span></div>
      {state.spaces.length ? <div className="grid gap-2">{state.spaces.map(s => {const t=templates.find(t => t.id===s.templateId);return <button type="button" className="space-card" key={s.id} onClick={() => select(s.id)}><span className="tile-icon"><Icon name={t.icon}/></span><span className="flex-1 min-w-0 text-left"><strong className="block truncate">{s.name}</strong><span className="text-xs text-slate-600">{t.name}</span></span><span className="text-right"><span className="block text-xs text-slate-600">Saldo</span><strong className="block text-pine text-sm">{money(calculateBalance(s).available)}</strong></span><Icon name="chevron" size={17}/></button>})}</div> : <div className="home-empty"><span className="tile-icon"><Icon name="wallet" size={24}/></span><div><strong>Tu negocio, tu espacio</strong><p className="text-sm text-slate-600 mt-1">Crea tu primera caja, obra o actividad para empezar a registrar.</p></div></div>}
      <div className="home-note"><Icon name="info" size={19}/><p>Los datos se guardan en este dispositivo. No necesitas una cuenta. Evita borrar los datos del navegador.</p></div>
    </main>}
    {notice && <div className={`toast ${active ? 'above-composer' : ''}`} role="status"><Icon name="check" size={18}/>{notice}</div>}
    {modal === 'create' && <CreateSpace onCreate={create} onClose={() => setModal(null)}/>}
    {modal === 'spaces' && <Modal title="Mis espacios" onClose={() => setModal(null)}><div className="space-y-2">{state.spaces.map(s => <button type="button" key={s.id} className={`space-card ${s.id === active?.id ? 'selected' : ''}`} onClick={() => select(s.id)}><span className="tile-icon"><Icon name={templates.find(t => t.id === s.templateId).icon}/></span><span className="flex-1 text-left min-w-0"><strong className="block truncate">{s.name}</strong><span className="text-xs text-slate-600">{money(calculateBalance(s).available)} disponible</span></span><Icon name={s.id === active?.id ? 'check' : 'chevron'}/></button>)}<button className="primary w-full" type="button" onClick={() => setModal('create')}><Icon name="plus"/> Crear espacio</button>{active && <button className="secondary w-full" type="button" onClick={() => select(null)}><Icon name="back"/> Ir al inicio</button>}</div></Modal>}
    {modal === 'install' && <Modal title="Instalar Kipu" onClose={() => setModal(null)}><p className="text-sm text-slate-700 leading-relaxed">Abre Kipu en Chrome desde una dirección HTTPS. Pulsa el menú de tres puntos y elige «Instalar aplicación» o «Agregar a la pantalla principal». Si no aparece, espera a que termine de cargar y vuelve a abrir el menú.</p><button type="button" className="primary w-full mt-4" onClick={() => setModal(null)}>Entendido</button></Modal>}
    {editing && active && <MovementEditor key={editing.id} movement={editing} template={template} onSave={edit} onDelete={remove} onClose={() => setEditing(null)}/>}
  </div>
}
