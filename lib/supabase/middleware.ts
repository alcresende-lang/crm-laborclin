import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from './types'

// Rotas públicas (não exigem sessão).
const PUBLIC_PATHS = ['/login']

// Refresh do cookie de sessão em toda request + porta de entrada:
// - sem sessão e fora de rota pública -> manda pro /login
// - com sessão tentando abrir /login   -> manda pra home
// O controle de acesso fino (admin x consultor) fica no RLS + nos guards
// server-side das páginas; aqui é só o gate de "logado ou não".
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // getClaims valida o JWT LOCALMENTE (ES256 + JWKS) — sem rede no caso comum.
  // Só vamos à rede (getUser, que dispara o refresh do cookie) quando o token
  // está ausente ou perto de expirar. Isso tira ~1 round-trip de cada navegação.
  const { data: claimsData } = await supabase.auth.getClaims()
  let hasUser = Boolean(claimsData?.claims?.sub)
  const exp = (claimsData?.claims?.exp as number | undefined) ?? 0
  const nearExpiry = !hasUser || exp - Date.now() / 1000 < 120

  if (nearExpiry) {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    hasUser = Boolean(user)
  }
  const user = hasUser

  const path = request.nextUrl.pathname
  const isPublic = PUBLIC_PATHS.some(
    (p) => path === p || path.startsWith(`${p}/`)
  )

  if (!user && !isPublic) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return redirectKeepingCookies(url, response)
  }

  if (user && path === '/login') {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    return redirectKeepingCookies(url, response)
  }

  return response
}

// Redireciona preservando os cookies de sessão já setados na response.
function redirectKeepingCookies(url: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(url)
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
  return redirect
}
