'use server'

import { revalidatePath } from 'next/cache'
import { requireProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

// Marca um follow-up como feito (sai da fila). RLS: admin ou responsável.
export async function concluirFollowUp(formData: FormData) {
  await requireProfile()
  const supabase = await createClient()
  const id = String(formData.get('id') ?? '')
  if (!id) return
  await supabase.from('follow_up').update({ status: 'feito' }).eq('id', id)
  revalidatePath('/operacao')
}
