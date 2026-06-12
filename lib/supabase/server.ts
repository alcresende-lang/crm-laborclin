import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { Database } from './types'

// Client de servidor (chave anon, sessão via cookies @supabase/ssr).
// Usar em Server Components, Server Actions e Route Handlers.
// RLS do banco continua valendo — este client usa o usuário logado.
export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Chamado a partir de um Server Component — escrita de cookie não é
            // permitida aqui. O middleware (updateSession) faz o refresh, então
            // pode ignorar com segurança.
          }
        },
      },
    }
  )
}
