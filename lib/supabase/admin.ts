import { createClient } from '@supabase/supabase-js'
import type { Database } from './types'

// Client ADMIN com service role — IGNORA o RLS.
// Uso EXCLUSIVO no servidor (ex.: server action de importação do CSV).
// A service key NÃO tem prefixo NEXT_PUBLIC_, então é undefined em qualquer
// bundle de client; se este módulo for importado no browser, o throw abaixo
// dispara. Nunca expor a service key no client.
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceKey) {
    throw new Error(
      'Admin client indisponível: SUPABASE_SERVICE_ROLE_KEY/URL ausentes. ' +
        'Este client só roda no servidor.'
    )
  }

  return createClient<Database>(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}
