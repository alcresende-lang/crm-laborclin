type MedicoPrioridade = {
  total_exames: number
  media_mes: number | null
  classe: 'A' | 'B' | 'C' | null
  dias_sem_visita: number | null
}

/** Score usado no mockup: volume × classe × tempo sem visita. */
export function scorePrioridade(m: MedicoPrioridade): number {
  const media =
    m.media_mes ??
    (m.total_exames > 0 ? Math.round(m.total_exames / 5) : 0)
  const mult = m.classe === 'A' ? 1.4 : m.classe === 'B' ? 1 : 0.7
  const val = media * mult
  const dias = Math.min(m.dias_sem_visita ?? 60, 60)
  return Math.round((val * dias) / 10)
}
