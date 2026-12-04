import {calculateBalance} from '../domain/balance.js'
import {money} from '../domain/money.js'
export function summaryText(space){const b=calculateBalance(space);return [`KIPU | ${space.name}`,`Presupuesto inicial: ${money(space.initialCents)}`,`Ingresos: ${money(b.income)}`,`Gastos: ${money(b.spent)}`,`Por cobrar: ${money(b.receivable)}`,`Por pagar: ${money(b.payable)}`,`Saldo disponible: ${money(b.available)}`].join('\n')}
export async function reportFile(space){
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1080;const c=canvas.getContext('2d');const b=calculateBalance(space)
  c.fillStyle='#f5f6f1';c.fillRect(0,0,1080,1080);c.fillStyle='#124b3c';c.fillRect(0,0,1080,375)
  c.fillStyle='#fff';c.font='bold 58px system-ui';c.fillText('kipu.',65,90);c.font='36px system-ui';c.fillText(space.name,65,160,950);c.font='30px system-ui';c.fillText('SALDO DISPONIBLE',65,235);c.font='bold 76px system-ui';c.fillText(money(b.available),65,325,950)
  const stats=[['Presupuesto inicial',space.initialCents],['Ingresos cobrados',b.income],['Gastos pagados',b.spent],['Por cobrar',b.receivable],['Por pagar',b.payable]]
  stats.forEach(([label,amount],i)=>{const y=465+i*100;c.fillStyle='#fff';c.fillRect(55,y-60,970,85);c.fillStyle='#43534b';c.font='32px system-ui';c.fillText(label,80,y);c.fillStyle='#124b3c';c.font='bold 35px system-ui';c.textAlign='right';c.fillText(money(amount),995,y,440);c.textAlign='left'})
  c.fillStyle='#43534b';c.font='26px system-ui';c.fillText(`Resumen generado: ${new Date().toLocaleString('es-PE')}`,65,1030,950)
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('No se pudo crear la imagen.')),'image/png'))
  return new File([blob],'kipu-resumen.png',{type:'image/png'})
}
export function downloadFile(file){const url=URL.createObjectURL(file);const a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
