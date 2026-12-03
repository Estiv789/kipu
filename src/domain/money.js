const currency = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const MAX_CENTS = 9999999999
export const money = cents => `${cents < 0 ? '−' : ''}S/ ${currency.format(Math.abs(cents) / 100)}`
export function parseMoney(value, allowZero = false) {
  const raw = String(value).trim()
  let normalized
  if (/^\d+$/.test(raw)) normalized = raw
  else if (/^\d+[.,]\d{1,2}$/.test(raw)) normalized = raw.replace(',', '.')
  else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(raw)) normalized = raw.replaceAll(',', '')
  else if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(raw)) normalized = raw.replaceAll('.', '').replace(',', '.')
  else throw new Error('Escribe un monto válido, por ejemplo 120.50.')
  const [whole, decimal = ''] = normalized.split('.')
  const cents = Number(whole) * 100 + Number(decimal.padEnd(2, '0'))
  if (!Number.isSafeInteger(cents) || cents > MAX_CENTS || cents < (allowZero ? 0 : 1)) throw new Error(allowZero ? 'El monto debe estar entre S/ 0 y S/ 99,999,999.99.' : 'El monto debe ser mayor que cero y menor a S/ 100 millones.')
  return cents
}
