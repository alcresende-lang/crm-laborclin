'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { EspecialidadeSelect } from '@/components/especialidade-select'

export type MedicoRow = {
  id: string
  nome: string
  clinica: string | null
  regiao: string | null
  classe: 'A' | 'B' | 'C' | null
  especialidadeId: string | null
  especialidade: string | null
  responsavel: string | null
  volume: number
}

const CLASSE_COR: Record<string, string> = {
  A: 'bg-cyan/10 text-cyan',
  B: 'bg-amber-100 text-amber-700',
  C: 'bg-ink/10 text-ink/60',
}

export function MedicosList({
  rows,
  especialidades,
}: {
  rows: MedicoRow[]
  especialidades: { id: string; nome: string }[]
}) {
  const [busca, setBusca] = useState('')
  const [classe, setClasse] = useState('')
  const [regiao, setRegiao] = useState('')
  const [responsavel, setResponsavel] = useState('')
  const [ordem, setOrdem] = useState<'volume' | 'nome'>('volume')

  const regioes = useMemo(
    () =>
      [...new Set(rows.map((r) => r.regiao).filter(Boolean))].sort() as string[],
    [rows]
  )
  const responsaveis = useMemo(
    () =>
      [
        ...new Set(rows.map((r) => r.responsavel).filter(Boolean)),
      ].sort() as string[],
    [rows]
  )

  const filtradas = useMemo(() => {
    const b = busca
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .trim()
    const out = rows.filter((r) => {
      if (
        b &&
        !r.nome
          .normalize('NFD')
          .replace(/[̀-ͯ]/g, '')
          .toLowerCase()
          .includes(b)
      )
        return false
      if (classe && r.classe !== classe) return false
      if (regiao && r.regiao !== regiao) return false
      if (responsavel && r.responsavel !== responsavel) return false
      return true
    })
    out.sort((a, b2) =>
      ordem === 'volume'
        ? b2.volume - a.volume
        : a.nome.localeCompare(b2.nome, 'pt-BR')
    )
    return out
  }, [rows, busca, classe, regiao, responsavel, ordem])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="grow">
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome…"
            className="w-full rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/30"
          />
        </div>
        <Select value={classe} onChange={setClasse} label="Classe">
          <option value="">Todas</option>
          <option value="A">A</option>
          <option value="B">B</option>
          <option value="C">C</option>
        </Select>
        <Select value={regiao} onChange={setRegiao} label="Região">
          <option value="">Todas</option>
          {regioes.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Select>
        <Select value={responsavel} onChange={setResponsavel} label="Responsável">
          <option value="">Todos</option>
          {responsaveis.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Select>
        <Select
          value={ordem}
          onChange={(v) => setOrdem(v as 'volume' | 'nome')}
          label="Ordenar"
        >
          <option value="volume">Volume</option>
          <option value="nome">Nome</option>
        </Select>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-ink/5">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-ink/10 text-xs uppercase tracking-wide text-ink/50">
            <tr>
              <th className="px-4 py-3 font-medium">Médico</th>
              <th className="px-4 py-3 font-medium">Especialidade</th>
              <th className="px-4 py-3 font-medium">Classe</th>
              <th className="px-4 py-3 font-medium">Região</th>
              <th className="px-4 py-3 font-medium">Responsável</th>
              <th className="px-4 py-3 text-right font-medium">Volume</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/5">
            {filtradas.slice(0, 100).map((m) => (
              <tr key={m.id} className="hover:bg-bg">
                <td className="px-4 py-3">
                  <Link
                    href={`/medicos/${m.id}`}
                    className="font-medium text-ink hover:text-cyan"
                  >
                    {m.nome}
                  </Link>
                  {m.clinica && (
                    <div className="text-xs text-ink/50">{m.clinica}</div>
                  )}
                </td>
                <td className="px-4 py-3 text-ink/70">
                  <EspecialidadeSelect
                    medicoId={m.id}
                    value={m.especialidadeId}
                    options={especialidades}
                  />
                </td>
                <td className="px-4 py-3">
                  {m.classe ? (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${CLASSE_COR[m.classe]}`}
                    >
                      {m.classe}
                    </span>
                  ) : (
                    <span className="text-ink/30">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-ink/70">{m.regiao ?? '—'}</td>
                <td className="px-4 py-3 text-ink/70">{m.responsavel ?? '—'}</td>
                <td className="px-4 py-3 text-right font-medium text-ink">
                  {m.volume.toLocaleString('pt-BR')}
                </td>
              </tr>
            ))}
            {filtradas.length > 100 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-3 text-center text-xs text-ink/50"
                >
                  Mostrando 100 de {filtradas.length.toLocaleString('pt-BR')} —
                  refine a busca ou os filtros para ver outros.
                </td>
              </tr>
            )}
            {filtradas.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-ink/50">
                  Nenhum médico encontrado com esses filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Select({
  value,
  onChange,
  label,
  children,
}: {
  value: string
  onChange: (v: string) => void
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="flex flex-col gap-1 text-xs text-ink/50">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-ink/15 bg-white px-3 py-2 text-sm text-ink outline-none focus:border-cyan focus:ring-2 focus:ring-cyan/30"
      >
        {children}
      </select>
    </label>
  )
}
