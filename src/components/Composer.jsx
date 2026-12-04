import React, { useState } from 'react'
import Icon from './Icon.jsx'
import { useSpeech } from '../hooks/useSpeech.js'
import { parseBatch } from '../next/logic.js'
import { money } from '../domain/money.js'
export default function Composer({ template, onAdd }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [saving,setSaving]=useState(false)
  const speech = useSpeech(value => {setText(value.slice(0,1000)); setError('')}, setError)
  let preview = null
  try { if (text.trim()) preview = parseBatch(text, template) } catch {}
  async function send(e) {
    e.preventDefault()
    if (speech.listening||saving) return
    setSaving(true)
    try { await onAdd(parseBatch(text, template)); setText(''); setError('') }
    catch (err) {setError(err.message)} finally {setSaving(false)}
  }
  return <div className="composer-wrap"><div className="composer">
    {error && <p role="alert" className="error-text mb-2">{error}</p>}
    {speech.listening ? <p role="status" className="composer-hint text-pine">Escuchando… pulsa el micrófono para terminar.</p> : preview ? <div className="batch-preview" aria-live="polite"><strong>{preview.length} {preview.length===1?'movimiento':'movimientos'} · Revisa antes de enviar</strong>{preview.map((m,i)=><div key={i}><span>{m.description} · {m.category}{m.status==='pending'?' · Pendiente':''}</span><b>{m.type==='income'?'+':'−'}{money(m.amountCents)}</b></div>)}</div> : <p className="composer-hint">Ej. 50 cables, 30 cinta y 20 pasaje</p>}
    <form className="composer-form" onSubmit={send}>
      <input aria-label="Escribe uno o varios movimientos" autoComplete="off" enterKeyHint="send" maxLength={1000} value={text} onChange={e => {setText(e.target.value);setError('')}} placeholder="Anota uno o varios movimientos…"/>
      <button type="button" className={`mic-button ${speech.listening ? 'listening' : ''}`} aria-label={speech.listening ? 'Detener dictado' : 'Dictar movimiento'} aria-pressed={speech.listening} onClick={speech.toggle}><Icon name="mic"/></button>
      <button className="send-button" aria-label="Registrar movimiento" type="submit" disabled={saving || !text.trim() || speech.listening}><Icon name="send" size={21}/></button>
    </form>
  </div></div>
}
