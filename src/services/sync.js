import { tables,fields,same,acknowledge,mergeRemote } from './ledger.js'
import { changeLedger,loadLedger } from './idb.js'
const checked = ({data,error})=>{if(error)throw new Error(error.message);return data}
async function readRows(client,table,owner){
  let rows=[]
  for(let start=0;;start+=500){const page=checked(await client.from(table).select('*').eq('owner_id',owner).order('id').range(start,start+499));rows.push(...page);if(page.length<500)return rows}
}
export async function syncLedger(client,owner){
  const run=async()=>{
    const scope=`user:${owner}`
    const snapshot=await loadLedger(scope)
    const problems=[]
    for(const table of tables){
      for(const [k,p] of Object.entries(snapshot.pending)){
        const entry=snapshot.rows[k];if(entry?.table!==table || snapshot.conflicts[k])continue
        try {
        const row=fields(table,entry.row)
        let remote=checked(await client.from(table).select('*').eq('owner_id',owner).eq('id',row.id).maybeSingle())
        let saved
        if(remote && same(table,row,remote))saved=remote
        else if(remote ? Number(remote.revision)===p.base : p.base===null){
          if(remote){saved=checked(await client.from(table).update(row).eq('owner_id',owner).eq('id',row.id).eq('revision',p.base).select().maybeSingle())}
          else {const result=await client.from(table).insert({...row,owner_id:owner}).select().single();if(result.error?.code!=='23505')saved=checked(result)}
          if(!saved)remote=checked(await client.from(table).select('*').eq('owner_id',owner).eq('id',row.id).maybeSingle())
        }
        if(saved){await changeLedger(scope,l=>acknowledge(l,k,p,saved));continue}
        await changeLedger(scope,l=>{if(l.pending[k]?.version===p.version)l.conflicts[k]={remote:remote||null};return l})
        } catch(e){problems.push(`${entry.row.name||entry.row.description||entry.row.id}: ${e.message}`)}
      }
    }
    const entries=[];for(const table of tables)for(const row of await readRows(client,table,owner))entries.push({table,row})
    const merged=await changeLedger(scope,l=>mergeRemote(l,entries))
    if(problems.length)throw Error(`No se subieron ${problems.length} cambios. Se conservan en este dispositivo. ${problems[0]}`)
    return merged
  }
  return navigator.locks ? navigator.locks.request(`kipu-sync:${owner}`,{ifAvailable:true},lock=>lock?run():null) : run()
}
