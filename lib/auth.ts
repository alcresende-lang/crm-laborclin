import { cache } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from './supabase/server'
import type { Profile } from './supabase/types'

// Sessão + profile do usuário atual (ou null se não logado).
// Memoizado por request (cache): layout e página não buscam o profile 2x.
// getClaims valida o JWT LOCALMENTE (chaves ES256 + JWKS) — sem ida à rede;
// o proxy.ts já fez o refresh do cookie antes da página rodar.
export const getCurrentProfile = cache(
  async (): Promise<{ userId: string; profile: Profile | null } | null> => {
    const supabase = await createClient()
    const { data } = await supabase.auth.getClaims()
    const userId = data?.claims?.sub as string | undefined
    if (!userId) return null

    const { data: profile } = await supabase
      .from('profile')
      .select('*')
      .eq('id', userId)
      .single()

    return { userId, profile: profile ?? null }
  }
)

// Exige sessão. Sem ela, manda pro /login.
export async function requireProfile() {
  const current = await getCurrentProfile()
  if (!current) redirect('/login')
  return current
}

// Exige papel admin. Não-admin volta pra home.
// (Guard de UX/navegação; a barreira real de dados é o RLS do banco.)
export async function requireAdmin() {
  const current = await requireProfile()
  if (current.profile?.role !== 'admin') redirect('/')
  return current
}
