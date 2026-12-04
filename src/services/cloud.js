import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
function connect(){
  if(!/^https:\/\//.test(url||'') || !key || key.startsWith('sb_secret_') || key.startsWith('TU_'))return null
  try{return createClient(url,key)}catch{return null}
}
export const cloud = connect()
