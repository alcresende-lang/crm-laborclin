import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

// Next 16 renomeou a convenção "middleware" para "proxy" (mesma função:
// roda antes de cada request). Aqui só fazemos o refresh do cookie de sessão
// Supabase e o gate logado / não-logado.
export async function proxy(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    // Tudo, menos estáticos e arquivos de imagem.
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
