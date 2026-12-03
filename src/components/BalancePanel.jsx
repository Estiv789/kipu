import React from 'react'
import { calculateBalance } from '../domain/balance.js'
import { money } from '../domain/money.js'
import Icon from './Icon.jsx'
export default function BalancePanel({ space }) {
  const b = calculateBalance(space)
  const percent = Number.isFinite(b.ratio) ? Math.floor(b.ratio * 100 + 1e-10) : 100
  const barPercent = Math.min(100, Math.max(0, Number.isFinite(b.ratio) ? b.ratio * 100 : 100))
  const progressLabel = b.budget ? `${percent}%` : b.spent ? 'Sin presupuesto' : '0%'
  return <section aria-label="Resumen financiero" className="balance-panel">
    <div className="balance-main">
      <div className="flex items-center gap-2 text-emerald-100 text-xs font-semibold"><Icon name="wallet" size={17}/> SALDO DISPONIBLE</div>
      <div className="balance-amount" aria-live="polite">{money(b.available)}</div>
      <div className="text-xs text-emerald-100">Dinero inicial + ingresos − gastos</div>
      <div className="balance-stats"><div><span>Presupuesto / inicial</span><strong>{money(space.initialCents)}</strong></div><div><span>Ingresos cobrados</span><strong>{money(b.income)}</strong></div><div><span>Total gastado</span><strong>{money(b.spent)}</strong></div></div>
    </div>
    <div className="budget-meter">
      <div className="flex items-center justify-between gap-2 text-xs font-semibold"><span>{space.initialCents ? "Presupuesto utilizado" : "Ingresos utilizados"}</span><span className={b.alert === 'danger' ? 'text-red-700' : b.alert === 'warning' ? 'text-amber-800' : 'text-pine'}>{progressLabel}</span></div>
      <div className="track" role="progressbar" aria-label="Presupuesto utilizado" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(barPercent)} aria-valuetext={progressLabel}><div className={`fill ${b.alert}`} style={{width: `${barPercent}%`}}/></div>
      {b.alert !== 'none' && <div role="status" className={`budget-alert ${b.alert}`}><Icon name="alert" size={18}/><span>{b.alert === 'danger' ? (b.ratio > 1 ? 'Superaste tu presupuesto.' : 'Alcanzaste el límite de tu presupuesto.') : 'Ya utilizaste al menos el 80% de tu presupuesto.'}</span></div>}
      <div className="pending-summary"><div><span><Icon name="clock" size={15}/> Por cobrar</span><strong>{money(b.receivable)}</strong></div><div><span><Icon name="clock" size={15}/> Por pagar</span><strong>{money(b.payable)}</strong></div></div>
    </div>
  </section>
}
