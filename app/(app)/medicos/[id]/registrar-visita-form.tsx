'use client'

import { useActionState, useEffect, useRef } from 'react'
import { registrarVisita, type FormState } from './visita-actions'

const inputCls =
  'w-full rounded-lg border border-ink/15 px-3 py-2 text-sm text-ink outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/30'

function isoDate(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

export function RegistrarVisitaForm({
  medicoId,
  objetivoInicial,
}: {
  medicoId: string
  objetivoInicial?: string
}) {
  const action = registrarVisita.bind(null, medicoId)
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    action,
    null
  )
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state && 'ok' in state && state.ok) formRef.current?.reset()
  }, [state])

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-ink">Data da visita</span>
          <input
            type="date"
            name="data"
            required
            defaultValue={isoDate(0)}
            className={inputCls}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-ink">
            Retorno (follow-up)<span className="ml-0.5 text-cyan">*</span>
          </span>
          <input
            type="date"
            name="data_prevista"
            required
            defaultValue={isoDate(30)}
            className={inputCls}
          />
        </label>
      </div>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-ink">
          Objetivo do retorno
        </span>
        <input
          name="objetivo"
          defaultValue={objetivoInicial ?? ''}
          placeholder="Ex.: apresentar Vitamina D"
          className={inputCls}
        />
      </label>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-ink">O que foi apresentado</span>
        <textarea name="apresentado" rows={2} className={inputCls} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-ink">Reação do médico</span>
          <textarea name="reacao" rows={2} className={inputCls} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-ink">Próximo passo</span>
          <textarea name="proximo_passo" rows={2} className={inputCls} />
        </label>
      </div>

      {state && 'error' in state && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state && 'ok' in state && state.ok && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          Visita registrada e retorno agendado na fila.
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-cyan px-5 py-2 text-sm font-semibold text-white hover:bg-cyan/90 disabled:opacity-60"
      >
        {pending ? 'Salvando…' : 'Registrar visita + retorno'}
      </button>
    </form>
  )
}
