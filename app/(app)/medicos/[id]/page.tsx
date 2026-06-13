import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { Panel } from '@/components/ui'
import {
  DemandaVisitasChart,
  ExamesBarChart,
  ConvenioDonut,
} from '@/components/charts'
import { EspecialidadeSelect } from '@/components/especialidade-select'
import { RegistrarVisitaForm } from './registrar-visita-form'
import { DemandaForm } from './demanda-form'
import { alternarDemanda } from './visita-actions'
import { fmtData, rotuloCompetencia } from '@/lib/format'
import type { Demanda, FollowUp, Visita } from '@/lib/supabase/types'

const CLASSE_COR: Record<string, string> = {
  A: 'bg-cyan/10 text-cyan',
  B: 'bg-amber-100 text-amber-700',
  C: 'bg-ink/10 text-ink/60',
}

export default async function MedicoFichaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ objetivo?: string }>
}) {
  const { id } = await params
  const { objetivo } = await searchParams
  await requireProfile()
  const supabase = await createClient()
  const hoje = new Date().toISOString().slice(0, 10)

  const { data: medico } = await supabase
    .from('medico')
    .select('*')
    .eq('id', id)
    .single()
  if (!medico) notFound()

  const [
    { data: resp },
    { data: resumo },
    { data: visitas },
    { data: followups },
    { data: demandas },
    { data: especialidades },
    { data: solMix },
    { data: convs },
    { data: examesTop },
    { data: volMes },
    { data: convPrin },
  ] = await Promise.all([
    medico.responsavel_id
      ? supabase.from('profile').select('nome').eq('id', medico.responsavel_id).single()
      : Promise.resolve({ data: null }),
    supabase
      .from('v_medico_resumo')
      .select('total_exames, media_mes, ultima_visita, dias_sem_visita')
      .eq('medico_id', id)
      .single(),
    supabase.from('visita').select('*').eq('medico_id', id).order('data', { ascending: false }),
    supabase
      .from('follow_up')
      .select('*')
      .eq('medico_id', id)
      .eq('status', 'pendente')
      .order('data_prevista'),
    supabase.from('demanda').select('*').eq('medico_id', id).order('created_at', { ascending: false }),
    supabase.from('especialidade').select('id, nome').order('nome'),
    supabase.from('solicitacao').select('quantidade, convenio_id').eq('medico_id', id),
    supabase.from('convenio').select('id, sigla'),
    supabase
      .from('v_ranking_exame_medico')
      .select('exame, total')
      .eq('medico_id', id)
      .order('total', { ascending: false })
      .limit(6),
    supabase
      .from('v_medico_volume_mes')
      .select('competencia, quantidade')
      .eq('medico_id', id)
      .order('competencia'),
    supabase
      .from('v_medico_convenio_principal')
      .select('convenio, pct')
      .eq('medico_id', id)
      .maybeSingle(),
  ])

  const { data: oportunidades } = medico.especialidade_id
    ? await supabase.rpc('oportunidades_medico', { p_medico: id })
    : { data: null }

  // Mix de convênio (donut)
  const sigla = new Map((convs ?? []).map((c) => [c.id, c.sigla]))
  const mixMap = new Map<string, number>()
  for (const s of solMix ?? []) {
    const k = sigla.get(s.convenio_id) ?? '—'
    mixMap.set(k, (mixMap.get(k) ?? 0) + s.quantidade)
  }
  const convMix = [...mixMap.entries()]
    .map(([sigla, qtd]) => ({ sigla, qtd }))
    .sort((a, b) => b.qtd - a.qtd)

  // Demanda mensal (área) + visitas por mês (linha)
  const visMes = new Map<string, number>()
  for (const v of visitas ?? []) {
    const k = v.data.slice(0, 7)
    visMes.set(k, (visMes.get(k) ?? 0) + 1)
  }
  const serie = (volMes ?? []).map((r) => ({
    mes: rotuloCompetencia(r.competencia),
    exames: r.quantidade,
    visitas: visMes.get(r.competencia.slice(0, 7)) ?? 0,
  }))

  const examesBars = (examesTop ?? []).map((e) => ({
    exame: e.exame,
    total: e.total,
  }))

  return (
    <div className="space-y-6">
      <Link href="/medicos" className="text-sm text-ink/60 hover:text-cyan">
        ← Médicos
      </Link>

      {/* ===== Cabeçalho cockpit ===== */}
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-2xl font-semibold text-ink">
                {medico.nome}
              </h1>
              {medico.classe && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${CLASSE_COR[medico.classe]}`}
                >
                  Classe {medico.classe}
                </span>
              )}
              {convPrin && (
                <span className="rounded-full bg-bg px-2 py-0.5 text-xs text-ink/60">
                  {convPrin.convenio} {convPrin.pct}%
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm text-ink/60">
              <span className="flex items-center gap-2">
                <span className="text-ink/40">Especialidade:</span>
                <EspecialidadeSelect
                  medicoId={id}
                  value={medico.especialidade_id}
                  options={especialidades ?? []}
                />
              </span>
              {medico.clinica && <span>· {medico.clinica}</span>}
              {medico.regiao && <span>· {medico.regiao}</span>}
              {resp?.nome && <span>· resp. {resp.nome}</span>}
            </div>
          </div>
          <Link
            href={`/medicos/${id}/editar`}
            className="rounded-lg border border-ink/15 px-4 py-2 text-sm font-medium text-ink/70 hover:bg-bg"
          >
            Editar cadastro
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Volume total" value={resumo?.total_exames ?? 0} />
          <Stat label="Média/mês" value={resumo?.media_mes ?? 0} />
          <Stat
            label="Dias sem visita"
            value={resumo?.dias_sem_visita ?? '—'}
            alert={(resumo?.dias_sem_visita ?? 0) > 30}
          />
          <Stat
            label="Última visita"
            value={resumo?.ultima_visita ? fmtData(resumo.ultima_visita) : '—'}
          />
        </div>
      </div>

      {/* ===== Grade equilibrada ===== */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Oportunidades — a estrela (largura total) */}
        <div className="lg:col-span-2">
          <Oportunidades
            medicoId={id}
            semEspecialidade={!medico.especialidade_id}
            oportunidades={oportunidades ?? []}
          />
        </div>

        {/* Análises */}
        <Panel title="Demanda mensal" desc="Exames pedidos (área) × visitas (linha)">
          {serie.length === 0 ? (
            <Vazio>Sem histórico mensal ainda.</Vazio>
          ) : (
            <DemandaVisitasChart data={serie} height={220} />
          )}
        </Panel>

        <Panel title="Mix de convênio" desc="Distribuição do volume por convênio">
          <ConvenioDonut data={convMix} />
        </Panel>

        <Panel title="Exames que mais pede" desc="Top 6 por volume na base">
          <ExamesBarChart data={examesBars} />
        </Panel>

        {/* Follow-up em destaque */}
        <Panel title="Follow-up agendado" desc="Retornos pendentes deste médico">
          <FollowUps followups={followups ?? []} hoje={hoje} />
        </Panel>

        {/* Registrar visita (largura total) */}
        <div id="visita" className="lg:col-span-2">
          <Panel
            title="Registrar visita"
            desc="Ao salvar, um retorno é agendado automaticamente na operação."
          >
            {objetivo && (
              <p className="mb-3 rounded-lg bg-cyan/10 px-3 py-2 text-sm text-brand-d">
                Objetivo trazido das Oportunidades:{' '}
                <strong>{objetivo}</strong>
              </p>
            )}
            <RegistrarVisitaForm medicoId={id} objetivoInicial={objetivo} />
          </Panel>
        </div>

        {/* CRM */}
        <Panel title="Demandas & objeções" desc="As abertas reaparecem antes da próxima visita">
          <DemandaForm medicoId={id} />
          <Demandas demandas={demandas ?? []} medicoId={id} />
        </Panel>

        <Panel title="Histórico de visitas">
          <Historico visitas={visitas ?? []} />
        </Panel>
      </div>
    </div>
  )
}

function Stat({
  label,
  value,
  alert,
}: {
  label: string
  value: string | number
  alert?: boolean
}) {
  return (
    <div className="rounded-xl bg-bg px-4 py-3">
      <div
        className={`font-serif text-xl font-semibold ${alert ? 'text-red-600' : 'text-ink'}`}
      >
        {typeof value === 'number' ? value.toLocaleString('pt-BR') : value}
      </div>
      <div className="text-xs text-ink/50">{label}</div>
    </div>
  )
}

type Oportunidade = {
  exame: string
  qtd_medico: number
  penetracao: number
  media_qtd_peer: number
  score: number
}

function Oportunidades({
  medicoId,
  semEspecialidade,
  oportunidades,
}: {
  medicoId: string
  semEspecialidade: boolean
  oportunidades: Oportunidade[]
}) {
  return (
    <div className="rounded-2xl bg-gradient-to-br from-cyan/8 to-white p-6 shadow-sm ring-1 ring-cyan/20">
      <div className="mb-1 flex items-center gap-2">
        <h2 className="font-serif text-lg font-semibold text-ink">
          Oportunidades
        </h2>
        <span className="rounded-full bg-cyan px-2 py-0.5 text-[10px] font-semibold text-white">
          vs. pares da especialidade
        </span>
      </div>
      <p className="mb-4 text-sm text-ink/60">
        Exames que os colegas da mesma especialidade pedem bastante e este médico
        pede pouco/nada — ordenados por prioridade. Leve na próxima visita.
      </p>

      {semEspecialidade ? (
        <div className="rounded-xl bg-white px-4 py-6 text-center text-sm text-ink/60 ring-1 ring-ink/5">
          Defina a <strong>especialidade</strong> no topo da ficha para calcular
          as oportunidades.
        </div>
      ) : oportunidades.length === 0 ? (
        <div className="rounded-xl bg-white px-4 py-6 text-center text-sm text-ink/50 ring-1 ring-ink/5">
          Este médico acompanha os pares nos exames comuns da especialidade.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-ink/5">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ink/10 text-xs uppercase tracking-wide text-ink/50">
              <tr>
                <th className="px-4 py-2.5 font-medium">Exame</th>
                <th className="px-3 py-2.5 text-right font-medium">Ele pede</th>
                <th className="px-3 py-2.5 text-right font-medium">Pares</th>
                <th className="px-3 py-2.5 text-right font-medium">Média</th>
                <th className="px-3 py-2.5 text-right font-medium">Prioridade</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/5">
              {oportunidades.map((o) => (
                <tr key={o.exame} className="hover:bg-bg">
                  <td className="px-4 py-2.5 font-medium text-ink">{o.exame}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-ink/70">
                    {o.qtd_medico.toLocaleString('pt-BR')}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-ink/70">
                    {Math.round(o.penetracao * 100)}%
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-ink/70">
                    {o.media_qtd_peer.toLocaleString('pt-BR')}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-cyan">
                    {o.score.toLocaleString('pt-BR')}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Link
                      href={`/medicos/${medicoId}?objetivo=${encodeURIComponent(o.exame)}#visita`}
                      className="whitespace-nowrap rounded-lg bg-cyan px-3 py-1.5 text-xs font-medium text-white hover:bg-cyan/90"
                    >
                      Agendar
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function FollowUps({ followups, hoje }: { followups: FollowUp[]; hoje: string }) {
  if (followups.length === 0)
    return <Vazio>Nenhum retorno pendente. Registre uma visita.</Vazio>
  return (
    <ul className="space-y-2">
      {followups.map((f) => {
        const vencido = f.data_prevista.slice(0, 10) < hoje
        return (
          <li
            key={f.id}
            className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm ${
              vencido ? 'bg-red-50 text-red-700 ring-1 ring-red-100' : 'bg-bg text-ink/80'
            }`}
          >
            <span className="font-mono font-semibold">{fmtData(f.data_prevista)}</span>
            {vencido && (
              <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-medium text-white">
                vencido
              </span>
            )}
            <span>{f.objetivo ?? 'Retorno'}</span>
          </li>
        )
      })}
    </ul>
  )
}

function Demandas({
  demandas,
  medicoId,
}: {
  demandas: Demanda[]
  medicoId: string
}) {
  const ordenadas = [...demandas].sort((a, b) =>
    a.status === b.status ? 0 : a.status === 'aberta' ? -1 : 1
  )
  return (
    <ul className="mt-4 space-y-2">
      {ordenadas.map((d) => {
        const aberta = d.status === 'aberta'
        return (
          <li
            key={d.id}
            className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm ${
              aberta ? 'bg-amber-50 ring-1 ring-amber-100' : 'bg-bg'
            }`}
          >
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                d.tipo === 'objecao' ? 'bg-red-100 text-red-700' : 'bg-cyan/10 text-cyan'
              }`}
            >
              {d.tipo === 'objecao' ? 'Objeção' : 'Demanda'}
            </span>
            <span className={aberta ? 'text-ink' : 'text-ink/40 line-through'}>
              {d.descricao}
            </span>
            <form action={alternarDemanda} className="ml-auto">
              <input type="hidden" name="id" value={d.id} />
              <input type="hidden" name="medico_id" value={medicoId} />
              <input type="hidden" name="novo_status" value={aberta ? 'resolvida' : 'aberta'} />
              <button
                type="submit"
                className="rounded-lg px-3 py-1 text-xs font-medium text-ink/60 hover:bg-white"
              >
                {aberta ? 'Resolver' : 'Reabrir'}
              </button>
            </form>
          </li>
        )
      })}
      {demandas.length === 0 && (
        <li className="rounded-xl bg-bg px-4 py-4 text-center text-sm text-ink/40">
          Nenhuma demanda ou objeção registrada.
        </li>
      )}
    </ul>
  )
}

function Historico({ visitas }: { visitas: Visita[] }) {
  if (visitas.length === 0) return <Vazio>Nenhuma visita registrada ainda.</Vazio>
  return (
    <ul className="space-y-3">
      {visitas.map((v) => (
        <li key={v.id} className="rounded-xl bg-bg px-4 py-3 text-sm">
          <div className="font-mono font-medium text-ink">{fmtData(v.data)}</div>
          {v.apresentado && (
            <p className="mt-1 text-ink/70">
              <span className="text-ink/40">Apresentado:</span> {v.apresentado}
            </p>
          )}
          {v.reacao && (
            <p className="text-ink/70">
              <span className="text-ink/40">Reação:</span> {v.reacao}
            </p>
          )}
          {v.proximo_passo && (
            <p className="text-ink/70">
              <span className="text-ink/40">Próximo passo:</span> {v.proximo_passo}
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}

function Vazio({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-28 items-center justify-center rounded-xl bg-bg text-center text-sm text-ink/40">
      {children}
    </div>
  )
}
