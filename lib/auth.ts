import { redirect } from 'next/navigation'
import { createClient } from './supabase/server'
import type { Profile } from './supabase/types'

// Sessão + profile do usuário atual (ou null se não logado).
// A leitura do profile passa pelo RLS (policy profile_read: id = auth.uid()).
export async function getCurrentProfile(): Promise<{
  userId: string
  profile: Profile | null
} | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile } = await supabase
    .from('profile')
    .select('*')
    .eq('id', user.id)
    .single()

  return { userId: user.id, profile: profile ?? null }
}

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
