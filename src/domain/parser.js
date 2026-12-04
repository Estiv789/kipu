import { parseMoney } from './money.js'
export const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const units = { cero:0, un:1, uno:1, una:1, dos:2, tres:3, cuatro:4, cinco:5, seis:6, siete:7, ocho:8, nueve:9, diez:10, once:11, doce:12, trece:13, catorce:14, quince:15, dieciseis:16, diecisiete:17, dieciocho:18, diecinueve:19, veinte:20, veintiuno:21, veintiun:21, veintiuna:21, veintidos:22, veintitres:23, veinticuatro:24, veinticinco:25, veintiseis:26, veintisiete:27, veintiocho:28, veintinueve:29, treinta:30, cuarenta:40, cincuenta:50, sesenta:60, setenta:70, ochenta:80, noventa:90, cien:100, ciento:100, doscientos:200, trescientos:300, cuatrocientos:400, quinientos:500, seiscientos:600, setecientos:700, ochocientos:800, novecientos:900 }
function numberWords(text) {
  const match = text.match(/^\s*((?:[a-záéíóúñ]+\s*)+?)(?=\s+sol(?:es)?\b)/i) || text.match(/^\s*((?:[a-záéíóúñ]+\s*)+)/i)
  if (!match) return text
  const tokens = [...match[1].matchAll(/[a-záéíóúñ]+/gi)]
  let total = 0, group = 0, end = 0, previous = ''
  for (let i = 0; i < tokens.length; i++) {
    const word = normalize(tokens[i][0])
    if (word === 'y' && units[normalize(tokens[i+1]?.[0] || '')] !== undefined && units[previous] >= 30 && units[previous] <= 90) continue
    if (word === 'mil') { total += (group || 1) * 1000; group = 0 }
    else if (Object.hasOwn(units, word)) {
      if (previous && Object.hasOwn(units, previous)) {
        const before = units[previous], next = units[word]
        if (!(before >= 100 && next < 100) && !(before >= 30 && before <= 90 && next > 0 && next < 10)) break
      }
      group += units[word]
    } else break
    previous = word
    end = tokens[i].index + tokens[i][0].length
  }
  if (!end) return text
  return `${total + group} ${text.trimStart().slice(end).trimStart()}`
}
const rules = {
  commerce: [ ['Fiados', /\b(fiad\w*|por cobrar|deud\w*)\b/], ['Mercadería', /\b(mercader\w*|compra\w*|stock|producto\w*|insumo\w*|bolsa\w*|galleta\w*|papas?|arroz|azucar|verdura\w*|fruta\w*|abarrote\w*)\b/], ['Gastos operativos', /\b(luz|agua|alquiler\w*|transporte|movilidad|servicio\w*)\b/] ],
  service: [ ['Jornales', /\b(jornal\w*|sueldo\w*|mano de obra|ayudante\w*|trabajador\w*)\b/], ['Movilidad', /\b(movilidad|pasaje\w*|taxi|combustible|flete|transporte|gasolina)\b/], ['Materiales', /\b(material\w*|cemento|cable\w*|cinta\w*|herramienta\w*|compra\w*|arena|ladrillo\w*|pintura)\b/] ],
  group: [ ['Alquileres', /\b(alquil\w*|local|cancha|silla\w*|equipo\w*)\b/], ['Pendientes', /\b(pendiente\w*|por cobrar|por pagar|fiad\w*)\b/], ['Compras', /\b(compra\w*|comida|bebida\w*|premio\w*|decoracion)\b/] ]
}
export function suggestCategory(description, template, type, status) {
  const text = normalize(description)
  if (status === 'pending' && type === 'income') return template.pending
  if (status === 'pending' && template.id === 'group') return template.pending
  if (template.id === 'commerce' && /\b(fiad\w*|por cobrar)\b/.test(text)) return 'Fiados'
  if (type === 'income') return template.income
  return rules[template.id]?.find(([, pattern]) => pattern.test(text))?.[0] || template.expense
}
export function parseMovement(input, template) {
  const original = String(input).trim().replace(/\s+/g, ' ')
  if (!original) throw new Error('Escribe un movimiento, por ejemplo 120 compra cemento.')
  const text = numberWords(original)
  const matches = [...text.matchAll(/(?:^|\s)([+-])?\s*(S\s*\/\.?\s*)?(\d+(?:[.,]\d+)*)(?:\s+(sol(?:es)?\b))?(?=\s|$|[!?;:]|[.,](?!\d))/gi)]
  const marked = matches.filter(m => m[2] || m[4])
  if (marked.length > 1) throw new Error('Registra un solo monto por movimiento.')
  const match = marked[0] || matches[0]
  if (!match) throw new Error('No encontré el monto. Prueba con 85 cables y cinta.')
  const amountCents = parseMoney(match[3])
  const description = (text.slice(0, match.index) + ' ' + text.slice(match.index + match[0].length)).trim().replace(/^[.,;:!?]+\s*/, '').replace(/^sol(?:es)?\b\s*/i, '').replace(/\s+sol(?:es)?$/i, '').replace(/\s+/g, ' ')
  if (/^(?:[+-]?\d+(?:[.,]\d+)*)$/.test(description)) throw new Error('Registra un solo monto por movimiento.')
  const norm = normalize(description)
  if (/\bcentimos?\b/.test(norm)) throw new Error('Para incluir céntimos, escribe el monto con decimales: 120.50.')
  const pendingOut = /\b(por pagar|debo pagar|pago pendiente)\b/.test(norm)
  const pendingIn = /\b(por cobrar|fiad\w*|cobro pendiente)\b/.test(norm)
  const status = pendingOut || pendingIn || /\bpendiente\w*\b/.test(norm) ? 'pending' : 'paid'
  const income = /\b(venta\w*|adelanto\w*|cuota\w*|ingreso\w*|cobro\w*|cobre|vend[ií]|recibi|aporte\w*)\b/.test(norm)
  const type = match[1] === '-' ? 'expense' : match[1] === '+' ? 'income' : pendingOut ? 'expense' : pendingIn || income ? 'income' : 'expense'
  const clean = description || (type === 'income' ? 'Ingreso' : 'Gasto')
  return { amountCents, type, status, description: clean, category: suggestCategory(clean, template, type, status) }
}
