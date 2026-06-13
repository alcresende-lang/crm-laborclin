import Link from 'next/link'
import { requireProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { KpiCard, Panel } from '@/components/ui'
import { DemandaVisitasChart } from '@/components/charts'
import { scorePrioridade } from '@/lib/prioridade'
import { rotuloMes } from '@/lib/format'

function isoDate(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

export default async function HomePage() {
  const { userId, profile } = await requireProfile()
  const isAdmin = profile?.role === 'admin'
  const supabase = await createClient()
  const hoje = isoDate(0)
  const seteDias = isoDate(-7)

  const [
    { data: resumo },
    { data: imps },
    { data: visitas },
    { data: followups },
    { count: visitasSemana },
    { count: totalMedicos },
    { count: totalExames },
  ] = await Promise.all([
    supabase
      .from('v_medico_resumo')
      .select(
        'medico_id, nome, classe, total_exames, media_mes, dias_sem_visita, responsavel_id'
      ),
    supabase
      .from('importacao')
      .select('competencia, linhas_total, created_at')
      .order('created_at'),
    supabase.from('visita').select('data'),
    supabase
      .from('follow_up')
      .select('id, medico_id, data_prevista, objetivo')
      .eq('status', 'pendente')
      .order('data_prevista')
      .limit(8),
    supabase
      .from('visita')
      .select('id', { count: 'exact', head: true })
      .gte('data', seteDias),
    supabase.from('medico').select('id', { count: 'exact', head: true }),
    supabase.from('exame').select('id', { count: 'exact', head: true }),
  ])

  const carteira = (resumo ?? []).filter((m) =>
    isAdmin ? true : m.responsavel_id === userId
  )

  const exMes = new Map<string, number>()
  for (const i of imps ?? []) {
    exMes.set(i.competencia.slice(0, 7), i.linhas_total)
  }
  const visMes = new Map<string, number>()
  for (const v of visitas ?? []) {
    const k = v.data.slice(0, 7)
    visMes.set(k, (visMes.get(k) ?? 0) + 1)
  }
  const meses = [...new Set([...exMes.keys(), ...visMes.keys()])].sort()
  const serie = meses.map((m) => ({
    mes: m,
    exames: exMes.get(m) ?? 0,
    visitas: visMes.get(m) ?? 0,
  }))
  const ultimo = serie[serie.length - 1]
  const penultimo = serie[serie.length - 2]
  const tendEx =
    ultimo && penultimo && penultimo.exames > 0
      ? Math.round(((ultimo.exames - penultimo.exames) / penultimo.exames) * 100)
      : null

  const classeA = carteira.filter((m) => m.classe === 'A')
  const cobertosA = classeA.filter(
    (m) => m.dias_sem_visita !== null && m.dias_sem_visita <= 60
  ).length
  const coberturaA = classeA.length
    ? Math.round((100 * cobertosA) / classeA.length)
    : 0

  const semVisita30 = carteira.filter(
    (m) => m.dias_sem_visita === null || m.dias_sem_visita > 30
  ).length

  const priorizados = [...carteira]
    .sort((a, b) => scorePrioridade(b) - scorePrioridade(a))
    .slice(0, 5)

  const esfriando = classeA
    .filter((m) => m.dias_sem_visita === null || m.dias_sem_visita > 30)
    .sort((a, b) => b.total_exames - a.total_exames)
    .slice(0, 4)

  const fuIds = [...new Set((followups ?? []).map((f) => f.medico_id))]
  const fuNomes = new Map<string, string>()
  if (fuIds.length > 0) {
    const { data: meds } = await supabase
      .from('medico')
      .select('id, nome')
      .in('id', fuIds)
    for (const m of meds ?? []) fuNomes.set(m.id, m.nome)
  }

  const vencidos = (followups ?? []).filter(
    (f) => f.data_prevista.slice(0, 10) < hoje
  ).length

  const volumeTotal = carteira.reduce((a, m) => a + m.total_exames, 0)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Olá, {profile?.nome?.split(' ')[0] || 'bem-vindo'}.
        </h1>
        <p className="mt-1 text-ink/60">
          Painel comercial — demanda real da base + operação de visitação.
        </p>
      </div>

      {!isAdmin && carteira.length === 0 && (
        <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-700 ring-1 ring-amber-100">
          Sua carteira ainda não tem médicos atribuídos. Peça ao admin para
          definir o responsável nos cadastros.
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 xl:grid-cols-5">
        <KpiCard
          label="Médicos na base"
          value={isAdmin ? (totalMedicos ?? 0) : carteira.length}
          badge="base"
          hint={
            isAdmin
              ? `${(totalExames ?? 0).toLocaleString('pt-BR')} tipos de exame`
              : `${volumeTotal.toLocaleString('pt-BR')} exames na carteira`
          }
        />
        <KpiCard
          label={`Exames importados${ultimo ? ` (${rotuloMes(ultimo.mes)})` : ''}`}
          value={ultimo?.exames.toLocaleString('pt-BR') ?? '—'}
          badge="base"
          hint={
            tendEx === null
              ? 'Importe CSVs mensais'
              : `${tendEx >= 0 ? '+' : ''}${tendEx}% vs. mês anterior`
          }
          alert={tendEx !== null && tendEx < -5}
        />
        <KpiCard
          label="Visitas (7 dias)"
          value={visitasSemana ?? 0}
          badge="CRM"
        />
        <KpiCard
          label="Retornos pendentes"
          value={(followups ?? []).length}
          badge="CRM"
          hint={vencidos > 0 ? `${vencidos} vencidos` : undefined}
          alert={vencidos > 0}
        />
        <KpiCard
          label="Cobertura classe A"
          value={`${coberturaA}%`}
          badge="CRM"
          hint={`${cobertosA}/${classeA.length} visitados ≤60d`}
          alert={classeA.length > 0 && coberturaA < 60}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Demanda × visitas"
          desc="Exames da base (barras) e visitas registradas no CRM."
        >
          {serie.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink/40">
              Sem dados ainda.{' '}
              {isAdmin && (
                <>
                  Importe em{' '}
                  <Link href="/importar" className="text-cyan underline">
                    /importar
                  </Link>
                  .
                </>
              )}
            </p>
          ) : (
            <div className="space-y-2">
              <div className="flex gap-4 text-xs text-ink/50">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-3 rounded-sm bg-cyan" />{' '}
                  exames (base)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-3 rounded-sm bg-ink/40" />{' '}
                  visitas (CRM)
                </span>
              </div>
              <DemandaVisitasChart
                data={serie.map((s) => ({
                  mes: rotuloMes(s.mes),
                  exames: s.exames,
                  visitas: s.visitas,
                }))}
              />
            </div>
          )}
        </Panel>

        <Panel
          title="Alertas"
          desc="Onde o tempo do rep rende mais agora."
          action={
            <Link
              href="/prioridade"
              className="text-sm font-medium text-cyan hover:underline"
            >
              Ver priorização →
            </Link>
          }
        >
          {esfriando.length === 0 && semVisita30 === 0 ? (
            <p className="rounded-xl bg-green-50 px-4 py-4 text-center text-sm text-green-700">
              Carteira saudável — nenhum alerta crítico.
            </p>
          ) : (
            <ul className="space-y-2">
              {esfriando.map((m) => (
                <AlertItem
                  key={m.medico_id}
                  href={`/medicos/${m.medico_id}`}
                  tone="warn"
                  title={`${m.nome} (A)`}
                  text={
                    m.dias_sem_visita === null
                      ? 'Nunca visitado · alto volume'
                      : `Sem visita há ${m.dias_sem_visita} dias · ${m.total_exames.toLocaleString('pt-BR')} exames`
                  }
                />
              ))}
              {semVisita30 > esfriando.length && (
                <AlertItem
                  href="/operacao"
                  tone="info"
                  title={`+${semVisita30 - esfriando.length} médicos sem visita +30d`}
                  text="Veja a fila completa em Operação."
                />
              )}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Próximas visitas sugeridas"
          desc="Ranqueado por volume × classe × tempo sem visita."
          action={
            <Link
              href="/prioridade"
              className="text-sm font-medium text-cyan hover:underline"
            >
              Ver todos →
            </Link>
          }
        >
          {priorizados.length === 0 ? (
            <p className="text-center text-sm text-ink/40">Sem médicos na carteira.</p>
          ) : (
            <ul className="divide-y divide-ink/5">
              {priorizados.map((m) => (
                <li key={m.medico_id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="font-mono text-xs text-ink/40">
                    {scorePrioridade(m)}
                  </span>
                  <Link
                    href={`/medicos/${m.medico_id}`}
                    className="flex-1 font-medium text-ink hover:text-cyan"
                  >
                    {m.nome}
                  </Link>
                  <span className="text-ink/50">
                    {m.dias_sem_visita === null
                      ? 'nunca'
                      : `${m.dias_sem_visita}d`}
                  </span>
                  <span className="font-mono text-ink/70">
                    {m.total_exames.toLocaleString('pt-BR')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Fila de follow-up"
          desc="Retornos combinados nas visitas — priorizados por vencimento."
          action={
            <Link
              href="/operacao"
              className="text-sm font-medium text-cyan hover:underline"
            >
              Operação →
            </Link>
          }
        >
          {(followups ?? []).length === 0 ? (
            <p className="text-center text-sm text-ink/40">
              Nenhum retorno pendente. Registre uma visita para agendar o
              próximo.
            </p>
          ) : (
            <ul className="divide-y divide-ink/5">
              {(followups ?? []).map((f) => {
                const vencido = f.data_prevista.slice(0, 10) < hoje
                const diff = Math.round(
                  (new Date(hoje).getTime() -
                    new Date(f.data_prevista.slice(0, 10)).getTime()) /
                    86400000
                )
                return (
                  <li
                    key={f.id}
                    className="flex flex-wrap items-center gap-2 py-2.5 text-sm"
                  >
                    <FollowBadge vencido={vencido} diff={diff} hoje={hoje} data={f.data_prevista} />
                    <Link
                      href={`/medicos/${f.medico_id}`}
                      className="font-medium text-ink hover:text-cyan"
                    >
                      {fuNomes.get(f.medico_id) ?? 'Médico'}
                    </Link>
                    <span className="text-ink/50">{f.objetivo ?? 'Retorno'}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <QuickLink href="/ranking" title="Ranking" desc="Heatmap exame × médico" />
        <QuickLink href="/medicos" title="Médicos" desc="Carteira completa" />
        <QuickLink href="/operacao" title="Operação" desc="Indicadores + fila" />
      </div>
    </div>
  )
}

function AlertItem({
  href,
  tone,
  title,
  text,
}: {
  href: string
  tone: 'warn' | 'info' | 'ok'
  title: string
  text: string
}) {
  const tones = {
    warn: 'bg-red-50 ring-red-100 text-red-800',
    info: 'bg-cyan/5 ring-cyan/20 text-ink/80',
    ok: 'bg-green-50 ring-green-100 text-green-800',
  }
  return (
    <li>
      <Link
        href={href}
        className={`block rounded-xl px-4 py-3 ring-1 transition hover:opacity-90 ${tones[tone]}`}
      >
        <div className="text-sm font-semibold">{title}</div>
        <div className="mt-0.5 text-xs opacity-80">{text}</div>
      </Link>
    </li>
  )
}

function FollowBadge({
  vencido,
  diff,
  hoje,
  data,
}: {
  vencido: boolean
  diff: number
  hoje: string
  data: string
}) {
  const d = data.slice(0, 10)
  if (vencido) {
    return (
      <span className="rounded-md bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
        vencido {diff}d
      </span>
    )
  }
  if (d === hoje) {
    return (
      <span className="rounded-md bg-cyan/10 px-2 py-0.5 text-[10px] font-bold text-brand-d">
        hoje
      </span>
    )
  }
  const em = Math.round(
    (new Date(d).getTime() - new Date(hoje).getTime()) / 86400000
  )
  return (
    <span className="rounded-md bg-ink/5 px-2 py-0.5 text-[10px] font-bold text-ink/50">
      em {em}d
    </span>
  )
}

function QuickLink({
  href,
  title,
  desc,
}: {
  href: string
  title: string
  desc: string
}) {
  return (
    <Link
      href={href}
      className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ink/5 transition hover:ring-cyan/30"
    >
      <div className="font-serif font-semibold text-ink">{title}</div>
      <div className="mt-0.5 text-sm text-ink/50">{desc}</div>
    </Link>
  )
}
