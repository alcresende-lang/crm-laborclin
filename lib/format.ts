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

export function fmtData(d: string) {
  const [a, m, dia] = d.slice(0, 10).split('-')
  return `${dia}/${m}/${a}`
}

export function rotuloMes(ym: string) {
  const [ano, mes] = ym.split('-')
  return `${MESES[Number(mes) - 1]}/${ano.slice(2)}`
}

export function rotuloCompetencia(iso: string) {
  return rotuloMes(iso.slice(0, 7))
}

export function iniciais(nome: string) {
  const parts = nome.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}
