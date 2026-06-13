import Link from 'next/link'
import { requireProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { concluirFollowUp } from './actions'
import { KpiCard, Panel } from '@/components/ui'
import { fmtData } from '@/lib/format'

function isoDate(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

export default async function OperacaoPage() {
  const { userId, profile } = await requireProfile()
  const isAdmin = profile?.role === 'admin'
  const supabase = await createClient()
  const hoje = isoDate(0)
  const seteDias = isoDate(-7)

  const [{ data: followups }, { count: visitasSemana }, { data: resumo }] =
    await Promise.all([
      supabase
        .from('follow_up')
        .select('id, medico_id, data_prevista, objetivo')
        .eq('status', 'pendente')
        .order('data_prevista'),
      supabase
        .from('visita')
        .select('id', { count: 'exact', head: true })
        .gte('data', seteDias),
      supabase
        .from('v_medico_resumo')
        .select('medico_id, responsavel_id, dias_sem_visita'),
    ])

  const ids = [...new Set((followups ?? []).map((f) => f.medico_id))]
  const nomes = new Map<string, string>()
  if (ids.length > 0) {
    const { data: meds } = await supabase
      .from('medico')
      .select('id, nome')
      .in('id', ids)
    for (const m of meds ?? []) nomes.set(m.id, m.nome)
  }

  const carteira = (resumo ?? []).filter((m) =>
    isAdmin ? m.responsavel_id !== null : m.responsavel_id === userId
  )
  const semVisita = (dias: number) =>
    carteira.filter((m) => m.dias_sem_visita === null || m.dias_sem_visita > dias)
      .length

  const vencidos = (followups ?? []).filter(
    (f) => f.data_prevista.slice(0, 10) < hoje
  ).length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">Operação</h1>
        <p className="mt-1 text-ink/60">
          Fila de retornos e a saúde da {isAdmin ? 'base' : 'sua carteira'} — para
          nenhum follow-up se perder.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <KpiCard label="Visitas (7 dias)" value={visitasSemana ?? 0} badge="CRM" />
        <KpiCard
          label="Retornos pendentes"
          value={(followups ?? []).length}
          badge="CRM"
        />
        <KpiCard
          label="Retornos vencidos"
          value={vencidos}
          badge="CRM"
          alert={vencidos > 0}
        />
        <KpiCard label="Sem visita +30d" value={semVisita(30)} />
        <KpiCard label="Sem visita +60d" value={semVisita(60)} />
      </div>

      <Panel
        title="Fila de follow-up"
        desc="Pendentes por data prevista — vencidos em vermelho."
      >
        {(followups ?? []).length === 0 ? (
          <p className="py-10 text-center text-ink/50">
            Nenhum retorno pendente. Registre uma visita para agendar o próximo.
          </p>
        ) : (
          <ul className="divide-y divide-ink/5">
            {(followups ?? []).map((f) => {
              const vencido = f.data_prevista.slice(0, 10) < hoje
              return (
                <li
                  key={f.id}
                  className="flex items-center gap-4 py-3 text-sm hover:bg-bg"
                >
                  <span
                    className={`w-24 shrink-0 font-mono font-semibold ${
                      vencido ? 'text-red-600' : 'text-ink'
                    }`}
                  >
                    {fmtData(f.data_prevista)}
                  </span>
                  {vencido && (
                    <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-medium text-white">
                      vencido
                    </span>
                  )}
                  <Link
                    href={`/medicos/${f.medico_id}`}
                    className="font-medium text-ink hover:text-cyan"
                  >
                    {nomes.get(f.medico_id) ?? 'Médico'}
                  </Link>
                  <span className="truncate text-ink/60">
                    {f.objetivo ?? 'Retorno'}
                  </span>
                  <form action={concluirFollowUp} className="ml-auto shrink-0">
                    <input type="hidden" name="id" value={f.id} />
                    <button
                      type="submit"
                      className="rounded-lg border border-ink/15 px-3 py-1 text-xs font-medium text-ink/60 hover:bg-bg"
                    >
                      Concluir
                    </button>
                  </form>
                </li>
              )
            })}
          </ul>
        )}
      </Panel>
    </div>
  )
}
