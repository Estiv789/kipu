import React, { useState } from 'react'
import templates from '../data/templates.json'
import { parseMoney } from '../domain/money.js'
import Icon from './Icon.jsx'
import Modal from './Modal.jsx'
export default function CreateSpace({ onCreate, onClose, initialTemplate='commerce' }) {
  const [templateId, setTemplateId] = useState(initialTemplate)
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const [saving,setSaving]=useState(false)
  async function submit(event) {
    event.preventDefault(); if(saving)return;setSaving(true)
    try {
      if (!name.trim()) throw new Error('Escribe un nombre para tu espacio.')
      await onCreate({ name: name.trim(), templateId, initialCents: parseMoney(amount.trim() || '0', true) })
    } catch (e) { setError(e.message) } finally {setSaving(false)}
  }
  return <Modal title="Crear espacio" onClose={onClose}>
    <form onSubmit={submit} className="space-y-4">
      <fieldset><legend className="field-label">¿Qué quieres organizar?</legend><div className="grid gap-2 mt-2">{templates.map(t => <label key={t.id} className={`template-option ${templateId === t.id ? 'selected' : ''}`}>
        <input type="radio" name="template" value={t.id} checked={templateId === t.id} onChange={() => setTemplateId(t.id)} className="sr-only"/>
        <span className="tile-icon"><Icon name={t.icon}/></span><span className="flex-1 min-w-0"><span className="block font-bold text-sm">{t.name}</span><span className="block text-xs text-slate-600">{t.description}</span></span><span className="radio-dot" aria-hidden="true">{templateId === t.id && <Icon name="check" size={14}/>}</span>
      </label>)}</div></fieldset>
      <label className="block"><span className="field-label">Nombre del espacio</span><input className="field" value={name} onChange={e => setName(e.target.value)} maxLength={60} placeholder="Ej. Mi tienda, obra de Juan" required/></label>
      <label className="block"><span className="field-label">Monto inicial / presupuesto</span><div className="money-field"><span>S/</span><input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" maxLength={16}/></div><span className="field-help">Dinero con el que empiezas. Puedes comenzar en cero.</span></label>
      {error && <p role="alert" className="error-text">{error}</p>}
      <button className="primary w-full" type="submit" disabled={saving}><Icon name="plus"/> Crear espacio</button>
    </form>
  </Modal>
}
