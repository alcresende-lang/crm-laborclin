import Image from 'next/image'

const SRC = '/laborclin-logo.png'

// Ícone/marca quadrada (logo real do LABORCLIN, fundo transparente).
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <Image
      src={SRC}
      alt="LABORCLIN"
      width={size}
      height={size}
      className="shrink-0"
      style={{ width: size, height: size }}
      priority
    />
  )
}

// Marca da aplicação — usa a logo real (microscópio + wordmark + tagline).
export function LaborclinBrand({ compact }: { compact?: boolean }) {
  const w = compact ? 40 : 168
  return (
    <Image
      src={SRC}
      alt="LABORCLIN — Laboratório de Análises Clínicas"
      width={w}
      height={w}
      priority
      className="h-auto"
      style={{ width: w }}
    />
  )
}
