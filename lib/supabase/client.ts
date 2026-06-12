import { createBrowserClient } from '@supabase/ssr'
import type { Database } from './types'

// Client de browser (chave anon). Usar em Client Components.
// RLS do banco é quem decide o acesso — nada de regra de acesso aqui.
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
