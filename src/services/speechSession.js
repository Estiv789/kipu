export const speechErrors = {
  'not-allowed': 'Permite el micrófono en el navegador y en Windows. Vuelve a intentar.',
  'service-not-allowed': 'El navegador no permite el servicio de dictado. Prueba Google Chrome.',
  'no-speech': 'No se detectó voz. Revisa el micrófono y vuelve a hablar.',
  'network': 'El servicio de voz no respondió. Revisa tu conexión o prueba Google Chrome.',
  'audio-capture': 'No se encontró un micrófono disponible. Revisa la entrada de audio.',
  'language-not-supported': 'El idioma no está disponible. Pulsa nuevamente para probar otro español.',
}

export function startSpeechSession(Speech, {language, onText, onError, onEnd, onStart, onLanguage}) {
  const instance = new Speech()
  let closed = false, received = false, failed = false
  const clear = () => {
    instance.onstart = instance.onresult = instance.onerror = instance.onend = null
  }
  const finish = () => {
    if (closed) return
    closed = true
    clear()
    onEnd()
  }
  instance.lang = language
  instance.continuous = false
  instance.interimResults = true
  instance.maxAlternatives = 1
  instance.onstart = () => { if (!closed) onStart() }
  instance.onresult = event => {
    if (closed) return
    const text = Array.from(event.results || [], result => result[0]?.transcript || '').join(' ').replace(/\s+/g, ' ').trim()
    if (text) { received = true; onText(text) }
  }
  instance.onerror = event => {
    if (closed) return
    failed = true
    if (event.error === 'language-not-supported') onLanguage(language === 'es-PE' ? 'es-ES' : 'es-PE')
    if (event.error !== 'aborted') onError(speechErrors[event.error] || 'No se pudo reconocer la voz. Prueba Chrome o escribe tu movimiento.')
    finish()
  }
  instance.onend = () => {
    if (closed) return
    if (!received && !failed) onError('El dictado terminó sin texto. Revisa el micrófono o prueba Google Chrome.')
    finish()
  }
  return {
    start() { try { instance.start() } catch { onError('No se pudo iniciar el dictado. Revisa los permisos del micrófono.'); finish() } },
    stop() { if (!closed) { try { instance.stop() } catch { onError('No se pudo finalizar el dictado. Intenta nuevamente.'); finish() } } },
    abort() { if (!closed) { closed = true; clear(); try { instance.abort() } catch {} } },
  }
}
