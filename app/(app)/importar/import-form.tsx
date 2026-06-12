'use client'

import { useActionState } from 'react'
import { importarCsv, type ImportState } from './actions'

const MESES = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
]

function competenciaLabel(competencia: string) {
  // competencia = 'YYYY-MM-01'
  const [ano, mes] = competencia.split('-')
  return `${MESES[Number(mes) - 1]}/${ano}`
}

export function ImportForm() {
  const [state, formAction, pending] = useActionState<ImportState, FormData>(
    importarCsv,
    null
  )

  return (
    <div className="space-y-6">
      <form
        action={formAction}
        className="space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5"
      >
        <div className="space-y-1.5">
          <label
            htmlFor="competencia"
            className="block text-sm font-medium text-ink"
          >
            Competência (mês de referência)
          </label>
          <input
            id="competencia"
            name="competencia"
            type="month"
            required
            className="w-full max-w-xs rounded-lg border border-ink/15 px-3 py-2 text-sm text-ink outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/30"
          />
          <p className="text-xs text-ink/50">
            Reimportar o mesmo mês sobrescreve as quantidades — nunca duplica.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="arquivo"
            className="block text-sm font-medium text-ink"
          >
            Arquivo CSV
          </label>
          <input
            id="arquivo"
            name="arquivo"
            type="file"
            accept=".csv,text/csv"
            required
            className="block w-full text-sm text-ink file:mr-3 file:rounded-lg file:border-0 file:bg-cyan file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-cyan/90"
          />
          <p className="text-xs text-ink/50">
            Usa as colunas <code>Sigla convênio</code>, <code>Nome médico</code> e{' '}
            <code>Descrição exame</code>.
          </p>
        </div>

        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-cyan px-5 py-2 text-sm font-semibold text-white transition hover:bg-cyan/90 disabled:opacity-60"
        >
          {pending ? 'Importando…' : 'Importar'}
        </button>
      </form>

      {state?.ok === false && (
        <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-100">
          {state.error}
        </div>
      )}

      {state?.ok === true && (
        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5">
          <p className="mb-4 text-sm font-medium text-ink">
            Importação de{' '}
            <span className="text-cyan">
              {competenciaLabel(state.stats.competencia)}
            </span>{' '}
            concluída.
          </p>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Stat label="Linhas válidas" value={state.stats.linhasValidas} />
            <Stat label="Solicitações gravadas" value={state.stats.solicitacoes} />
            <Stat label="Médicos" value={state.stats.medicos} />
            <Stat label="Exames" value={state.stats.exames} />
            <Stat label="Convênios" value={state.stats.convenios} />
            <Stat label="Linhas ignoradas" value={state.stats.linhasIgnoradas} />
          </dl>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-bg px-4 py-3">
      <dd className="text-2xl font-semibold text-ink">
        {value.toLocaleString('pt-BR')}
      </dd>
      <dt className="text-xs text-ink/60">{label}</dt>
    </div>
  )
}
