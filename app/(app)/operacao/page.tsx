import Link from 'next/link'
import { requireProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { concluirFollowUp } from './actions'

function isoDate(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

function fmtData(d: string) {
  const [a, m, dia] = d.slice(0, 10).split('-')
  return `${dia}/${m}/${a}`
}

export default async function OperacaoPage() {
  const { userId, profile } = await requireProfile()
  const isAdmin = profile?.role === 'admin'
  const supabase = await createClient()

  const hoje = isoDate(0)
  const seteDias = isoDate(-7)

  const [
    { data: followups },
    { count: visitasSemana },
    { data: resumo },
  ] = await Promise.all([
    // RLS escopa: consultor vê os seus; admin vê todos.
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

  // Nomes dos médicos da fila.
  const ids = [...new Set((followups ?? []).map((f) => f.medico_id))]
  const nomes = new Map<string, string>()
  if (ids.length > 0) {
    const { data: meds } = await supabase
      .from('medico')
      .select('id, nome')
      .in('id', ids)
    for (const m of meds ?? []) nomes.set(m.id, m.nome)
  }

  // Carteira: consultor = sua; admin = todos com responsável definido.
  const carteira = (resumo ?? []).filter((m) =>
    isAdmin ? m.responsavel_id !== null : m.responsavel_id === userId
  )
  const semVisita = (dias: number) =>
    carteira.filter(
      (m) => m.dias_sem_visita === null || m.dias_sem_visita > dias
    ).length

  const vencidos = (followups ?? []).filter(
    (f) => f.data_prevista.slice(0, 10) < hoje
  ).length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Operação</h1>
        <p className="mt-1 text-ink/60">
          Fila de retornos e a saúde da {isAdmin ? 'base' : 'sua carteira'}.
        </p>
      </div>

      {/* Indicadores */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <Indicador label="Visitas (7 dias)" valor={visitasSemana ?? 0} />
        <Indicador label="Retornos pendentes" valor={(followups ?? []).length} />
        <Indicador label="Retornos vencidos" valor={vencidos} alerta={vencidos > 0} />
        <Indicador label="Sem visita +30d" valor={semVisita(30)} />
        <Indicador label="Sem visita +60d" valor={semVisita(60)} />
      </div>

      {/* Fila de follow-up */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-ink/5">
        <div className="border-b border-ink/10 px-6 py-4">
          <h2 className="font-semibold text-ink">Fila de follow-up</h2>
          <p className="text-sm text-ink/50">
            Pendentes por data prevista — vencidos em vermelho.
          </p>
        </div>
        {(followups ?? []).length === 0 ? (
          <p className="px-6 py-10 text-center text-ink/50">
            Nenhum retorno pendente. Registre uma visita para agendar o próximo.
          </p>
        ) : (
          <ul className="divide-y divide-ink/5">
            {(followups ?? []).map((f) => {
              const vencido = f.data_prevista.slice(0, 10) < hoje
              return (
                <li
                  key={f.id}
                  className="flex items-center gap-4 px-6 py-3 text-sm hover:bg-bg"
                >
                  <span
                    className={`w-24 font-semibold ${
                      vencido ? 'text-red-600' : 'text-ink'
                    }`}
                  >
                    {fmtData(f.data_prevista)}
                  </span>
                  {vencido && (
                    <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-medium text-white">
                      vencido
                    </span>
                  )}
                  <Link
                    href={`/medicos/${f.medico_id}`}
                    className="font-medium text-ink hover:text-cyan"
                  >
                    {nomes.get(f.medico_id) ?? 'Médico'}
                  </Link>
                  <span className="text-ink/60">{f.objetivo ?? 'Retorno'}</span>
                  <form action={concluirFollowUp} className="ml-auto">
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
      </div>
    </div>
  )
}

function Indicador({
  label,
  valor,
  alerta,
}: {
  label: string
  valor: number
  alerta?: boolean
}) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ink/5">
      <div
        className={`text-2xl font-semibold ${alerta ? 'text-red-600' : 'text-ink'}`}
      >
        {valor.toLocaleString('pt-BR')}
      </div>
      <div className="text-xs text-ink/60">{label}</div>
    </div>
  )
}
