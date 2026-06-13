import Link from 'next/link'
import { requireProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { EspFilter } from './esp-filter'
import { Sparkline } from '@/components/sparkline'
import { BadgeBase } from '@/components/ui'

const TOP_MEDICOS = 15
const TOP_EXAMES = 12

const CLASSE_COR: Record<string, string> = {
  A: 'bg-cyan/10 text-cyan',
  B: 'bg-amber-100 text-amber-700',
  C: 'bg-ink/10 text-ink/60',
}

export default async function RankingPage({
  searchParams,
}: {
  searchParams: Promise<{ esp?: string }>
}) {
  await requireProfile()
  const { esp } = await searchParams
  const supabase = await createClient()

  const [{ data: resumo }, { data: especialidades }, { data: volMes }, { data: convPrin }] =
    await Promise.all([
      supabase
        .from('v_medico_resumo')
        .select('medico_id, nome, especialidade_id, classe, total_exames, media_mes'),
      supabase.from('especialidade').select('id, nome').order('nome'),
      supabase
        .from('v_medico_volume_mes')
        .select('medico_id, competencia, quantidade')
        .order('competencia'),
      supabase
        .from('v_medico_convenio_principal')
        .select('medico_id, convenio, pct'),
    ])

  const espNome = new Map((especialidades ?? []).map((e) => [e.id, e.nome]))

  const mensal = new Map<string, { label: string; value: number }[]>()
  for (const row of volMes ?? []) {
    const key = row.medico_id as string
    const label = (row.competencia as string).slice(0, 10)
    const list = mensal.get(key) ?? []
    list.push({ label, value: row.quantidade as number })
    mensal.set(key, list)
  }
  for (const [, list] of mensal) {
    list.sort((a, b) => a.label.localeCompare(b.label))
  }

  const convenio = new Map(
    (convPrin ?? []).map((c) => [
      c.medico_id as string,
      { sigla: c.convenio as string, pct: c.pct as number },
    ])
  )

  const carteira = (resumo ?? [])
    .filter((m) => (esp ? m.especialidade_id === esp : true))
    .sort((a, b) => b.total_exames - a.total_exames)

  const topMed = carteira.slice(0, TOP_MEDICOS)
  const topMedIds = topMed.map((m) => m.medico_id)

  let topEx: { exame_id: string; exame: string }[] = []
  const cell = new Map<string, number>()
  let maxCell = 0

  if (topMedIds.length > 0) {
    const { data: rank } = await supabase
      .from('v_ranking_exame_medico')
      .select('medico_id, exame_id, exame, total')
      .in('medico_id', topMedIds)

    const exTotal = new Map<string, { exame: string; total: number }>()
    for (const r of rank ?? []) {
      cell.set(`${r.medico_id}|${r.exame_id}`, r.total)
      const cur = exTotal.get(r.exame_id)
      if (cur) cur.total += r.total
      else exTotal.set(r.exame_id, { exame: r.exame, total: r.total })
    }
    topEx = [...exTotal.entries()]
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, TOP_EXAMES)
      .map(([exame_id, v]) => ({ exame_id, exame: v.exame }))

    for (const m of topMed) {
      for (const e of topEx) {
        maxCell = Math.max(maxCell, cell.get(`${m.medico_id}|${e.exame_id}`) ?? 0)
      }
    }
  }

  const semDados = carteira.length === 0 || maxCell === 0

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-ink">Ranking</h1>
          <p className="mt-1 text-ink/60">
            Quem pede o quê — heatmap dos maiores solicitantes e carteira por
            volume.
          </p>
        </div>
        <EspFilter especialidades={especialidades ?? []} value={esp ?? ''} />
      </div>

      {semDados ? (
        <div className="rounded-2xl bg-white p-8 text-center text-ink/50 shadow-sm ring-1 ring-ink/5">
          Sem dados para exibir.{' '}
          {(resumo ?? []).length === 0 ? (
            <>
              Importe um CSV em{' '}
              <Link href="/importar" className="text-cyan underline">
                /importar
              </Link>
              .
            </>
          ) : (
            'Nenhum médico com volume nesta especialidade.'
          )}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ink/5">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="font-serif text-sm font-semibold text-ink">
                Top médicos × top exames
              </h2>
              <BadgeBase>base real</BadgeBase>
            </div>
            <table className="border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 bg-white px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-ink/50">
                    Médico
                  </th>
                  {topEx.map((e) => (
                    <th
                      key={e.exame_id}
                      className="px-2 py-2 text-left align-bottom"
                      title={e.exame}
                    >
                      <div className="w-24 truncate text-xs font-medium text-ink/60">
                        {e.exame}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {topMed.map((m) => (
                  <tr key={m.medico_id}>
                    <td className="sticky left-0 z-10 bg-white px-3 py-1.5">
                      <Link
                        href={`/medicos/${m.medico_id}`}
                        className="whitespace-nowrap font-medium text-ink hover:text-cyan"
                      >
                        {m.nome}
                      </Link>
                    </td>
                    {topEx.map((e) => {
                      const v = cell.get(`${m.medico_id}|${e.exame_id}`) ?? 0
                      const alpha = v === 0 ? 0 : 0.1 + 0.9 * (v / maxCell)
                      return (
                        <td key={e.exame_id} className="px-1 py-1">
                          <div
                            className="flex h-9 min-w-16 items-center justify-center rounded font-mono text-xs"
                            style={{
                              backgroundColor:
                                v === 0
                                  ? 'transparent'
                                  : `rgba(26,166,222,${alpha})`,
                              color: alpha > 0.55 ? '#fff' : '#0B2230',
                            }}
                          >
                            {v > 0 ? v.toLocaleString('pt-BR') : ''}
                          </div>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-ink/40">
              Cor mais forte = mais pedidos · valores reais da base importada
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-ink/5">
            <div className="border-b border-ink/10 px-6 py-4">
              <h2 className="font-serif text-sm font-semibold text-ink">
                Carteira ranqueada por volume
              </h2>
              <p className="text-xs text-ink/50">
                Top {Math.min(100, carteira.length)} por volume · tendência
                mensal e convênio principal — lista completa em /medicos
              </p>
            </div>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-ink/10 text-xs uppercase tracking-wide text-ink/50">
                <tr>
                  <th className="px-4 py-3 font-medium">#</th>
                  <th className="px-4 py-3 font-medium">Médico</th>
                  <th className="px-4 py-3 font-medium">Especialidade</th>
                  <th className="px-4 py-3 font-medium">Classe</th>
                  <th className="px-4 py-3 text-right font-medium">Volume</th>
                  <th className="px-4 py-3 text-right font-medium">Média/mês</th>
                  <th className="px-4 py-3 font-medium">Tendência</th>
                  <th className="px-4 py-3 font-medium">Convênio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/5">
                {carteira.slice(0, 100).map((m, i) => {
                  const cv = convenio.get(m.medico_id)
                  const spark = (mensal.get(m.medico_id) ?? []).map(
                    (p) => p.value
                  )
                  return (
                    <tr key={m.medico_id} className="hover:bg-bg">
                      <td className="px-4 py-2.5 font-mono text-ink/40">
                        {i + 1}
                      </td>
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/medicos/${m.medico_id}`}
                          className="font-medium text-ink hover:text-cyan"
                        >
                          {m.nome}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-ink/70">
                        {m.especialidade_id
                          ? espNome.get(m.especialidade_id) ?? '—'
                          : '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        {m.classe ? (
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium ${CLASSE_COR[m.classe]}`}
                          >
                            {m.classe}
                          </span>
                        ) : (
                          <span className="text-ink/30">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-medium text-ink">
                        {m.total_exames.toLocaleString('pt-BR')}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-ink/70">
                        {m.media_mes?.toLocaleString('pt-BR') ?? '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        <Sparkline values={spark} />
                      </td>
                      <td className="px-4 py-2.5">
                        {cv ? (
                          <span className="rounded-md bg-bg px-2 py-0.5 text-xs font-medium text-ink/70">
                            {cv.sigla} {cv.pct}%
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
