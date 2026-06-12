import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

export default async function MedicoFichaPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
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
          pares (painel Oportunidades, Fase 5).{' '}
          <Link
            href={`/medicos/${id}/editar`}
            className="font-medium underline"
          >
            Editar agora
          </Link>
        </div>
      )}

      {/* Estrutura dos painéis — conteúdo entra nas próximas fases */}
      <div className="grid gap-4 sm:grid-cols-2">
        <PainelPlaceholder titulo="Demanda real (por mês)" fase="Fase 4" />
        <PainelPlaceholder titulo="Exames que mais pede" fase="Fase 4" />
        <PainelPlaceholder titulo="Oportunidades (vs. pares)" fase="Fase 5" />
        <PainelPlaceholder titulo="Visitas" fase="Fase 6" />
        <PainelPlaceholder titulo="Follow-up agendado" fase="Fase 6" />
        <PainelPlaceholder titulo="Demandas & objeções" fase="Fase 6" />
      </div>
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
