import React, { useState } from 'react'
import Icon from './Icon.jsx'
import { useSpeech } from '../hooks/useSpeech.js'
import { parseMovement } from '../domain/parser.js'
import { money } from '../domain/money.js'
export default function Composer({ template, onAdd }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [saving,setSaving]=useState(false)
  const speech = useSpeech(value => {setText(value.slice(0,220)); setError('')}, setError)
  let preview = null
  try { if (text.trim()) preview = parseMovement(text, template) } catch {}
  async function send(e) {
    e.preventDefault()
    if (speech.listening||saving) return
    setSaving(true)
    try { await onAdd(parseMovement(text, template)); setText(''); setError('') }
    catch (err) {setError(err.message)} finally {setSaving(false)}
  }
  return <div className="composer-wrap"><div className="composer">
    {error && <p role="alert" className="error-text mb-2">{error}</p>}
    {speech.listening ? <p role="status" className="composer-hint text-pine">Escuchando… pulsa el micrófono para terminar.</p> : preview ? <p className="composer-hint" aria-live="polite"><span className={preview.status === 'pending' ? 'text-amber-800' : preview.type === 'income' ? 'text-emerald-800' : 'text-slate-700'}>{preview.status === 'pending' ? (preview.type === 'income' ? 'Por cobrar' : 'Por pagar') : preview.type === 'income' ? 'Ingreso' : 'Gasto'} · {money(preview.amountCents)}</span><span className="truncate"> · {preview.category}</span></p> : <p className="composer-hint">Ej. 120 compra cemento · +250 venta</p>}
    <form className="composer-form" onSubmit={send}>
      <input aria-label="Escribe un movimiento" autoComplete="off" enterKeyHint="send" maxLength={220} value={text} onChange={e => {setText(e.target.value);setError('')}} placeholder="Anota un movimiento…"/>
      <button type="button" className={`mic-button ${speech.listening ? 'listening' : ''}`} aria-label={speech.listening ? 'Detener dictado' : 'Dictar movimiento'} aria-pressed={speech.listening} onClick={speech.toggle}><Icon name="mic"/></button>
      <button className="send-button" aria-label="Registrar movimiento" type="submit" disabled={saving || !text.trim() || speech.listening}><Icon name="send" size={21}/></button>
    </form>
  </div></div>
}
