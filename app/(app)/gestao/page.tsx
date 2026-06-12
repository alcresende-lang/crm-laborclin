import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

const MESES = [
  'jan', 'fev', 'mar', 'abr', 'mai', 'jun',
  'jul', 'ago', 'set', 'out', 'nov', 'dez',
]

function rotuloMes(ym: string) {
  const [ano, mes] = ym.split('-')
  return `${MESES[Number(mes) - 1]}/${ano.slice(2)}`
}

export default async function GestaoPage() {
  await requireAdmin()
  const supabase = await createClient()
  const mesAtual = new Date().toISOString().slice(0, 7)

  const [{ data: imps }, { data: vis }, { data: resumo }, { data: fus }] =
    await Promise.all([
      // Ordenado por created_at: o último import de cada competência vence.
      supabase
        .from('importacao')
        .select('competencia, linhas_total, created_at')
        .order('created_at'),
      supabase.from('visita').select('data'),
      supabase
        .from('v_medico_resumo')
        .select('medico_id, nome, classe, total_exames, dias_sem_visita'),
      supabase.from('follow_up').select('status'),
    ])

  // Exames atribuídos por mês (último import de cada competência).
  const exMes = new Map<string, number>() // 'YYYY-MM' -> linhas_total
  for (const i of imps ?? []) {
    exMes.set(i.competencia.slice(0, 7), i.linhas_total)
  }

  // Visitas por mês.
  const visMes = new Map<string, number>()
  for (const v of vis ?? []) {
    const k = v.data.slice(0, 7)
    visMes.set(k, (visMes.get(k) ?? 0) + 1)
  }

  const meses = [
    ...new Set([...exMes.keys(), ...visMes.keys()]),
  ].sort()

  const serie = meses.map((m) => ({
    mes: m,
    exames: exMes.get(m) ?? 0,
    visitas: visMes.get(m) ?? 0,
  }))
  const maxEx = Math.max(1, ...serie.map((s) => s.exames))
  const maxVis = Math.max(1, ...serie.map((s) => s.visitas))

  // KPIs
  const ultimo = serie[serie.length - 1]
  const penultimo = serie[serie.length - 2]
  const tendEx =
    ultimo && penultimo && penultimo.exames > 0
      ? Math.round(((ultimo.exames - penultimo.exames) / penultimo.exames) * 100)
      : null

  const classeA = (resumo ?? []).filter((m) => m.classe === 'A')
  const cobertosA = classeA.filter(
    (m) => m.dias_sem_visita !== null && m.dias_sem_visita <= 60
  ).length
  const coberturaA = classeA.length
    ? Math.round((100 * cobertosA) / classeA.length)
    : 0

  const totalFu = (fus ?? []).length
  const feitos = (fus ?? []).filter((f) => f.status === 'feito').length
  const conversao = totalFu ? Math.round((100 * feitos) / totalFu) : 0

  // Alerta: médicos A esfriando (sem visita +30d ou nunca), por volume.
  const esfriando = classeA
    .filter((m) => m.dias_sem_visita === null || m.dias_sem_visita > 30)
    .sort((a, b) => b.total_exames - a.total_exames)
    .slice(0, 8)

  const semDados = (imps ?? []).length === 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Gestão</h1>
        <p className="mt-1 text-ink/60">A saúde da operação num relance.</p>
      </div>

      {semDados && (
        <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-700 ring-1 ring-amber-100">
          Ainda não há importações. Suba um CSV em{' '}
          <Link href="/importar" className="font-medium underline">
            /importar
          </Link>{' '}
          para popular os indicadores.
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi
          label={`Exames atribuídos${ultimo ? ` (${rotuloMes(ultimo.mes)})` : ''}`}
          valor={ultimo?.exames.toLocaleString('pt-BR') ?? '—'}
          rodape={
            tendEx === null
              ? undefined
              : `${tendEx >= 0 ? '+' : ''}${tendEx}% vs. mês anterior`
          }
          rodapeAlerta={tendEx !== null && tendEx < 0}
        />
        <Kpi
          label="Visitas no mês"
          valor={(visMes.get(mesAtual) ?? 0).toLocaleString('pt-BR')}
        />
        <Kpi
          label="Cobertura carteira A"
          valor={`${coberturaA}%`}
          rodape={`${cobertosA}/${classeA.length} médicos A visitados ≤60d`}
          rodapeAlerta={classeA.length > 0 && coberturaA < 60}
        />
        <Kpi
          label="Conversão de retornos"
          valor={`${conversao}%`}
          rodape={`${feitos}/${totalFu} follow-ups concluídos`}
        />
      </div>

      {/* Tendência demanda × visitas */}
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5">
        <h2 className="mb-4 font-semibold text-ink">
          Tendência — demanda × visitas
        </h2>
        {serie.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink/40">Sem dados ainda.</p>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-4 text-xs text-ink/50">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-3 rounded-sm bg-cyan" /> exames
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-3 rounded-sm bg-ink/40" />{' '}
                visitas
              </span>
            </div>
            {serie.map((s) => (
              <div key={s.mes} className="flex items-center gap-3 text-sm">
                <span className="w-14 shrink-0 text-ink/60">
                  {rotuloMes(s.mes)}
                </span>
                <div className="grow space-y-1">
                  <Barra
                    cor="bg-cyan"
                    pct={(s.exames / maxEx) * 100}
                    valor={s.exames.toLocaleString('pt-BR')}
                  />
                  <Barra
                    cor="bg-ink/40"
                    pct={(s.visitas / maxVis) * 100}
                    valor={s.visitas.toLocaleString('pt-BR')}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Alerta: A esfriando */}
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5">
        <h2 className="mb-1 font-semibold text-ink">Médicos A esfriando</h2>
        <p className="mb-4 text-sm text-ink/60">
          Classe A com mais de 30 dias sem visita (ou nunca visitados),
          priorizados por volume.
        </p>
        {esfriando.length === 0 ? (
          <p className="rounded-xl bg-bg px-4 py-4 text-center text-sm text-ink/40">
            Nenhum médico A esfriando. 👏
          </p>
        ) : (
          <ul className="divide-y divide-ink/5">
            {esfriando.map((m) => (
              <li
                key={m.medico_id}
                className="flex items-center gap-3 py-2.5 text-sm"
              >
                <Link
                  href={`/medicos/${m.medico_id}`}
                  className="font-medium text-ink hover:text-cyan"
                >
                  {m.nome}
                </Link>
                <span className="ml-auto text-ink/60">
                  {m.dias_sem_visita === null
                    ? 'nunca visitado'
                    : `${m.dias_sem_visita} dias`}
                </span>
                <span className="w-20 text-right font-medium text-ink">
                  {m.total_exames.toLocaleString('pt-BR')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function Kpi({
  label,
  valor,
  rodape,
  rodapeAlerta,
}: {
  label: string
  valor: string
  rodape?: string
  rodapeAlerta?: boolean
}) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-ink/5">
      <div className="text-xs text-ink/60">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-ink">{valor}</div>
      {rodape && (
        <div
          className={`mt-1 text-xs ${rodapeAlerta ? 'text-red-600' : 'text-ink/40'}`}
        >
          {rodape}
        </div>
      )}
    </div>
  )
}

function Barra({
  cor,
  pct,
  valor,
}: {
  cor: string
  pct: number
  valor: string
}) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-3 grow overflow-hidden rounded-sm bg-bg">
        <div
          className={`h-full ${cor}`}
          style={{ width: `${Math.max(2, pct)}%` }}
        />
      </div>
      <span className="w-14 shrink-0 text-right text-xs text-ink/50">
        {valor}
      </span>
    </div>
  )
}
