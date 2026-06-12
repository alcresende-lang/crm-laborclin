'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { MedicoClasse } from '@/lib/supabase/types'

export type EditMedicoState = { error: string } | null

function nullable(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? '').trim()
  return s === '' ? null : s
}

export async function updateMedico(
  id: string,
  _prev: EditMedicoState,
  formData: FormData
): Promise<EditMedicoState> {
  await requireProfile()

  // Especialidade é obrigatória — é o que liga a comparação entre pares.
  const especialidade_id = nullable(formData.get('especialidade_id'))
  if (!especialidade_id) {
    return { error: 'Especialidade é obrigatória.' }
  }

  const classeRaw = nullable(formData.get('classe'))
  const classe =
    classeRaw && ['A', 'B', 'C'].includes(classeRaw)
      ? (classeRaw as MedicoClasse)
      : null

  const update = {
    especialidade_id,
    classe,
    clinica: nullable(formData.get('clinica')),
    telefone: nullable(formData.get('telefone')),
    email: nullable(formData.get('email')),
    endereco: nullable(formData.get('endereco')),
    regiao: nullable(formData.get('regiao')),
    responsavel_id: nullable(formData.get('responsavel_id')),
    observacoes: nullable(formData.get('observacoes')),
  }

  const supabase = await createClient()
  // RLS decide: admin edita qualquer um; consultor só onde responsavel_id = ele.
  const { data, error } = await supabase
    .from('medico')
    .update(update)
    .eq('id', id)
    .select('id')

  if (error) {
    return { error: `Não foi possível salvar: ${error.message}` }
  }
  if (!data || data.length === 0) {
    return {
      error:
        'Sem permissão para editar este médico (ele não está na sua carteira).',
    }
  }

  revalidatePath(`/medicos/${id}`)
  revalidatePath('/medicos')
  redirect(`/medicos/${id}`)
}
