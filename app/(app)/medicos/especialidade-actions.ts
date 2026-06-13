'use server'

import { revalidatePath } from 'next/cache'
import { requireProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

// Salva a especialidade na hora (sem ir pra tela de editar). É o que destrava
// o painel Oportunidades. RLS decide: admin ou consultor dono da carteira.
export async function setEspecialidade(medicoId: string, especialidadeId: string) {
  await requireProfile()
  const supabase = await createClient()
  const value = especialidadeId === '' ? null : especialidadeId

  const { data, error } = await supabase
    .from('medico')
    .update({ especialidade_id: value })
    .eq('id', medicoId)
    .select('id')

  revalidatePath(`/medicos/${medicoId}`)
  revalidatePath('/medicos')
  return { ok: !error && (data?.length ?? 0) > 0 }
}
