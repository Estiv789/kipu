import React, { useState } from 'react'
import Icon from './Icon.jsx'
import { money } from '../domain/money.js'
const date = new Intl.DateTimeFormat('es-PE', {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
export default function MovementList({ movements, onEdit, onSettle }) {
  const [filter, setFilter] = useState('all')
  const items = movements.filter(m => filter === 'all' || (filter === 'pending' ? m.status === 'pending' : m.type === filter && m.status === 'paid'))
  return <section className="movement-section" aria-label="Movimientos"><div className="flex items-center justify-between mb-2"><h2 className="font-bold text-lg">Movimientos</h2><span className="text-xs text-slate-600">{movements.length} registros</span></div>
    <div className="filter-row" aria-label="Filtrar movimientos">{[['all','Todos'],['income','Ingresos'],['expense','Gastos'],['pending','Pendientes']].map(([v,l]) => <button type="button" key={v} aria-pressed={filter === v} className={filter === v ? 'active' : ''} onClick={() => setFilter(v)}>{l}</button>)}</div>
    {!items.length ? <div className="empty-movements"><span className="tile-icon mx-auto"><Icon name="list" size={26}/></span><h3 className="font-bold mt-3">{movements.length ? 'No hay registros de este tipo' : 'Tu primer movimiento empieza aquí'}</h3><p className="text-sm text-slate-600 mt-1">{movements.length ? 'Selecciona otro filtro para ver tus cuentas.' : 'Escribe o dicta un gasto, un ingreso o un fiado en la barra de abajo.'}</p></div> : <div className="movement-list">{items.map(m => <article key={m.id} className="movement-card">
      <button className="movement-row" type="button" onClick={() => onEdit(m)} aria-label={`Editar ${m.description}, ${money(m.amountCents)}`}>
        <span className={`movement-icon ${m.status === 'pending' ? 'pending' : m.type}`}><Icon name={m.status === 'pending' ? 'clock' : m.type === 'income' ? 'in' : 'out'}/></span>
        <span className="flex-1 min-w-0"><span className="movement-description">{m.description}</span><span className="movement-meta">{m.category} · {date.format(new Date(m.createdAt))}</span></span>
        <span className="text-right min-w-0"><strong className={`movement-amount ${m.status === 'pending' ? 'text-amber-800' : m.type === 'income' ? 'text-emerald-800' : 'text-ink'}`}>{m.type === 'income' ? '+' : '−'}{money(m.amountCents)}</strong><span className="block text-[11px] text-slate-500">{m.status === 'pending' ? 'Pendiente' : 'Editar'}</span></span>
      </button>
      {m.status === 'pending' && <button type="button" className="settle-button" onClick={() => onSettle(m)}><Icon name="check" size={17}/> {m.type === 'income' ? 'Marcar como cobrado' : 'Marcar como pagado'}</button>}
    </article>)}</div>}
  </section>
}
