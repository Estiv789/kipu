import React, { useState, useEffect } from 'react'
import {dateRange,reminderText} from '../plus/logic.js'
import Icon from './Icon.jsx'
import {QuickActions} from '../plus/Dashboard.jsx'
import {filterMovements,movementDate} from '../release3/logic.js'
import { money } from '../domain/money.js'
const date = new Intl.DateTimeFormat('es-PE', {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'America/Lima'})
export default function MovementList({ movements, space, pendingView, onEdit, onSettle, onReceipt, receiptIds=[], template, onQuick, onScan }) {
  const [filter, setFilter] = useState('all')
  const [query,setQuery]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[advanced,setAdvanced]=useState(false)
  const [preset,setPreset]=useState('all')
  useEffect(()=>{if(pendingView){setFilter('pending');setFrom('');setTo('');setQuery('');setPreset('all')}},[pendingView])
  function choose(p){const r=dateRange(p);setPreset(p);setFrom(r.from);setTo(r.to)}
  const items = filterMovements(movements,{query,from,to}).filter(m => filter === 'all' || (filter === 'pending' ? m.status === 'pending' : m.type === filter && m.status === 'paid'))
  return <section id="movements" className="movement-section" aria-label="Movimientos"><div className="flex items-center justify-between mb-2"><h2 className="font-bold text-lg">Movimientos</h2><span className="text-xs text-slate-600">{movements.length} registros</span></div>
    <div className="date-chips">{[['all','Todo'],['today','Hoy'],['week','Semana'],['month','Mes']].map(([p,l])=><button key={p} aria-pressed={preset===p} onClick={()=>choose(p)}>{l}</button>)}</div><div className="r3-search"><input className="field" aria-label="Buscar movimientos" placeholder="Buscar por nombre o categoría" value={query} onChange={e=>setQuery(e.target.value)}/><button type="button" className="secondary" aria-expanded={advanced} onClick={()=>setAdvanced(v=>!v)}>Fechas</button></div>{advanced&&<div className="r3-dates r3-filter-dates"><label><span className="field-label">Desde</span><input type="date" className="field" value={from} onChange={e=>{setFrom(e.target.value);setPreset('custom')}}/></label><label><span className="field-label">Hasta</span><input type="date" className="field" value={to} onChange={e=>{setTo(e.target.value);setPreset('custom')}}/></label><button type="button" className="secondary r3-share" onClick={()=>{choose('all');setQuery('')}}>Limpiar filtros</button></div>}<div className="filter-row" aria-label="Filtrar movimientos">{[['all','Todos'],['income','Ingresos'],['expense','Gastos'],['pending','Pendientes']].map(([v,l]) => <button type="button" key={v} aria-pressed={filter === v} className={filter === v ? 'active' : ''} onClick={() => setFilter(v)}>{l}</button>)}</div>
    {!items.length ? movements.length ? <div className="empty-movements"><h3 className="font-bold">No hay registros con estos filtros</h3><button className="secondary w-full mt-3" onClick={()=>{setFilter('all');choose('all');setQuery('')}}>Ver todos</button></div> : <div className="next-empty"><h3>Tu primer movimiento</h3><QuickActions template={template} onQuick={onQuick} onScan={onScan}/></div>: <div className="movement-list">{items.map(m => <article key={m.id} className="movement-card">
      <button className="movement-row" type="button" onClick={() => onEdit(m)} aria-label={`Editar ${m.description}, ${money(m.amountCents)}`}>
        <span className={`movement-icon ${m.status === 'pending' ? 'pending' : m.type}`}><Icon name={m.status === 'pending' ? 'clock' : m.type === 'income' ? 'in' : 'out'}/></span>
        <span className="flex-1 min-w-0"><span className="movement-description">{m.description}</span><span className="movement-meta">{m.category} · {date.format(new Date(movementDate(m)))}</span></span>
        <span className="text-right min-w-0"><strong className={`movement-amount ${m.status === 'pending' ? 'text-amber-800' : m.type === 'income' ? 'text-emerald-800' : 'text-ink'}`}>{m.type === 'income' ? '+' : '−'}{money(m.amountCents)}</strong><span className="block text-[11px] text-slate-500">{m.status === 'pending' ? 'Pendiente' : 'Editar'}</span></span>
      </button>
      {receiptIds.includes(m.id)&&<button className="settle-button" onClick={()=>onReceipt(m)}><Icon name="camera" size={17}/> Ver comprobante</button>}{m.status === 'pending' && <button type="button" className="settle-button" onClick={() => onSettle(m)}><Icon name="check" size={17}/> {m.type === 'income' ? 'Marcar como cobrado' : 'Marcar como pagado'}</button>}
    {m.status==='pending'&&m.type==='income'&&<a className="settle-button whatsapp-link" href={`https://wa.me/?text=${encodeURIComponent(reminderText(space,m))}`} target="_blank" rel="noopener noreferrer"><Icon name="share" size={17}/> Recordar por WhatsApp</a>}</article>)}</div>}
  </section>
}
