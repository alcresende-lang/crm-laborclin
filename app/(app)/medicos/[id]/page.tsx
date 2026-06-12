import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { RegistrarVisitaForm } from './registrar-visita-form'
import { DemandaForm } from './demanda-form'
import { alternarDemanda } from './visita-actions'
import type { Demanda, FollowUp, Visita } from '@/lib/supabase/types'

function fmtData(d: string) {
  // d = 'YYYY-MM-DD'
  const [a, m, dia] = d.slice(0, 10).split('-')
  return `${dia}/${m}/${a}`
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

  const [{ data: esp }, { data: resp }, { data: resumo }, { data: visitas }, { data: followups }, { data: demandas }] =
    await Promise.all([
      medico.especialidade_id
        ? supabase
            .from('especialidade')
            .select('nome')
            .eq('id', medico.especialidade_id)
            .single()
        : Promise.resolve({ data: null }),
      medico.responsavel_id
        ? supabase
            .from('profile')
            .select('nome')
            .eq('id', medico.responsavel_id)
            .single()
        : Promise.resolve({ data: null }),
      supabase
        .from('v_medico_resumo')
        .select('total_exames, media_mes, ultima_visita, dias_sem_visita')
        .eq('medico_id', id)
        .single(),
      supabase
        .from('visita')
        .select('*')
        .eq('medico_id', id)
        .order('data', { ascending: false }),
      supabase
        .from('follow_up')
        .select('*')
        .eq('medico_id', id)
        .eq('status', 'pendente')
        .order('data_prevista'),
      supabase
        .from('demanda')
        .select('*')
        .eq('medico_id', id)
        .order('created_at', { ascending: false }),
    ])

  const { data: oportunidades } = medico.especialidade_id
    ? await supabase.rpc('oportunidades_medico', { p_medico: id })
    : { data: null }

  const semEspecialidade = !medico.especialidade_id

  return (
    <div className="space-y-6">
      <Link href="/medicos" className="text-sm text-ink/60 hover:text-cyan">
        ← Médicos
      </Link>

      {/* Cabeçalho / cadastro */}
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-ink">{medico.nome}</h1>
            <p className="mt-1 text-ink/60">
              {esp?.nome ?? (
                <span className="text-amber-600">Especialidade a definir</span>
              )}
              {medico.clinica ? ` · ${medico.clinica}` : ''}
            </p>
          </div>
          <Link
            href={`/medicos/${id}/editar`}
            className="rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan/90"
          >
            Editar cadastro
          </Link>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-3">
          <Campo label="Classe" valor={medico.classe} />
          <Campo label="Região" valor={medico.regiao} />
          <Campo label="Responsável" valor={resp?.nome ?? null} />
          <Campo label="Telefone" valor={medico.telefone} />
          <Campo label="E-mail" valor={medico.email} />
          <Campo label="Endereço" valor={medico.endereco} />
          <Campo
            label="Volume total"
            valor={resumo?.total_exames?.toLocaleString('pt-BR') ?? '0'}
          />
          <Campo
            label="Média/mês"
            valor={resumo?.media_mes?.toLocaleString('pt-BR') ?? '—'}
          />
          <Campo
            label="Dias sem visita"
            valor={resumo?.dias_sem_visita?.toString() ?? '—'}
          />
        </dl>

        {medico.observacoes && (
          <p className="mt-4 rounded-xl bg-bg px-4 py-3 text-sm text-ink/70">
            {medico.observacoes}
          </p>
        )}
      </div>

      {semEspecialidade && (
        <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-700 ring-1 ring-amber-100">
          Defina a <strong>especialidade</strong> para ativar a comparação entre
          pares (painel Oportunidades).{' '}
          <Link href={`/medicos/${id}/editar`} className="font-medium underline">
            Editar agora
          </Link>
        </div>
      )}

      {/* Follow-up agendado em destaque */}
      <FollowUpDestaque followups={followups ?? []} hoje={hoje} />

      {/* >>> PAINEL OPORTUNIDADES <<< */}
      <Oportunidades
        medicoId={id}
        semEspecialidade={semEspecialidade}
        oportunidades={oportunidades ?? []}
      />

      {/* Demandas & objeções */}
      <DemandasPanel medicoId={id} demandas={demandas ?? []} />

      {/* Registrar visita + histórico */}
      <div id="visita" className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5">
        <h2 className="text-lg font-semibold text-ink">Registrar visita</h2>
        {objetivo && (
          <p className="mt-1 text-sm text-cyan">
            Objetivo trazido das Oportunidades: <strong>{objetivo}</strong>
          </p>
        )}
        <p className="mb-4 mt-1 text-sm text-ink/60">
          Ao salvar, um retorno é agendado automaticamente na fila de operação.
        </p>
        <RegistrarVisitaForm medicoId={id} objetivoInicial={objetivo} />

        <HistoricoVisitas visitas={visitas ?? []} />
      </div>
    </div>
  )
}

