import { useEffect, useRef, useState } from 'react'
import { startSpeechSession } from '../services/speechSession.js'

export function useSpeech(onText, onError) {
  const session = useRef(null)
  const callbacks = useRef({onText, onError})
  callbacks.current = {onText, onError}
  const [listening, setListening] = useState(false)
  const [language, setLanguage] = useState('es-PE')
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
  useEffect(() => () => { session.current?.abort(); session.current = null }, [])
  function toggle() {
    if (session.current) { session.current.stop(); return }
    if (!Speech) { callbacks.current.onError('Este navegador no admite el dictado. Prueba Google Chrome o escribe tu movimiento.'); return }
    if (!window.isSecureContext) { callbacks.current.onError('El dictado requiere HTTPS o localhost.'); return }
    try {
      const current = startSpeechSession(Speech, {
        language,
        onText: text => callbacks.current.onText(text),
        onError: message => callbacks.current.onError(message),
        onStart: () => { setListening(true); callbacks.current.onError('') },
        onEnd: () => { session.current = null; setListening(false) },
        onLanguage: setLanguage,
      })
      session.current = current
      setListening(true)
      callbacks.current.onError('')
      current.start()
    } catch {
      session.current = null
      setListening(false)
      callbacks.current.onError('No se pudo iniciar el micrófono. Revisa sus permisos.')
    }
  }
  return {supported: Boolean(Speech), listening, toggle}
}
