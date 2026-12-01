import { createClient } from '@supabase/supabase-js'

// vienen de .env.local; Vite solo expone las que empiezan con VITE_
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)
