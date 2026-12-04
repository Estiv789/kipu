import React, { useState } from 'react'
import Modal from './Modal.jsx'
import Icon from './Icon.jsx'
import { parseMoney } from '../domain/money.js'
import { suggestCategory } from '../domain/parser.js'
export default function MovementEditor({ movement, template, onSave, onDelete, onClose }) {
  const [draft, setDraft] = useState({...movement, amount: (movement.amountCents / 100).toFixed(2)})
  const [error, setError] = useState('')
  const [saving,setSaving]=useState(false)
  const [confirm, setConfirm] = useState(false)
  const change = (key, value) => setDraft(d => ({...d, [key]: value}))
  function changeKind(type, status) { setDraft(d => ({...d, type, status, category: suggestCategory(d.description, template, type, status)})) }
  async function submit(e) {
    e.preventDefault();if(saving)return;setSaving(true)
    try {
      const {amount, ...rest} = draft
      if (!rest.description.trim()) throw new Error('Escribe una descripción.')
      await onSave({...rest, description: rest.description.trim(), amountCents: parseMoney(amount)})
    } catch (e) { setError(e.message) } finally {setSaving(false)}
  }
  return <Modal title="Editar movimiento" onClose={onClose}>
    <form className="space-y-3" onSubmit={submit}>
      <label className="block"><span className="field-label">Monto</span><div className="money-field"><span>S/</span><input value={draft.amount} inputMode="decimal" maxLength={16} onChange={e => change('amount', e.target.value)} required/></div></label>
      <fieldset><legend className="field-label">Tipo de movimiento</legend><div className="segmented">{[['expense','Gasto'],['income','Ingreso']].map(([v,l]) => <button key={v} type="button" aria-pressed={draft.type === v} className={draft.type === v ? 'active' : ''} onClick={() => changeKind(v, draft.status)}>{l}</button>)}</div></fieldset>
      <label className="block"><span className="field-label">Estado</span><select className="field" value={draft.status} onChange={e => changeKind(draft.type, e.target.value)}><option value="paid">{draft.type === 'income' ? 'Cobrado' : 'Pagado'}</option><option value="pending">{draft.type === 'income' ? 'Por cobrar' : 'Por pagar'}</option></select></label>
      <label className="block"><span className="field-label">Descripción</span><input className="field" maxLength={180} value={draft.description} onChange={e => change('description',e.target.value)} required/></label>
      <label className="block"><span className="field-label">Categoría</span><select className="field" value={draft.category} onChange={e => change('category',e.target.value)}>{template.categories.map(c => <option key={c}>{c}</option>)}</select></label>
      {error && <p role="alert" className="error-text">{error}</p>}
      <button className="primary w-full" type="submit" disabled={saving}><Icon name="check"/> Guardar cambios</button>
      {confirm ? <div className="confirm-box"><p className="text-sm">¿Eliminar este movimiento? El saldo se recalculará.</p><div className="flex gap-2"><button type="button" className="secondary flex-1" onClick={() => setConfirm(false)}>Cancelar</button><button type="button" className="danger-button flex-1" disabled={saving} onClick={async () => {if(saving)return;setSaving(true);try {await onDelete()} catch(e) {setError(e.message)}finally{setSaving(false)}}}>Eliminar</button></div></div> : <button type="button" className="text-red-700 secondary w-full" onClick={() => setConfirm(true)}><Icon name="trash" size={18}/> Eliminar movimiento</button>}
    </form>
  </Modal>
}
