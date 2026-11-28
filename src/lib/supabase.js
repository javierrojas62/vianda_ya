import { createClient } from '@supabase/supabase-js'

// Los valores salen del archivo .env.local (Vite solo expone las variables que empiezan con VITE_)
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)
