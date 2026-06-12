'use server'

import Papa from 'papaparse'
import { requireAdmin } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'

// Nomes EXATOS das 3 colunas no CSV (podem vir junto de ~40 outras).
const COL_CONVENIO = 'Sigla convênio'
const COL_MEDICO = 'Nome médico'
const COL_EXAME = 'Descrição exame'

export type ImportStats = {
  competencia: string
  linhasValidas: number
  linhasIgnoradas: number
  medicos: number
  exames: number
  convenios: number
  solicitacoes: number
}

export type ImportState =
  | { ok: true; stats: ImportStats }
  | { ok: false; error: string }
  | null

// Normalização equivalente ao unaccent + lower do Postgres (trigger do médico).
function norm(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size))
  return out
}

type AdminClient = ReturnType<typeof createAdminClient>

// Upsert de lookup com ON CONFLICT DO NOTHING (ignoreDuplicates): NÃO sobrescreve
// linhas existentes — preserva descrição do convênio e especialidade do médico.
async function upsertLookup(
  admin: AdminClient,
  table: 'convenio' | 'exame' | 'medico',
  rows: Record<string, unknown>[],
  onConflict: string
) {
  for (const batch of chunk(rows, 1000)) {
    const { error } = await admin
      .from(table)
      // @ts-expect-error — payload heterogêneo por tabela; colunas validadas acima.
      .upsert(batch, { onConflict, ignoreDuplicates: true })
    if (error) throw new Error(`${table}: ${error.message}`)
  }
}

// Mapa chave-de-negócio -> id, lendo de volta as linhas (novas + já existentes).
async function fetchIdMap(
  admin: AdminClient,
  table: 'convenio' | 'exame' | 'medico',
  col: 'sigla' | 'descricao' | 'nome_norm',
  keys: string[]
): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  for (const batch of chunk(keys, 500)) {
    const { data, error } = await admin
      .from(table)
      .select(`id, ${col}`)
      .in(col, batch)
    if (error) throw new Error(`${table} (leitura ids): ${error.message}`)
    for (const row of (data ?? []) as unknown as Record<string, string>[]) {
      map.set(row[col], row.id)
    }
  }
  return map
}

export async function importarCsv(
  _prev: ImportState,
  formData: FormData
): Promise<ImportState> {
  // Gate de papel no servidor (defesa em profundidade; a barreira de dados é o RLS).
  const { userId } = await requireAdmin()

  const file = formData.get('arquivo')
  const competenciaRaw = String(formData.get('competencia') ?? '').trim()

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: 'Selecione o arquivo CSV.' }
  }
  if (!/^\d{4}-\d{2}$/.test(competenciaRaw)) {
    return { ok: false, error: 'Selecione a competência (mês de referência).' }
  }
  // Competência = 1º dia do mês.
  const competencia = `${competenciaRaw}-01`

  // ---- Parse ----
  const text = await file.text()
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.replace(/^﻿/, '').trim(),
  })

  const fields = parsed.meta.fields ?? []
  for (const col of [COL_CONVENIO, COL_MEDICO, COL_EXAME]) {
    if (!fields.includes(col)) {
      return {
        ok: false,
        error: `Coluna "${col}" não encontrada no CSV. Cabeçalhos lidos: ${fields
          .slice(0, 8)
          .join(', ')}…`,
      }
    }
  }

  // ---- Coleta + dedupe + agregação em memória ----
  const convenios = new Set<string>() // sigla
  const exames = new Set<string>() // descrição
  const medicos = new Map<string, string>() // nome_norm -> nome original (1º visto)
  type Triple = { m: string; e: string; c: string } // m = nome_norm
  const triples: Triple[] = []
  let linhasValidas = 0
  let linhasIgnoradas = 0

  for (const r of parsed.data) {
    const sigla = (r[COL_CONVENIO] ?? '').trim()
    const nome = (r[COL_MEDICO] ?? '').trim()
    const exame = (r[COL_EXAME] ?? '').trim()
    if (!sigla || !nome || !exame) {
      linhasIgnoradas++
      continue
    }
    const mnorm = norm(nome)
    convenios.add(sigla)
    exames.add(exame)
    if (!medicos.has(mnorm)) medicos.set(mnorm, nome)
    triples.push({ m: mnorm, e: exame, c: sigla })
    linhasValidas++
  }

  if (linhasValidas === 0) {
    return { ok: false, error: 'Nenhuma linha válida encontrada no arquivo.' }
  }

  try {
    const admin = createAdminClient()

    // ---- Upsert lookups (não sobrescreve dados preenchidos à mão) ----
    await upsertLookup(
      admin,
      'convenio',
      [...convenios].map((sigla) => ({ sigla })),
      'sigla'
    )
    await upsertLookup(
      admin,
      'exame',
      [...exames].map((descricao) => ({ descricao })),
      'descricao'
    )
    // Médico novo entra só com nome (trigger preenche nome_norm; especialidade null).
    await upsertLookup(
      admin,
      'medico',
      [...medicos.values()].map((nome) => ({ nome })),
      'nome_norm'
    )

    // ---- Resolve ids ----
    const convId = await fetchIdMap(admin, 'convenio', 'sigla', [...convenios])
    const exaId = await fetchIdMap(admin, 'exame', 'descricao', [...exames])
    const medId = await fetchIdMap(admin, 'medico', 'nome_norm', [
      ...medicos.keys(),
    ])

    // ---- Agrega contagem por (médico, exame, convênio) ----
    const counts = new Map<
      string,
      { medico_id: string; exame_id: string; convenio_id: string; quantidade: number }
    >()
    for (const t of triples) {
      const medico_id = medId.get(t.m)
      const exame_id = exaId.get(t.e)
      const convenio_id = convId.get(t.c)
      if (!medico_id || !exame_id || !convenio_id) continue
      const key = `${medico_id}|${exame_id}|${convenio_id}`
      const cur = counts.get(key)
      if (cur) cur.quantidade++
      else counts.set(key, { medico_id, exame_id, convenio_id, quantidade: 1 })
    }

    // ---- Registra a importação ----
    const { data: imp, error: impErr } = await admin
      .from('importacao')
      .insert({
        arquivo: file.name,
        competencia,
        linhas_total: linhasValidas,
        criado_por: userId,
      })
      .select('id')
      .single()
    if (impErr || !imp) {
      return {
        ok: false,
        error: `Falha ao registrar a importação: ${impErr?.message ?? 'desconhecida'}`,
      }
    }

    // ---- Upsert IDEMPOTENTE em solicitacao ----
    // ON CONFLICT (medico, exame, convenio, competencia) DO UPDATE:
    // reimportar o mesmo mês sobrescreve a quantidade, nunca duplica.
    const solRows = [...counts.values()].map((c) => ({
      ...c,
      competencia,
      importacao_id: imp.id,
    }))
    for (const batch of chunk(solRows, 1000)) {
      const { error } = await admin.from('solicitacao').upsert(batch, {
        onConflict: 'medico_id,exame_id,convenio_id,competencia',
        ignoreDuplicates: false,
      })
      if (error) {
        return { ok: false, error: `Falha ao gravar solicitações: ${error.message}` }
      }
    }

    return {
      ok: true,
      stats: {
        competencia,
        linhasValidas,
        linhasIgnoradas,
        medicos: medicos.size,
        exames: exames.size,
        convenios: convenios.size,
        solicitacoes: solRows.length,
      },
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'erro inesperado'
    return { ok: false, error: `Falha na importação: ${msg}` }
  }
}
