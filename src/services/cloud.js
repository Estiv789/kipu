import { createClient } from '@supabase/supabase-js'
import config from './cloud-public.json'

const url = config.url?.trim()
const key = config.key?.trim()

function connect() {
  if (!url || !key) return null

  if (!url.startsWith('https://')) return null

  if (!key.startsWith('sb_publishable_')) return null

  try {
    return createClient(url, key)
  } catch (error) {
    console.error('Error de conexión con Supabase:', error.message)
    return null
  }
}

export const cloud = connect()