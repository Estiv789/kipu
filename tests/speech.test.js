import test from 'node:test'
import assert from 'node:assert/strict'
import { startSpeechSession } from '../src/services/speechSession.js'
function setup() {
  let recognizer
  class Mock {
    constructor(){ recognizer=this }
    start(){ this.onstart?.() }
    stop(){ this.onend?.() }
    abort(){ this.aborted=true }
  }
  const texts=[],errors=[],languages=[]; let ends=0
  const session=startSpeechSession(Mock,{language:'es-PE',onText:t=>texts.push(t),onError:e=>errors.push(e),onEnd:()=>ends++,onStart:()=>{},onLanguage:l=>languages.push(l)})
  session.start()
  return {recognizer,session,texts,errors,languages,ends:()=>ends}
}
test('dictado muestra texto provisional y final sin duplicar',()=>{
  const s=setup(); assert.equal(s.recognizer.interimResults,true)
  s.recognizer.onresult({results:[[{transcript:'120 compra'}]]})
  s.recognizer.onresult({results:[[{transcript:'120 compra cemento'}]]})
  s.session.stop(); assert.deepEqual(s.texts,['120 compra','120 compra cemento']); assert.equal(s.errors.length,0); assert.equal(s.ends(),1)
})
test('fin sin texto informa al usuario',()=>{const s=setup();s.session.stop();assert.match(s.errors[0],/sin texto/);assert.equal(s.ends(),1)})
test('error de idioma propone es-ES',()=>{const s=setup();s.recognizer.onerror({error:'language-not-supported'});assert.deepEqual(s.languages,['es-ES']);assert.equal(s.ends(),1)})
test('error de red informa sin falsificar texto',()=>{const s=setup();s.recognizer.onerror({error:'network'});assert.match(s.errors[0],/conexión/);assert.equal(s.texts.length,0);assert.equal(s.ends(),1)})
test('cancelar al salir ignora eventos tardíos',()=>{const s=setup();const late=s.recognizer.onresult;s.session.abort();late({results:[[{transcript:'120'}]]});assert.equal(s.texts.length,0);assert.equal(s.recognizer.aborted,true)})
