import { requireProfile } from '@/lib/auth'

export default async function HomePage() {
  const { profile } = await requireProfile()
  const isAdmin = profile?.role === 'admin'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">
          Olá, {profile?.nome || 'bem-vindo'}.
        </h1>
        <p className="mt-1 text-ink/60">
          CRM Comercial LABORCLIN — visitação e fidelização de médicos
          solicitantes.
        </p>
      </div>

      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5">
        <p className="text-sm text-ink/70">
          Você está logado como{' '}
          <strong className="text-ink">
            {isAdmin ? 'administrador' : 'consultor'}
          </strong>
          .{' '}
          {isAdmin
            ? 'Você tem acesso à importação de CSV e à gestão.'
            : 'Você acompanha a sua carteira de médicos.'}
        </p>
        <p className="mt-3 text-sm text-ink/50">
          As telas de ranking, médicos, oportunidades e operação chegam nas
          próximas fases.
        </p>
      </div>
    </div>
  )
}
