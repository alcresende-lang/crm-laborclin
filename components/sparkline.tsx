export function Sparkline({
  values,
  className = '',
}: {
  values: number[]
  className?: string
}) {
  if (values.length === 0) return null
  const max = Math.max(1, ...values)
  return (
    <span
      className={`inline-flex h-6 items-end gap-0.5 ${className}`}
      aria-hidden
    >
      {values.map((v, i) => (
        <i
          key={i}
          className="w-1 rounded-sm bg-cyan/85"
          style={{ height: `${Math.max(4, Math.round((20 * v) / max))}px` }}
        />
      ))}
    </span>
  )
}
