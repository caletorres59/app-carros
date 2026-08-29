import NextAuth from 'next-auth'
import { NextResponse } from 'next/server'
import { authConfig } from '@/lib/auth.config'

// Middleware en Edge runtime: solo lee el JWT, no toca la BD.
const { auth } = NextAuth(authConfig)

export default auth((req) => {
  const { pathname } = req.nextUrl
  const isLoggedIn = !!req.auth
  const isLoginPage = pathname === '/login'
  const role = req.auth?.user?.role

  if (!isLoggedIn && !isLoginPage) {
    return NextResponse.redirect(new URL('/login', req.url))
  }
  if (isLoggedIn && isLoginPage) {
    return NextResponse.redirect(new URL(role === 'DRIVER' ? '/portal' : '/', req.url))
  }

  // El conductor solo tiene el portal de novedades (P3).
  if (isLoggedIn && role === 'DRIVER' && !pathname.startsWith('/portal')) {
    return NextResponse.redirect(new URL('/portal', req.url))
  }
  if (isLoggedIn && role && role !== 'DRIVER' && pathname.startsWith('/portal')) {
    return NextResponse.redirect(new URL('/', req.url))
  }
})

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
}
