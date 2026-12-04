import type { NextAuthConfig } from 'next-auth'
import type { Role } from '@prisma/client'

// Configuración compartida SIN acceso a base de datos ni Node APIs.
// La usa el middleware (Edge runtime). El provider Credentials con bcrypt + Prisma
// vive en auth.ts (solo Node).

export const authConfig = {
  session: { strategy: 'jwt' },
  pages: { signIn: '/login' },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = (user as { role: Role }).role
        token.driverId = (user as { driverId: string | null }).driverId ?? null
        token.mustChangePassword = (user as { mustChangePassword?: boolean }).mustChangePassword ?? false
      }
      return token
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? ''
        session.user.role = token.role as Role
        session.user.driverId = (token.driverId as string | null) ?? null
        session.user.mustChangePassword = Boolean(token.mustChangePassword)
      }
      return session
    },
  },
} satisfies NextAuthConfig
