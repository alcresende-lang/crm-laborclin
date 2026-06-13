import { rotuloCompetencia } from '@/lib/format'

type Point = { label: string; value: number }

export function MiniAreaChart({
  points,
  height = 110,
}: {
  points: Point[]
  height?: number
}) {
  if (points.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-xl bg-bg text-sm text-ink/40"
        style={{ height }}
      >
        Sem histórico mensal
      </div>
    )
  }

  const w = 280
  const h = 100
  const pad = 8
  const max = Math.max(1, ...points.map((p) => p.value))
  const step = points.length > 1 ? (w - pad * 2) / (points.length - 1) : 0

  const coords = points.map((p, i) => ({
    x: pad + i * step,
    y: pad + (h - pad * 2) * (1 - p.value / max),
  }))

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x},${c.y}`)
    .join(' ')

  const areaPath = `${linePath} L${coords[coords.length - 1].x},${h} L${coords[0].x},${h} Z`

  return (
    <div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        height={height}
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1AA6DE" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#1AA6DE" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#areaGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke="#1AA6DE"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="flex justify-between font-mono text-[10px] text-ink/50">
        {points.map((p) => (
          <span key={p.label}>
            {rotuloCompetencia(p.label)} {p.value.toLocaleString('pt-BR')}
          </span>
        ))}
      </div>
    </div>
  )
}
