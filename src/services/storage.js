export const STORAGE_KEY = 'kipu.release1.v1'
export const emptyState = () => ({ version: 1, activeId: null, spaces: [] })
export const createId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`
export function readState(storage = globalThis.localStorage) {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) return emptyState()
  const state = JSON.parse(raw)
  if (state.version !== 1 || !Array.isArray(state.spaces) || !state.spaces.every(s => typeof s.id === 'string' && typeof s.name === 'string' && ['commerce','service','group'].includes(s.templateId) && Number.isSafeInteger(s.initialCents) && s.initialCents >= 0 && Array.isArray(s.movements) && s.movements.every(m => typeof m.id === 'string' && typeof m.description === 'string' && typeof m.category === 'string' && Number.isSafeInteger(m.amountCents) && m.amountCents > 0 && ['income','expense'].includes(m.type) && ['paid','pending'].includes(m.status) && !Number.isNaN(Date.parse(m.createdAt))))) throw new Error('Formato de datos no compatible.')
  return state
}
export function writeState(state, storage = globalThis.localStorage) {
  storage.setItem(STORAGE_KEY, JSON.stringify(state))
  return state
}