function FollowUpDestaque({
  followups,
  hoje,
}: {
  followups: FollowUp[]
  hoje: string
}) {
  if (followups.length === 0) return null
  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5">
      <h2 className="mb-3 text-lg font-semibold text-ink">Follow-up agendado</h2>
      <ul className="space-y-2">
        {followups.map((f) => {
          const vencido = f.data_prevista.slice(0, 10) < hoje
          return (
            <li
              key={f.id}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm ${
                vencido
                  ? 'bg-red-50 text-red-700 ring-1 ring-red-100'
                  : 'bg-bg text-ink/80'
              }`}
            >
              <span className="font-semibold">{fmtData(f.data_prevista)}</span>
              {vencido && (
                <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-medium text-white">
                  vencido
                </span>
              )}
              <span>{f.objetivo ?? 'Retorno'}</span>
            </li>
          )
        })}
      </ul>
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
    <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5">
      <div className="mb-1 flex items-center gap-2">
        <h2 className="text-lg font-semibold text-ink">Oportunidades</h2>
        <span className="rounded-full bg-cyan/10 px-2 py-0.5 text-xs font-medium text-cyan">
          vs. pares da especialidade
        </span>
      </div>
      <p className="mb-4 text-sm text-ink/60">
        Exames que os colegas da mesma especialidade pedem bastante e este médico
        pede pouco ou nada — ordenados por prioridade. Leve na próxima visita.
      </p>

      {semEspecialidade ? (
        <div className="rounded-xl bg-bg px-4 py-6 text-center text-sm text-ink/50">
          Defina a especialidade do médico para calcular as oportunidades.
        </div>
      ) : oportunidades.length === 0 ? (
        <div className="rounded-xl bg-bg px-4 py-6 text-center text-sm text-ink/50">
          Nenhuma lacuna relevante encontrada — este médico acompanha os pares
          nos exames comuns da especialidade.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ink/10 text-xs uppercase tracking-wide text-ink/50">
              <tr>
                <th className="py-2 pr-3 font-medium">Exame</th>
                <th className="px-3 py-2 text-right font-medium">Ele pede</th>
                <th className="px-3 py-2 text-right font-medium">
                  Pares (penetração)
                </th>
                <th className="px-3 py-2 text-right font-medium">Média pares</th>
                <th className="px-3 py-2 text-right font-medium">Prioridade</th>
                <th className="py-2 pl-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/5">
              {oportunidades.map((o) => (
                <tr key={o.exame} className="hover:bg-bg">
                  <td className="py-2.5 pr-3 font-medium text-ink">{o.exame}</td>
                  <td className="px-3 py-2.5 text-right text-ink/70">
                    {o.qtd_medico.toLocaleString('pt-BR')}
                  </td>
                  <td className="px-3 py-2.5 text-right text-ink/70">
                    {Math.round(o.penetracao * 100)}%
                  </td>
                  <td className="px-3 py-2.5 text-right text-ink/70">
                    {o.media_qtd_peer.toLocaleString('pt-BR')}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-cyan">
                    {o.score.toLocaleString('pt-BR')}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <Link
                      href={`/medicos/${medicoId}?objetivo=${encodeURIComponent(
                        o.exame
                      )}#visita`}
                      className="whitespace-nowrap rounded-lg border border-cyan/40 px-3 py-1.5 text-xs font-medium text-cyan hover:bg-cyan/5"
                    >
                      Agendar visita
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

function DemandasPanel({
  medicoId,
  demandas,
}: {
  medicoId: string
  demandas: Demanda[]
}) {
  const abertas = demandas.filter((d) => d.status === 'aberta')
  const resolvidas = demandas.filter((d) => d.status === 'resolvida')

  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5">
      <h2 className="mb-1 text-lg font-semibold text-ink">Demandas & objeções</h2>
      <p className="mb-4 text-sm text-ink/60">
        As abertas reaparecem antes da próxima visita.
      </p>

      <DemandaForm medicoId={medicoId} />

      <ul className="mt-4 space-y-2">
        {abertas.map((d) => (
          <DemandaItem key={d.id} d={d} medicoId={medicoId} />
        ))}
        {resolvidas.map((d) => (
          <DemandaItem key={d.id} d={d} medicoId={medicoId} />
        ))}
        {demandas.length === 0 && (
          <li className="rounded-xl bg-bg px-4 py-4 text-center text-sm text-ink/40">
            Nenhuma demanda ou objeção registrada.
          </li>
        )}
      </ul>
    </div>
  )
}

function DemandaItem({ d, medicoId }: { d: Demanda; medicoId: string }) {
  const aberta = d.status === 'aberta'
  return (
    <li
      className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm ${
        aberta ? 'bg-amber-50 ring-1 ring-amber-100' : 'bg-bg'
      }`}
    >
      <span
        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
          d.tipo === 'objecao'
            ? 'bg-red-100 text-red-700'
            : 'bg-cyan/10 text-cyan'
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
        <input
          type="hidden"
          name="novo_status"
          value={aberta ? 'resolvida' : 'aberta'}
        />
        <button
          type="submit"
          className="rounded-lg px-3 py-1 text-xs font-medium text-ink/60 hover:bg-white"
        >
          {aberta ? 'Resolver' : 'Reabrir'}
        </button>
      </form>
    </li>
  )
}

function HistoricoVisitas({ visitas }: { visitas: Visita[] }) {
  if (visitas.length === 0) return null
  return (
    <div className="mt-6 border-t border-ink/10 pt-5">
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink/50">
        Histórico de visitas
      </h3>
      <ul className="space-y-3">
        {visitas.map((v) => (
          <li key={v.id} className="rounded-xl bg-bg px-4 py-3 text-sm">
            <div className="font-medium text-ink">{fmtData(v.data)}</div>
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
                <span className="text-ink/40">Próximo passo:</span>{' '}
                {v.proximo_passo}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Campo({ label, valor }: { label: string; valor: string | null }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-ink/40">{label}</dt>
      <dd className="mt-0.5 text-ink">{valor || '—'}</dd>
    </div>
  )
}
