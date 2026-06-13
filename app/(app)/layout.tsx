import { requireProfile } from '@/lib/auth'
import { AppShell } from '@/components/app-shell'

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { profile } = await requireProfile()
  const isAdmin = profile?.role === 'admin'

  return (
    <AppShell profileNome={profile?.nome ?? ''} isAdmin={isAdmin}>
      <div className="mx-auto max-w-6xl">{children}</div>
    </AppShell>
  )
}
