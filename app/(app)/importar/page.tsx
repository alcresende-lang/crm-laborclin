import { requireAdmin } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { ImportForm } from './import-form'
import { BadgeBase } from '@/components/ui'

const MAPEAMENTO = [
  {
    coluna: 'Sigla convênio',
    campo: 'Convênio',
    desc: 'dimensão de plano/operadora',
  },
  {
    coluna: 'Nome médico',
    campo: 'Médico solicitante',
    desc: 'chave da carteira comercial',
  },
  {
    coluna: 'Descrição exame',
    campo: 'Exame',
    desc: 'base do ranking exame × médico',
  },
]

export default async function ImportarPage() {
  await requireAdmin()
  const supabase = await createClient()

  const [
    { count: medicos },
    { count: exames },
    { count: convenios },
    { data: imps },
  ] = await Promise.all([
    supabase.from('medico').select('id', { count: 'exact', head: true }),
    supabase.from('exame').select('id', { count: 'exact', head: true }),
    supabase.from('convenio').select('id', { count: 'exact', head: true }),
    supabase
      .from('importacao')
      .select('competencia, linhas_total, arquivo, created_at')
      .order('created_at', { ascending: false })
      .limit(5),
  ])

  const totalLinhas = (imps ?? []).reduce((a, i) => a + (i.linhas_total ?? 0), 0)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Importar CSV
        </h1>
        <p className="mt-1 text-ink/60">
          A porta de entrada. O Álvaro exporta o relatório do sistema e sobe o
          CSV — o sistema lê só as colunas que importam, pelo nome original.
        </p>
      </div>

      {(medicos ?? 0) > 0 && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi n={totalLinhas} label="exames importados (soma dos meses)" />
          <Kpi n={medicos ?? 0} label="médicos" />
          <Kpi n={exames ?? 0} label="tipos de exame" />
          <Kpi n={convenios ?? 0} label="convênios" />
        </div>
      )}

      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5">
        <h2 className="font-serif text-base font-semibold text-ink">
          Mapeamento das colunas
        </h2>
        <p className="mt-1 text-sm text-ink/50">
          O relatório pode vir com ~40 colunas — só estas três são usadas.
        </p>
        <div className="mt-4 space-y-3">
          {MAPEAMENTO.map((m) => (
            <div key={m.coluna} className="flex flex-wrap items-center gap-3">
              <code className="rounded-lg bg-ink px-3 py-2 font-mono text-sm text-cyan/90">
                {m.coluna}
              </code>
              <span className="text-ink/30">→</span>
              <div>
                <div className="text-sm font-semibold text-ink">{m.campo}</div>
                <div className="text-xs text-ink/50">{m.desc}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-100">
          <span>⚠</span>
          <div>
            <strong>Especialidade não vem no relatório.</strong> O campo fica
            pronto para preenchimento manual por médico, sem travar a importação.
          </div>
        </div>
      </div>

      <ImportForm />

      {(imps ?? []).length > 0 && (
        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5">
          <h2 className="mb-4 font-serif text-base font-semibold text-ink">
            Últimas importações
          </h2>
          <ul className="divide-y divide-ink/5 text-sm">
            {imps!.map((imp) => (
              <li
                key={`${imp.competencia}-${imp.created_at}`}
                className="flex flex-wrap items-center gap-3 py-2.5"
              >
                <BadgeBase>
                  {imp.competencia.slice(0, 7).replace('-', '/')}
                </BadgeBase>
                <span className="font-medium text-ink">{imp.arquivo}</span>
                <span className="ml-auto font-mono text-ink/50">
                  {(imp.linhas_total ?? 0).toLocaleString('pt-BR')} linhas
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function Kpi({ n, label }: { n: number; label: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-ink/5">
      <div className="font-serif text-2xl font-semibold text-ink">
        {n.toLocaleString('pt-BR')}
      </div>
      <div className="text-xs text-ink/60">{label}</div>
    </div>
  )
}
