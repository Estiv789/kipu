import { useEffect, useRef, useState } from 'react'
export function useSpeech(onText, onError) {
  const recognition = useRef(null)
  const [listening, setListening] = useState(false)
  const [language, setLanguage] = useState('es-PE')
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
  useEffect(() => () => { if (recognition.current) { recognition.current.onend = null; recognition.current.onerror = null; recognition.current.onresult = null; recognition.current.abort() } }, [])
  function toggle() {
    if (recognition.current) { recognition.current.stop(); return }
    if (!Speech) { onError('El dictado no está disponible en este navegador. Escribe tu movimiento.'); return }
    let instance
    try {
      instance = new Speech()
      instance.lang = language
      instance.continuous = false
      instance.interimResults = false
      instance.maxAlternatives = 1
      instance.onresult = event => onText(Array.from(event.results).map(result => result[0].transcript).join(' ').trim())
      instance.onend = () => { recognition.current = null; setListening(false) }
      instance.onerror = event => {
        recognition.current = null; setListening(false)
        if (event.error === 'aborted') return
        if (event.error === 'language-not-supported') { setLanguage('es-ES'); onError('Pulsa el micrófono de nuevo para dictar en español.'); return }
        onError(({ 'not-allowed': 'Permite el acceso al micrófono o escribe tu movimiento.', 'service-not-allowed': 'El navegador no permite el dictado. Puedes escribir.', 'no-speech': 'No se escuchó ninguna frase. Intenta otra vez.', network: 'El dictado requiere conexión en este navegador. Puedes escribir.', 'audio-capture': 'No se encontró un micrófono.' })[event.error] || 'No se pudo reconocer la voz. Intenta escribir.')
      }
      recognition.current = instance
      instance.start()
      setListening(true)
    } catch { recognition.current = null; setListening(false); onError('No se pudo iniciar el micrófono. Puedes escribir.') }
  }
  return { supported: Boolean(Speech), listening, toggle }
}
