'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LaborclinBrand } from './laborclin-logo'
import { iniciais } from '@/lib/format'
import { logout } from '@/app/login/actions'

const NAV = [
  { href: '/', label: 'Painel', icon: '◫' },
  { href: '/ranking', label: 'Ranking', icon: '▦' },
  { href: '/medicos', label: 'Médicos', icon: '◉' },
  { href: '/prioridade', label: 'Prioridade', icon: '◎' },
  { href: '/operacao', label: 'Operação', icon: '◷' },
] as const

const NAV_ADMIN = [
  { href: '/gestao', label: 'Gestão', icon: '◈' },
  { href: '/importar', label: 'Importar', icon: '↑' },
] as const

export function AppShell({
  children,
  profileNome,
  isAdmin,
}: {
  children: React.ReactNode
  profileNome: string
  isAdmin: boolean
}) {
  const pathname = usePathname()

  return (
    <div className="flex min-h-dvh">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-ink/10 bg-white lg:flex">
        <div className="border-b border-ink/10 px-5 py-5">
          <Link href="/">
            <LaborclinBrand />
          </Link>
        </div>

        <nav className="flex flex-1 flex-col gap-0.5 p-3">
          {NAV.map((item) => (
            <NavLink
              key={item.href}
              {...item}
              active={pathname === item.href}
            />
          ))}
          {isAdmin && (
            <>
              <div className="my-2 border-t border-ink/10 pt-2">
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink/40">
                  Admin
                </p>
              </div>
              {NAV_ADMIN.map((item) => (
                <NavLink
                  key={item.href}
                  {...item}
                  active={pathname === item.href}
                />
              ))}
            </>
          )}
        </nav>

        <div className="border-t border-ink/10 p-4">
          <div className="rounded-xl bg-bg px-3 py-3 text-xs text-ink/60">
            <div className="mb-1 font-medium uppercase tracking-wide text-ink/40">
              CRM Comercial
            </div>
            Visitação médica · demanda real + follow-up
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-ink/10 bg-white/95 backdrop-blur">
          <div className="flex items-center gap-4 px-4 py-3 lg:px-8">
            <Link href="/" className="lg:hidden">
              <LaborclinBrand compact />
            </Link>

            <nav className="flex flex-1 gap-1 overflow-x-auto text-sm lg:hidden">
              {[...NAV, ...(isAdmin ? NAV_ADMIN : [])].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1.5 ${
                    pathname === item.href
                      ? 'bg-cyan/10 font-medium text-cyan'
                      : 'text-ink/60'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="ml-auto flex items-center gap-3 text-sm">
              <span className="hidden text-ink/60 sm:inline">
                {profileNome || 'Usuário'}
              </span>
              <span className="rounded-full bg-cyan/10 px-2 py-0.5 text-xs font-medium text-cyan">
                {isAdmin ? 'admin' : 'consultor'}
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-full bg-ink text-xs font-semibold text-white">
                {iniciais(profileNome || 'U')}
              </span>
              <form action={logout}>
                <button
                  type="submit"
                  className="rounded-md px-2 py-1 text-ink/60 hover:bg-bg hover:text-ink"
                >
                  Sair
                </button>
              </form>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  )
}

function NavLink({
  href,
  label,
  icon,
  active,
}: {
  href: string
  label: string
  icon: string
  active: boolean
}) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition ${
        active
          ? 'bg-cyan/10 font-medium text-cyan'
          : 'text-ink/70 hover:bg-bg hover:text-ink'
      }`}
    >
      <span className="w-4 text-center text-xs opacity-70">{icon}</span>
      {label}
    </Link>
  )
}
