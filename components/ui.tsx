export function KpiCard({
  label,
  value,
  hint,
  alert,
  badge,
}: {
  label: string
  value: string | number
  hint?: string
  alert?: boolean
  badge?: string
}) {
  return (
    <div
      className={`rounded-2xl bg-white p-5 shadow-sm ring-1 ${
        alert ? 'ring-red-200 bg-red-50/40' : 'ring-ink/5'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-xs text-ink/60">{label}</div>
        {badge && (
          <span className="rounded-full bg-cyan/10 px-2 py-0.5 text-[10px] font-medium text-cyan">
            {badge}
          </span>
        )}
      </div>
      <div
        className={`mt-1 font-serif text-2xl font-semibold ${
          alert ? 'text-red-600' : 'text-ink'
        }`}
      >
        {typeof value === 'number' ? value.toLocaleString('pt-BR') : value}
      </div>
      {hint && (
        <div
          className={`mt-1 text-xs ${alert ? 'text-red-600' : 'text-ink/40'}`}
        >
          {hint}
        </div>
      )}
    </div>
  )
}

export function Panel({
  title,
  desc,
  children,
  action,
}: {
  title: string
  desc?: string
  children: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-ink/5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 px-6 py-4">
        <div>
          <h2 className="font-serif text-base font-semibold text-ink">
            {title}
          </h2>
          {desc && <p className="mt-0.5 text-sm text-ink/50">{desc}</p>}
        </div>
        {action}
      </div>
      <div className="p-6">{children}</div>
    </div>
  )
}

export function BadgeBase({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan/10 px-2 py-0.5 text-[10px] font-semibold text-brand-d">
      <span className="h-1.5 w-1.5 rounded-full bg-cyan" />
      {children}
    </span>
  )
}

export function BadgeCrm({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/5 px-2 py-0.5 text-[10px] font-semibold text-ink/50">
      <span className="h-1.5 w-1.5 rounded-full border border-ink/30 bg-white" />
      {children}
    </span>
  )
}
