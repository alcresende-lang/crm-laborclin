import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { EditarMedicoForm } from './editar-form'

export default async function EditarMedicoPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  await requireProfile()
  const supabase = await createClient()

  const [{ data: medico }, { data: especialidades }, { data: profiles }] =
    await Promise.all([
      supabase.from('medico').select('*').eq('id', id).single(),
      supabase.from('especialidade').select('id, nome').order('nome'),
      // RLS: admin enxerga todos os consultores; consultor enxerga só a si.
      supabase.from('profile').select('id, nome').order('nome'),
    ])

  if (!medico) notFound()

  return (
    <div className="space-y-6">
      <Link
        href={`/medicos/${id}`}
        className="text-sm text-ink/60 hover:text-cyan"
      >
        ← {medico.nome}
      </Link>
      <h1 className="text-2xl font-semibold text-ink">Editar cadastro</h1>
      <EditarMedicoForm
        id={id}
        medico={medico}
        especialidades={especialidades ?? []}
        profiles={profiles ?? []}
      />
    </div>
  )
}
