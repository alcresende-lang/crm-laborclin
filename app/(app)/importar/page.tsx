import { requireAdmin } from '@/lib/auth'
import { ImportForm } from './import-form'

export default async function ImportarPage() {
  await requireAdmin()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Importar CSV</h1>
        <p className="mt-1 text-ink/60">
          Suba o arquivo do mês e escolha a competência. A gravação é idempotente.
        </p>
      </div>
      <ImportForm />
    </div>
  )
}
