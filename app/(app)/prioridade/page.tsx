import Link from 'next/link'
import { requireProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { scorePrioridade } from '@/lib/prioridade'
import { EspFilter } from '../ranking/esp-filter'
import { Panel } from '@/components/ui'
import { PrioridadeScatter } from '@/components/charts'

const CLASSE_COR: Record<string, string> = {
  A: 'bg-cyan/10 text-cyan',
  B: 'bg-amber-100 text-amber-700',
  C: 'bg-ink/10 text-ink/60',
}

function mediana(nums: number[]) {
  if (nums.length === 0) return 0
  const s = [...nums].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2)
}

export default async function PrioridadePage({
  searchParams,
}: {
  searchParams: Promise<{ esp?: string }>
}) {
  const { userId, profile } = await requireProfile()
  const isAdmin = profile?.role === 'admin'
  const { esp } = await searchParams
  const supabase = await createClient()

  const [{ data: resumo }, { data: especialidades }] = await Promise.all([
    supabase
      .from('v_medico_resumo')
      .select(
        'medico_id, nome, especialidade_id, classe, total_exames, media_mes, dias_sem_visita, responsavel_id'
      ),
    supabase.from('especialidade').select('id, nome').order('nome'),
  ])

  const lista = (resumo ?? [])
    .filter((m) => (isAdmin ? true : m.responsavel_id === userId))
    .filter((m) => (esp ? m.especialidade_id === esp : true))
    .map((m) => ({ ...m, score: scorePrioridade(m) }))
    .sort((a, b) => b.score - a.score)

  const scatter = lista.map((m) => ({
    nome: m.nome,
    dias: Math.min(m.dias_sem_visita ?? 75, 90),
    volume: m.total_exames,
    classe: m.classe ?? '—',
  }))
  const medX = mediana(scatter.map((s) => s.dias))
  const medY = mediana(scatter.map((s) => s.volume))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-ink">
            Priorização
          </h1>
          <p className="mt-1 text-ink/60">
            Onde ir primeiro — volume × tempo sem visita. Canto superior direito =
            alto valor e esfriando.
          </p>
        </div>
        <EspFilter
          especialidades={especialidades ?? []}
          value={esp ?? ''}
          basePath="/prioridade"
        />
      </div>

      {lista.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center text-ink/50 shadow-sm ring-1 ring-ink/5">
          Nenhum médico na carteira com esses filtros.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Panel
              title="Matriz de prioridade"
              desc="Cada ponto é um médico · cor = classe · linhas = medianas"
            >
              <PrioridadeScatter data={scatter} medX={medX} medY={medY} />
              <div className="mt-3 flex gap-4 text-xs text-ink/50">
                {(['A', 'B', 'C'] as const).map((c) => (
                  <span key={c} className="flex items-center gap-1.5">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        c === 'A' ? 'bg-cyan' : c === 'B' ? 'bg-amber-400' : 'bg-ink/30'
                      }`}
                    />
                    Classe {c}
                  </span>
                ))}
              </div>
            </Panel>
          </div>

          <Panel title="Top prioridade" desc="Score = valor × classe × dias">
            <ul className="divide-y divide-ink/5">
              {lista.slice(0, 12).map((m, i) => (
                <li key={m.medico_id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="w-5 font-mono text-ink/40">{i + 1}</span>
                  <span className="font-mono font-semibold text-cyan">{m.score}</span>
                  <Link
                    href={`/medicos/${m.medico_id}`}
                    className="min-w-0 flex-1 truncate font-medium text-ink hover:text-cyan"
                    title={m.nome}
                  >
                    {m.nome}
                  </Link>
                  {m.classe && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${CLASSE_COR[m.classe]}`}
                    >
                      {m.classe}
                    </span>
                  )}
                  <Link
                    href={`/medicos/${m.medico_id}#visita`}
                    className="rounded-lg border border-cyan/40 px-2 py-0.5 text-xs font-medium text-cyan hover:bg-cyan/5"
                  >
                    Visitar
                  </Link>
                </li>
              ))}
            </ul>
            {lista.length > 12 && (
              <p className="mt-3 text-center text-xs text-ink/40">
                +{lista.length - 12} médicos na fila
              </p>
            )}
          </Panel>
        </div>
      )}
    </div>
  )
}
