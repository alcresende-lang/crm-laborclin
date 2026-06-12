'use client'

import { useActionState, useEffect, useRef } from 'react'
import { criarDemanda, type FormState } from './visita-actions'

const inputCls =
  'w-full rounded-lg border border-ink/15 px-3 py-2 text-sm text-ink outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/30'

export function DemandaForm({ medicoId }: { medicoId: string }) {
  const action = criarDemanda.bind(null, medicoId)
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    action,
    null
  )
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state && 'ok' in state && state.ok) formRef.current?.reset()
  }, [state])

  return (
    <form ref={formRef} action={formAction} className="space-y-3">
      <div className="flex gap-2">
        <select name="tipo" defaultValue="demanda" className={`${inputCls} max-w-36`}>
          <option value="demanda">Demanda</option>
          <option value="objecao">Objeção</option>
        </select>
        <input
          name="descricao"
          required
          placeholder="Ex.: precisa de Vitamina D em 24h"
          className={inputCls}
        />
        <button
          type="submit"
          disabled={pending}
          className="whitespace-nowrap rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-white hover:bg-cyan/90 disabled:opacity-60"
        >
          {pending ? '…' : 'Add'}
        </button>
      </div>
      {state && 'error' in state && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
    </form>
  )
}
