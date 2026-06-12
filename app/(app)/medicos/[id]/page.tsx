import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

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

  const { data: medico } = await supabase
    .from('medico')
    .select('*')
    .eq('id', id)
    .single()

  if (!medico) notFound()

  const [{ data: esp }, { data: resp }, { data: resumo }] = await Promise.all([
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
  ])

  // Painel central: oportunidades vs. pares da especialidade.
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
          <Link
            href={`/medicos/${id}/editar`}
            className="font-medium underline"
          >
            Editar agora
          </Link>
        </div>
      )}

      {/* >>> PAINEL OPORTUNIDADES — o ponto central <<< */}
      <Oportunidades
        medicoId={id}
        semEspecialidade={semEspecialidade}
        oportunidades={oportunidades ?? []}
      />

      {/* Demais painéis — conteúdo entra nas próximas fases */}
      <div id="visita" className="grid gap-4 sm:grid-cols-2">
        <VisitaPanel objetivo={objetivo} />
        <PainelPlaceholder titulo="Follow-up agendado" fase="Fase 6" />
        <PainelPlaceholder titulo="Demandas & objeções" fase="Fase 6" />
        <PainelPlaceholder titulo="Exames que mais pede" fase="próxima" />
      </div>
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

function VisitaPanel({ objetivo }: { objetivo?: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-ink/5">
      <div className="flex items-center justify-between">
        <h2 className="font-medium text-ink">Visitas</h2>
        <span className="rounded-full bg-bg px-2 py-0.5 text-xs text-ink/50">
          Fase 6
        </span>
      </div>
      {objetivo ? (
        <p className="mt-2 text-sm text-ink/70">
          Objetivo selecionado:{' '}
          <strong className="text-ink">{objetivo}</strong>. O registro da visita
          com este objetivo entra na Fase 6.
        </p>
      ) : (
        <p className="mt-2 text-sm text-ink/40">Em breve.</p>
      )}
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

function PainelPlaceholder({ titulo, fase }: { titulo: string; fase: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-ink/5">
      <div className="flex items-center justify-between">
        <h2 className="font-medium text-ink">{titulo}</h2>
        <span className="rounded-full bg-bg px-2 py-0.5 text-xs text-ink/50">
          {fase}
        </span>
      </div>
      <p className="mt-2 text-sm text-ink/40">Em breve.</p>
    </div>
  )
}
