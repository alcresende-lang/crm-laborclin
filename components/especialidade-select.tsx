'use client'

import { useState, useTransition } from 'react'
import { setEspecialidade } from '@/app/(app)/medicos/especialidade-actions'

type Opt = { id: string; nome: string }

export function EspecialidadeSelect({
  medicoId,
  value,
  options,
  className = '',
}: {
  medicoId: string
  value: string | null
  options: Opt[]
  className?: string
}) {
  const [val, setVal] = useState(value ?? '')
  const [pending, start] = useTransition()
  const [ok, setOk] = useState<boolean | null>(null)

  return (
    <span className="relative inline-flex items-center">
      <select
        value={val}
        disabled={pending}
        onChange={(e) => {
          const v = e.target.value
          setVal(v)
          setOk(null)
          start(async () => {
            const r = await setEspecialidade(medicoId, v)
            setOk(r.ok)
          })
        }}
        className={
          className ||
          `rounded-lg border px-2 py-1 text-sm outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/30 ${
            val
              ? 'border-ink/15 text-ink'
              : 'border-amber-300 bg-amber-50 text-amber-700'
          } disabled:opacity-60`
        }
      >
        <option value="">— definir —</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nome}
          </option>
        ))}
      </select>
      {pending && <span className="ml-1.5 text-xs text-ink/40">…</span>}
      {ok === true && !pending && (
        <span className="ml-1.5 text-xs text-green">✓</span>
      )}
      {ok === false && !pending && (
        <span className="ml-1.5 text-xs text-red" title="Sem permissão">
          ✕
        </span>
      )}
    </span>
  )
}
