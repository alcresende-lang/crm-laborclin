'use server'

import { revalidatePath } from 'next/cache'
import { requireProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { DemandaStatus, DemandaTipo } from '@/lib/supabase/types'

export type FormState = { error: string } | { ok: true } | null

function nullable(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? '').trim()
  return s === '' ? null : s
}

// Registra a visita e, no mesmo passo, cria o follow-up (retorno agendado).
// É o coração do sistema: nenhuma visita sem próximo retorno na fila.
export async function registrarVisita(
  medicoId: string,
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const { userId } = await requireProfile()
  const supabase = await createClient()

  const data = nullable(formData.get('data'))
  const dataPrevista = nullable(formData.get('data_prevista'))
  if (!data) return { error: 'Informe a data da visita.' }
  if (!dataPrevista) {
    return { error: 'Informe a data do retorno (follow-up).' }
  }

  // 1) Visita — consultor_id é sempre o usuário logado (RLS exige isso).
  const { data: visita, error: visErr } = await supabase
    .from('visita')
    .insert({
      medico_id: medicoId,
      consultor_id: userId,
      data,
      apresentado: nullable(formData.get('apresentado')),
      reacao: nullable(formData.get('reacao')),
      proximo_passo: nullable(formData.get('proximo_passo')),
    })
    .select('id')
    .single()

  if (visErr || !visita) {
    return { error: `Não foi possível salvar a visita: ${visErr?.message ?? ''}` }
  }

  // 2) Follow-up vinculado à visita.
  const { error: fuErr } = await supabase.from('follow_up').insert({
    medico_id: medicoId,
    visita_id: visita.id,
    data_prevista: dataPrevista,
    objetivo: nullable(formData.get('objetivo')),
    responsavel_id: userId,
  })

  if (fuErr) {
    return {
      error: `Visita salva, mas o follow-up falhou: ${fuErr.message}`,
    }
  }

  revalidatePath(`/medicos/${medicoId}`)
  revalidatePath('/operacao')
  return { ok: true }
}

export async function criarDemanda(
  medicoId: string,
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  await requireProfile()
  const supabase = await createClient()

  const descricao = nullable(formData.get('descricao'))
  if (!descricao) return { error: 'Descreva a demanda ou objeção.' }

  const tipoRaw = String(formData.get('tipo') ?? 'demanda')
  const tipo: DemandaTipo = tipoRaw === 'objecao' ? 'objecao' : 'demanda'

  // RLS: só admin ou consultor dono da carteira do médico pode inserir.
  const { error } = await supabase.from('demanda').insert({
    medico_id: medicoId,
    tipo,
    descricao,
  })

  if (error) {
    return {
      error:
        'Não foi possível registrar (médico fora da sua carteira?). ' +
        error.message,
    }
  }

  revalidatePath(`/medicos/${medicoId}`)
  return { ok: true }
}

// Alterna o status da demanda (aberta <-> resolvida). Usada via <form action>.
export async function alternarDemanda(formData: FormData) {
  await requireProfile()
  const supabase = await createClient()

  const id = String(formData.get('id') ?? '')
  const medicoId = String(formData.get('medico_id') ?? '')
  const novo = String(formData.get('novo_status') ?? '') as DemandaStatus
  if (!id || (novo !== 'aberta' && novo !== 'resolvida')) return

  await supabase.from('demanda').update({ status: novo }).eq('id', id)
  if (medicoId) revalidatePath(`/medicos/${medicoId}`)
}
