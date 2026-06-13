'use client'

import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
  ScatterChart,
  Scatter,
  ReferenceLine,
  LabelList,
} from 'recharts'

const CYAN = '#1AA6DE'
const INK = '#0B2230'
const GRID = '#dce8f0'
const fmt = (n: number) => n.toLocaleString('pt-BR')

const CLASSE_FILL: Record<string, string> = {
  A: '#1AA6DE',
  B: '#EAA21A',
  C: '#9aabb2',
}

// Paleta de tons de cyan p/ donut
const DONUT = ['#1AA6DE', '#0e7baa', '#5fc1e8', '#9bd8f1', '#c7e9f7', '#6a7e89']

function tooltipStyle() {
  return {
    contentStyle: {
      borderRadius: 12,
      border: '1px solid #e2edf3',
      boxShadow: '0 4px 16px rgba(11,34,48,0.08)',
      fontSize: 12,
    },
    labelStyle: { color: INK, fontWeight: 600 },
  }
}

// ---- Demanda (área) × Visitas (linha) ----
export function DemandaVisitasChart({
  data,
  height = 240,
}: {
  data: { mes: string; exames: number; visitas: number }[]
  height?: number
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
        <defs>
          <linearGradient id="gradExames" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={CYAN} stopOpacity={0.3} />
            <stop offset="100%" stopColor={CYAN} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
        <XAxis
          dataKey="mes"
          tick={{ fontSize: 11, fill: '#6a7e89' }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          yAxisId="l"
          tick={{ fontSize: 11, fill: '#6a7e89' }}
          axisLine={false}
          tickLine={false}
          width={44}
          tickFormatter={fmt}
        />
        <YAxis yAxisId="r" orientation="right" hide />
        <Tooltip formatter={(v) => fmt(Number(v))} {...tooltipStyle()} />
        <Area
          yAxisId="l"
          type="monotone"
          dataKey="exames"
          name="Exames"
          stroke={CYAN}
          strokeWidth={2.5}
          fill="url(#gradExames)"
        />
        <Line
          yAxisId="r"
          type="monotone"
          dataKey="visitas"
          name="Visitas"
          stroke={INK}
          strokeWidth={2}
          dot={{ r: 3, fill: INK }}
        />
      </ComposedChart>
    </ResponsiveContainer>
  )
}

// ---- Exames que mais pede (barras horizontais) ----
export function ExamesBarChart({
  data,
  height = 220,
}: {
  data: { exame: string; total: number }[]
  height?: number
}) {
  if (data.length === 0)
    return <Vazio>Nenhum exame para este médico ainda.</Vazio>
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        layout="vertical"
        data={data}
        margin={{ top: 0, right: 36, left: 0, bottom: 0 }}
        barCategoryGap={6}
      >
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="exame"
          width={120}
          tick={{ fontSize: 11, fill: INK }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip formatter={(v) => fmt(Number(v))} cursor={{ fill: '#f0f6fa' }} {...tooltipStyle()} />
        <Bar dataKey="total" fill={CYAN} radius={[0, 6, 6, 0]}>
          <LabelList
            dataKey="total"
            position="right"
            formatter={(v) => fmt(Number(v))}
            style={{ fontSize: 11, fill: '#6a7e89' }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

// ---- Mix de convênio (donut) ----
export function ConvenioDonut({
  data,
  height = 200,
}: {
  data: { sigla: string; qtd: number }[]
  height?: number
}) {
  if (data.length === 0) return <Vazio>Sem convênios para este médico.</Vazio>
  return (
    <div className="flex items-center gap-4">
      <ResponsiveContainer width="55%" height={height}>
        <PieChart>
          <Pie
            data={data}
            dataKey="qtd"
            nameKey="sigla"
            innerRadius={48}
            outerRadius={78}
            paddingAngle={2}
            stroke="none"
          >
            {data.map((_, i) => (
              <Cell key={i} fill={DONUT[i % DONUT.length]} />
            ))}
          </Pie>
          <Tooltip formatter={(v) => fmt(Number(v))} {...tooltipStyle()} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="flex-1 space-y-1.5 text-sm">
        {data.slice(0, 6).map((d, i) => (
          <li key={d.sigla} className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-sm"
              style={{ backgroundColor: DONUT[i % DONUT.length] }}
            />
            <span className="truncate text-ink/80">{d.sigla}</span>
            <span className="ml-auto font-mono text-xs text-ink/50">
              {fmt(d.qtd)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---- Matriz de prioridade (scatter: dias sem visita × volume) ----
export function PrioridadeScatter({
  data,
  medX,
  medY,
  height = 360,
}: {
  data: { nome: string; dias: number; volume: number; classe: string }[]
  medX: number
  medY: number
  height?: number
}) {
  const byClasse: Record<string, typeof data> = { A: [], B: [], C: [], '—': [] }
  for (const d of data) (byClasse[d.classe] ?? byClasse['—']).push(d)

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ScatterChart margin={{ top: 16, right: 24, left: 4, bottom: 24 }}>
        <CartesianGrid stroke={GRID} />
        <XAxis
          type="number"
          dataKey="dias"
          name="Dias sem visita"
          tick={{ fontSize: 11, fill: '#6a7e89' }}
          tickLine={false}
          label={{
            value: 'dias sem visita →',
            position: 'insideBottomRight',
            offset: -8,
            fontSize: 11,
            fill: '#6a7e89',
          }}
        />
        <YAxis
          type="number"
          dataKey="volume"
          name="Volume"
          tick={{ fontSize: 11, fill: '#6a7e89' }}
          tickLine={false}
          tickFormatter={fmt}
          label={{
            value: 'volume ↑',
            position: 'insideTopLeft',
            fontSize: 11,
            fill: '#6a7e89',
          }}
        />
        <ReferenceLine x={medX} stroke="#b9ccd6" strokeDasharray="4 4" />
        <ReferenceLine y={medY} stroke="#b9ccd6" strokeDasharray="4 4" />
        <Tooltip
          cursor={{ strokeDasharray: '3 3' }}
          formatter={(v) => fmt(Number(v))}
          labelFormatter={() => ''}
          content={({ payload }) => {
            const p = payload?.[0]?.payload as
              | { nome: string; dias: number; volume: number; classe: string }
              | undefined
            if (!p) return null
            return (
              <div className="rounded-xl border border-[#e2edf3] bg-white px-3 py-2 text-xs shadow-md">
                <div className="font-semibold text-ink">{p.nome}</div>
                <div className="text-ink/60">
                  classe {p.classe} · {fmt(p.volume)} exames · {p.dias}d sem
                  visita
                </div>
              </div>
            )
          }}
        />
        {(['A', 'B', 'C', '—'] as const).map((c) => (
          <Scatter
            key={c}
            name={`Classe ${c}`}
            data={byClasse[c]}
            fill={CLASSE_FILL[c] ?? '#9aabb2'}
            fillOpacity={0.8}
          />
        ))}
      </ScatterChart>
    </ResponsiveContainer>
  )
}

function Vazio({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-32 items-center justify-center rounded-xl bg-bg text-sm text-ink/40">
      {children}
    </div>
  )
}
