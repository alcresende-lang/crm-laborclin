import { requireAdmin } from '@/lib/auth'

// Stub admin (Fase 1): valida que só admin acessa.
// A tela real de importação de CSV entra na Fase 2.
export default async function ImportarPage() {
  await requireAdmin()

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-ink">Importar CSV</h1>
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5">
        <p className="text-sm text-ink/70">
          Área restrita a administradores. A importação de competência (mês) com
          upsert idempotente em <code>solicitacao</code> entra na Fase 2.
        </p>
      </div>
    </div>
  )
}
