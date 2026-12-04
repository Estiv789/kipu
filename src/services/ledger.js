import { emptyState } from './storage.js'
export const tables = ['kipu_spaces', 'kipu_movements']
export const recordKey = (table,id) => `${table}:${id}`
export const newLedger = () => ({ rows: {}, pending: {}, conflicts: {}, activeId: null, imported: false })
export const fields = (table,row) => table === tables[0] ? {id:row.id,name:row.name,template_id:row.template_id,initial_cents:Number(row.initial_cents),planned_cents:Number(row.planned_cents||0),created_at:row.created_at,deleted_at:row.deleted_at || null} : {id:row.id,space_id:row.space_id,description:row.description,category:row.category,amount_cents:Number(row.amount_cents),type:row.type,status:row.status,settled_at:row.settled_at||null,created_at:row.created_at,deleted_at:row.deleted_at || null}
export function same(table,a,b) {
  if (!a || !b) return a === b
  const x=fields(table,a),y=fields(table,b)
  return Object.keys(x).every(k => k.endsWith('_at') && x[k] && y[k] ? Date.parse(x[k]) === Date.parse(y[k]) : x[k] === y[k])
}
export function flatten(state) {
  const result={}
  for(const s of state.spaces){
    result[recordKey(tables[0],s.id)]={table:tables[0],row:{id:s.id,name:s.name,template_id:s.templateId,initial_cents:s.initialCents,planned_cents:s.plannedCents||0,created_at:s.createdAt,deleted_at:null}}
    for(const m of s.movements) result[recordKey(tables[1],m.id)]={table:tables[1],row:{id:m.id,space_id:s.id,description:m.description,category:m.category,amount_cents:m.amountCents,type:m.type,status:m.status,settled_at:m.settledAt||null,created_at:m.createdAt,deleted_at:null}}
  }
  return result
}
export function view(ledger) {
  const state=emptyState(), byId=new Map()
  for(const {table,row} of Object.values(ledger.rows)) if(table===tables[0] && !row.deleted_at){const s={id:row.id,name:row.name,templateId:row.template_id,initialCents:Number(row.initial_cents),...(Number(row.planned_cents)>0?{plannedCents:Number(row.planned_cents)}:{}),createdAt:row.created_at,movements:[]};byId.set(s.id,s);state.spaces.push(s)}
  for(const {table,row} of Object.values(ledger.rows)) if(table===tables[1] && !row.deleted_at && byId.has(row.space_id)) byId.get(row.space_id).movements.push({id:row.id,description:row.description,category:row.category,amountCents:Number(row.amount_cents),type:row.type,status:row.status,...(row.settled_at?{settledAt:row.settled_at}:{}),createdAt:row.created_at})
  const sort=(a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)||a.id.localeCompare(b.id)
  state.spaces.sort(sort);for(const s of state.spaces)s.movements.sort(sort)
  state.activeId=byId.has(ledger.activeId)?ledger.activeId:null
  return state
}
export function applyState(ledger,next,queue,makeId,now=new Date().toISOString()) {
  const before=flatten(view(ledger)), after=flatten(next)
  for(const k of new Set([...Object.keys(before),...Object.keys(after)])){
    const old=before[k], entry=after[k]||{table:old.table,row:{...old.row,deleted_at:now}}
    if(old && after[k] && same(entry.table,old.row,entry.row))continue
    const previous=ledger.rows[k]?.row
    ledger.rows[k]={table:entry.table,row:{...entry.row,revision:previous?.revision??null}}
    if(queue)ledger.pending[k]={version:makeId(),base:ledger.pending[k] ? ledger.pending[k].base : previous?.revision == null ? null : Number(previous.revision)}
  }
  ledger.activeId=next.activeId
  return ledger
}
export function acknowledge(ledger,k,sent,remote){
  const current=ledger.pending[k]
  if(!current)return ledger
  if(current.version===sent.version){ledger.rows[k]={table:ledger.rows[k].table,row:remote};delete ledger.pending[k];delete ledger.conflicts[k]}
  else {current.base=Number(remote.revision);ledger.rows[k].row.revision=Number(remote.revision)}
  return ledger
}
export function mergeRemote(ledger,entries){
  for(const entry of entries){const k=recordKey(entry.table,entry.row.id); if(!ledger.pending[k] && Number(ledger.rows[k]?.row.revision??0)<=Number(entry.row.revision))ledger.rows[k]=entry}
  return ledger
}
export function resolveConflict(ledger,k,keepLocal,makeId){
  const conflict=ledger.conflicts[k]; if(!conflict)return ledger
  if(keepLocal){ledger.pending[k]={version:makeId(),base:conflict.remote?Number(conflict.remote.revision):null}}
  else {if(conflict.remote)ledger.rows[k]={table:ledger.rows[k].table,row:conflict.remote};else delete ledger.rows[k];delete ledger.pending[k]}
  delete ledger.conflicts[k];return ledger
}
