'use client'

import { useActionState } from 'react'
import { login, type LoginState } from './actions'

export default function LoginPage() {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(
    login,
    null
  )

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-cyan text-lg font-bold text-white">
            L
          </div>
          <h1 className="text-xl font-semibold text-ink">LABORCLIN</h1>
          <p className="text-sm text-ink/60">CRM Comercial</p>
        </div>

        <form
          action={formAction}
          className="space-y-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/5"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="block text-sm font-medium text-ink"
            >
              E-mail
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className="w-full rounded-lg border border-ink/15 px-3 py-2 text-sm text-ink outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/30"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="block text-sm font-medium text-ink"
            >
              Senha
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="w-full rounded-lg border border-ink/15 px-3 py-2 text-sm text-ink outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/30"
            />
          </div>

          {state?.error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-lg bg-cyan py-2 text-sm font-semibold text-white transition hover:bg-cyan/90 disabled:opacity-60"
          >
            {pending ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </div>
    </main>
  )
}
