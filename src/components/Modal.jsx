import React, { useEffect, useRef } from 'react'
import Icon from './Icon.jsx'
export default function Modal({ title, onClose, children, wide=false }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog.open) dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [])
  return <dialog ref={ref} className={wide?"sheet sheet-wide":"sheet"} aria-labelledby="dialog-title" onCancel={event => {event.preventDefault(); onClose()}} onClick={event => { if (event.target === event.currentTarget) {const r = event.currentTarget.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) onClose()} }}>
    <div className="flex items-center justify-between gap-3 mb-4"><h2 id="dialog-title" className="text-xl font-bold">{title}</h2><button type="button" className="icon-button" aria-label="Cerrar" onClick={onClose}><Icon name="close"/></button></div>
    {children}
  </dialog>
}
