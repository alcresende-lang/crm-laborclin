'use client'

import { useActionState } from 'react'
import { updateMedico, type EditMedicoState } from './actions'
import type { Medico } from '@/lib/supabase/types'

type Opt = { id: string; nome: string }

export function EditarMedicoForm({
  id,
  medico,
  especialidades,
  profiles,
}: {
  id: string
  medico: Medico
  especialidades: Opt[]
  profiles: Opt[]
}) {
  const action = updateMedico.bind(null, id)
  const [state, formAction, pending] = useActionState<EditMedicoState, FormData>(
    action,
    null
  )

  // Garante que o responsável atual apareça mesmo se o RLS não trouxe o nome.
  const temAtual = profiles.some((p) => p.id === medico.responsavel_id)

  return (
    <form
      action={formAction}
      className="space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Especialidade" required>
          <select
            name="especialidade_id"
            required
            defaultValue={medico.especialidade_id ?? ''}
            className={inputCls}
          >
            <option value="" disabled>
              Selecione…
            </option>
            {especialidades.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nome}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Classe">
          <select
            name="classe"
            defaultValue={medico.classe ?? ''}
            className={inputCls}
          >
            <option value="">—</option>
            <option value="A">A</option>
            <option value="B">B</option>
            <option value="C">C</option>
          </select>
        </Field>

        <Field label="Responsável">
          <select
            name="responsavel_id"
            defaultValue={medico.responsavel_id ?? ''}
            className={inputCls}
          >
            <option value="">—</option>
            {!temAtual && medico.responsavel_id && (
              <option value={medico.responsavel_id}>
                (responsável atual)
              </option>
            )}
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome || p.id}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Clínica">
          <input
            name="clinica"
            defaultValue={medico.clinica ?? ''}
            className={inputCls}
          />
        </Field>

        <Field label="Telefone">
          <input
            name="telefone"
            defaultValue={medico.telefone ?? ''}
            className={inputCls}
          />
        </Field>

        <Field label="E-mail">
          <input
            name="email"
            type="email"
            defaultValue={medico.email ?? ''}
            className={inputCls}
          />
        </Field>

        <Field label="Região">
          <input
            name="regiao"
            defaultValue={medico.regiao ?? ''}
            className={inputCls}
          />
        </Field>

        <Field label="Endereço">
          <input
            name="endereco"
            defaultValue={medico.endereco ?? ''}
            className={inputCls}
          />
        </Field>
      </div>

      <Field label="Observações">
        <textarea
          name="observacoes"
          rows={3}
          defaultValue={medico.observacoes ?? ''}
          className={inputCls}
        />
      </Field>

      {state?.error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-cyan px-5 py-2 text-sm font-semibold text-white hover:bg-cyan/90 disabled:opacity-60"
        >
          {pending ? 'Salvando…' : 'Salvar'}
        </button>
        <a
          href={`/medicos/${id}`}
          className="rounded-lg px-5 py-2 text-sm font-medium text-ink/60 hover:bg-bg"
        >
          Cancelar
        </a>
      </div>
    </form>
  )
}

const inputCls =
  'w-full rounded-lg border border-ink/15 px-3 py-2 text-sm text-ink outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/30'

function Field({
  label,
  required,
  children,
}: {
  label: string
  required?: boolean
  children: React.ReactNode
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-ink">
        {label}
        {required && <span className="ml-0.5 text-cyan">*</span>}
      </span>
      {children}
    </label>
  )
}
