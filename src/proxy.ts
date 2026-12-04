import NextAuth from 'next-auth'
import { NextResponse } from 'next/server'
import { authConfig } from '@/lib/auth.config'

// Next 16 renombró "middleware" → "proxy". Corre en Edge: solo lee el JWT, no toca la BD.
const { auth } = NextAuth(authConfig)

const CHANGE_PW = '/cambiar-clave'

export default auth((req) => {
  const { pathname } = req.nextUrl
  const isLoggedIn = !!req.auth
  const isLoginPage = pathname === '/login'
  const role = req.auth?.user?.role
  const mustChangePassword = req.auth?.user?.mustChangePassword === true

  if (!isLoggedIn && !isLoginPage) {
    return NextResponse.redirect(new URL('/login', req.url))
  }
  const home = role === 'DRIVER' ? '/portal' : role === 'MECANICO' ? '/taller' : '/'

  if (isLoggedIn && isLoginPage) {
    return NextResponse.redirect(new URL(home, req.url))
  }

  // Cambio de clave obligatorio: nada más es accesible hasta cambiarla.
  if (isLoggedIn && mustChangePassword && pathname !== CHANGE_PW) {
    return NextResponse.redirect(new URL(CHANGE_PW, req.url))
  }
  if (isLoggedIn && !mustChangePassword && pathname === CHANGE_PW) {
    return NextResponse.redirect(new URL(home, req.url))
  }

  // El conductor solo tiene el portal de novedades.
  if (isLoggedIn && role === 'DRIVER' && !pathname.startsWith('/portal') && pathname !== CHANGE_PW) {
    return NextResponse.redirect(new URL('/portal', req.url))
  }
  if (isLoggedIn && role && role !== 'DRIVER' && pathname.startsWith('/portal')) {
    return NextResponse.redirect(new URL(home, req.url))
  }

  // El mecánico solo tiene el portal del taller.
  if (isLoggedIn && role === 'MECANICO' && !pathname.startsWith('/taller') && pathname !== CHANGE_PW) {
    return NextResponse.redirect(new URL('/taller', req.url))
  }
  if (isLoggedIn && role && role !== 'MECANICO' && pathname.startsWith('/taller')) {
    return NextResponse.redirect(new URL(home, req.url))
  }
})

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
}
