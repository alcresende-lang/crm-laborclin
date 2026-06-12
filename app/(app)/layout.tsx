import Link from 'next/link'
import { requireProfile } from '@/lib/auth'
import { logout } from '@/app/login/actions'

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Gate de sessão (o middleware já redireciona, isto é a segunda trava).
  const { profile } = await requireProfile()
  const isAdmin = profile?.role === 'admin'

  return (
    <div className="min-h-dvh">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-cyan text-sm font-bold text-white">
              L
            </span>
            <span className="font-semibold text-ink">LABORCLIN</span>
          </Link>

          <nav className="flex items-center gap-1 text-sm">
            <Link
              href="/"
              className="rounded-md px-3 py-1.5 text-ink/70 hover:bg-bg hover:text-ink"
            >
              Início
            </Link>
            <Link
              href="/ranking"
              className="rounded-md px-3 py-1.5 text-ink/70 hover:bg-bg hover:text-ink"
            >
              Ranking
            </Link>
            <Link
              href="/medicos"
              className="rounded-md px-3 py-1.5 text-ink/70 hover:bg-bg hover:text-ink"
            >
              Médicos
            </Link>
            <Link
              href="/operacao"
              className="rounded-md px-3 py-1.5 text-ink/70 hover:bg-bg hover:text-ink"
            >
              Operação
            </Link>
            {/* Rotas admin — só aparecem e só são acessíveis para admin. */}
            {isAdmin && (
              <>
                <Link
                  href="/gestao"
                  className="rounded-md px-3 py-1.5 text-ink/70 hover:bg-bg hover:text-ink"
                >
                  Gestão
                </Link>
                <Link
                  href="/importar"
                  className="rounded-md px-3 py-1.5 text-ink/70 hover:bg-bg hover:text-ink"
                >
                  Importar
                </Link>
              </>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-ink/60">
              {profile?.nome || 'Usuário'}
              <span className="ml-1.5 rounded-full bg-cyan/10 px-2 py-0.5 text-xs font-medium text-cyan">
                {isAdmin ? 'admin' : 'consultor'}
              </span>
            </span>
            <form action={logout}>
              <button
                type="submit"
                className="rounded-md px-3 py-1.5 text-ink/70 hover:bg-bg hover:text-ink"
              >
                Sair
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  )
}
