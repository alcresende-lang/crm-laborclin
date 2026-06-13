'use client'

import { useRouter } from 'next/navigation'

type Opt = { id: string; nome: string }

export function EspFilter({
  especialidades,
  value,
  basePath = '/ranking',
}: {
  especialidades: Opt[]
  value: string
  basePath?: string
}) {
  const router = useRouter()

  return (
    <label className="flex flex-col gap-1 text-xs text-ink/50">
      Especialidade
      <select
        value={value}
        onChange={(e) => {
          const v = e.target.value
          router.push(v ? `${basePath}?esp=${v}` : basePath)
        }}
        className="rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/30"
      >
        <option value="">Todas</option>
        {especialidades.map((e) => (
          <option key={e.id} value={e.id}>
            {e.nome}
          </option>
        ))}
      </select>
    </label>
  )
}
