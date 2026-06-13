export function ExamesBars({
  items,
}: {
  items: { label: string; value: number }[]
}) {
  if (items.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-ink/40">
        Nenhum exame registrado na base.
      </p>
    )
  }

  const max = Math.max(1, ...items.map((i) => i.value))

  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div key={item.label} className="flex items-center gap-3 text-sm">
          <span
            className="w-36 shrink-0 truncate text-ink/80"
            title={item.label}
          >
            {item.label}
          </span>
          <div className="h-3.5 flex-1 overflow-hidden rounded bg-bg">
            <div
              className="h-full rounded bg-cyan"
              style={{ width: `${(100 * item.value) / max}%` }}
            />
          </div>
          <span className="w-10 shrink-0 text-right font-mono text-xs text-ink/50">
            {item.value.toLocaleString('pt-BR')}
          </span>
        </div>
      ))}
    </div>
  )
}
