import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'
import { authConfig } from '@/lib/auth.config'
import { normalizePlate, normalizeAccessCode } from '@/lib/utils'

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      id: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Contraseña', type: 'password' },
      },
      async authorize(credentials) {
        const email = String(credentials?.email ?? '').toLowerCase().trim()
        const password = String(credentials?.password ?? '')
        if (!email || !password) return null

        const user = await db.user.findUnique({ where: { email } })
        if (!user || !user.isActive) return null

        const ok = await bcrypt.compare(password, user.passwordHash)
        if (!ok) return null

        await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          driverId: user.driverId,
          mustChangePassword: user.mustChangePassword,
        }
      },
    }),
    // Acceso del conductor: solo la placa de su carro, sin contraseña. La placa
    // está pegada en el carro que maneja — decisión de Cale, es su forma de
    // entrar al portal sin tener que recordar usuario/clave.
    Credentials({
      id: 'driver-plate',
      credentials: {
        plate: { label: 'Placa', type: 'text' },
      },
      async authorize(credentials) {
        const plate = normalizePlate(String(credentials?.plate ?? ''))
        if (!plate) return null

        const vehicle = await db.vehicle.findUnique({
          where: { plate },
          select: { assignments: { where: { isCurrent: true }, take: 1, select: { driverId: true } } },
        })
        const driverId = vehicle?.assignments[0]?.driverId
        if (!driverId) return null

        const user = await db.user.findFirst({
          where: { driverId, role: 'DRIVER', isActive: true },
        })
        if (!user) return null

        await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          driverId: user.driverId,
          mustChangePassword: false,
        }
      },
    }),
    // Acceso del mecánico: un código simple, sin contraseña. Cale lo genera y
    // regenera desde /mecanico. Hay un solo usuario MECANICO.
    Credentials({
      id: 'mechanic-code',
      credentials: {
        code: { label: 'Código', type: 'text' },
      },
      async authorize(credentials) {
        const accessCode = normalizeAccessCode(String(credentials?.code ?? ''))
        if (!accessCode) return null

        const user = await db.user.findFirst({
          where: { accessCode, role: 'MECANICO', isActive: true },
        })
        if (!user) return null

        await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          driverId: null,
          mustChangePassword: false,
        }
      },
    }),
  ],
})
