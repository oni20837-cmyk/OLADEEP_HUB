import { createClient } from '@supabase/supabase-js'

export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
export const apiUrl = import.meta.env.VITE_API_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isSupabaseConfigured = Boolean(supabaseUrl && key && !supabaseUrl.includes('YOUR_PROJECT'))
export const supabase = isSupabaseConfigured ? createClient(supabaseUrl!, key!) : null
