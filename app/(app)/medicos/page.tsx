import { requireProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { MedicosList, type MedicoRow } from './medicos-list'

export default async function MedicosPage() {
  await requireProfile()
  const supabase = await createClient()

  // Base de médicos (RLS: todos os autenticados leem a base toda).
  const [{ data: medicos }, { data: resumo }, { data: especialidades }, { data: profiles }] =
    await Promise.all([
      supabase
        .from('medico')
        .select(
          'id, nome, clinica, regiao, classe, especialidade_id, responsavel_id'
        ),
      supabase.from('v_medico_resumo').select('medico_id, total_exames'),
      supabase.from('especialidade').select('id, nome'),
      // RLS de profile: admin vê todos; consultor vê só a si mesmo.
      supabase.from('profile').select('id, nome'),
    ])

  const volume = new Map((resumo ?? []).map((r) => [r.medico_id, r.total_exames]))
  const espNome = new Map((especialidades ?? []).map((e) => [e.id, e.nome]))
  const profNome = new Map((profiles ?? []).map((p) => [p.id, p.nome]))

  const rows: MedicoRow[] = (medicos ?? []).map((m) => ({
    id: m.id,
    nome: m.nome,
    clinica: m.clinica,
    regiao: m.regiao,
    classe: m.classe,
    especialidadeId: m.especialidade_id,
    especialidade: m.especialidade_id
      ? espNome.get(m.especialidade_id) ?? null
      : null,
    responsavel: m.responsavel_id
      ? profNome.get(m.responsavel_id) ?? null
      : null,
    volume: volume.get(m.id) ?? 0,
  }))

  const semEsp = rows.filter((r) => !r.especialidadeId).length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">Médicos</h1>
        <p className="mt-1 text-ink/60">
          {rows.length.toLocaleString('pt-BR')} médicos na base
          {semEsp > 0 && (
            <>
              {' · '}
              <span className="text-amber-600">
                {semEsp.toLocaleString('pt-BR')} sem especialidade
              </span>{' '}
              (defina inline para acender as Oportunidades)
            </>
          )}
          .
        </p>
      </div>
      <MedicosList rows={rows} especialidades={especialidades ?? []} />
    </div>
  )
}
