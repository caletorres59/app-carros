// Seed inicial de FlotaManager.
//   - 5 vehículos (BPN-190 inactivo — no está operando)
//   - Usuarios: OWNER (Carlos), ADMIN (Sara), y un DRIVER por conductor activo
//   - Conductores identificados por alias (nombres reales pendientes)
//   - Asignación vigente por vehículo activo
//   - Documentos legales (SOAT/tecno) con fechas PROVISIONALES del archivo viejo
//
// Cuotas confirmadas por Cale (ago-2026): la cuota que le LLEGA a Cale es
// $270.000/semana (bruta $330.000 − $60.000 que retiene Sara antes de consignar);
// el vinotinto/BCP-242 es $240.000 (sociedad Bogotá, sin fee). `weeklyRate` guarda
// lo que le llega a Cale; `adminFee` es informativo. El histórico partido de
// BCP-242 ($300k hasta 2026-03-14) lo arma `import-whatsapp-bcp242.ts`.
//
// Idempotente: usa upsert por clave natural. Correr con `npm run seed`.

import bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import { calendarDate } from '../src/domain/date'
import { generateAccessCode } from '../src/lib/utils'
import { makeClient } from './_client'

const db = makeClient()

type VehicleSeed = {
  plate: string
  alias: string
  brand: string
  model: string
  year?: number
  color: string
  currentKm?: number
  status: 'ACTIVE' | 'INACTIVE'
  notes?: string
  // Asignación vigente (si aplica)
  driverAlias?: string
  weeklyRate?: number
  adminFee?: number
  assignmentNote?: string
  paymentWeekday?: number // 1=lun … 7=dom
  driverEnded?: string // ISO: el conductor dejó el carro en esta fecha → asignación cerrada, sin cuota activa
  // Documentos legales conocidos (provisionales)
  soatExpiry?: string
  tecnoExpiry?: string
}

const VEHICLES: VehicleSeed[] = [
  {
    plate: 'BCP-242', alias: 'VINOTINTO', brand: 'Renault', model: 'Symbol', year: 2004,
    color: 'Vinotinto', currentKm: 217463, status: 'ACTIVE',
    driverAlias: 'VINOTINTO', weeklyRate: 240000, adminFee: 0, paymentWeekday: 6,
    assignmentNote: 'Sociedad 50/50 con Flac/Lucas (Bogotá). Cuota $240.000/semana; todo gasto se divide por mitad. (El histórico $300k hasta 2026-03-14 lo arma import-whatsapp-bcp242.ts.)',
    soatExpiry: '2026-06-22', tecnoExpiry: '2027-04-24',
  },
  {
    plate: 'BOV-856', alias: 'AZUL', brand: 'Renault', model: 'Symbol', year: 2018,
    color: 'Azul', status: 'ACTIVE',
    driverAlias: 'AZUL', weeklyRate: 270000, adminFee: 60000, paymentWeekday: 5,
    assignmentNote: 'Cuota confirmada por Cale (ago-2026): $270.000 le llegan a Cale (bruta $330.000 − $60.000 que retiene Sara).',
    soatExpiry: '2026-05-04', tecnoExpiry: '2026-10-10',
  },
  {
    plate: 'BYK-745', alias: 'PROFE', brand: 'Renault', model: 'Symbol', year: 2004,
    color: 'Gris', currentKm: 133393, status: 'ACTIVE',
    driverAlias: 'PROFE', weeklyRate: 270000, adminFee: 60000, paymentWeekday: 3,
    assignmentNote: 'Cuota confirmada por Cale (ago-2026): $270.000 le llegan a Cale (subió de $255.000; bruta $330.000 − $60.000 que retiene Sara).',
    soatExpiry: '2027-01-12', tecnoExpiry: '2026-09-05',
  },
  {
    plate: 'CVD-343', alias: 'RAUL', brand: 'Chevrolet', model: 'Aveo',
    color: 'Gris', currentKm: 197530, status: 'ACTIVE',
    driverAlias: 'RAUL', weeklyRate: 270000, adminFee: 60000, paymentWeekday: 7,
    driverEnded: '2026-08-16', // Raúl dejó el Aveo (~fecha de su último pago); el carro quedó quieto sin conductor
    assignmentNote: 'Cuota confirmada por Cale (ago-2026): $270.000 le llegan a Cale (bruta $330.000 − $60.000 que retiene Sara).',
    soatExpiry: '2026-08-14', tecnoExpiry: '2026-10-03',
  },
  {
    plate: 'BPN-190', alias: 'POLO', brand: 'Volkswagen', model: 'Polo',
    color: 'Blanco', status: 'INACTIVE',
    notes: 'No está operando (sin conductor asignado desde ~sep 2025). Registrado para historial.',
  },
]

async function main() {
  console.log('▶ Seed FlotaManager\n')

  // ── Usuarios base ──────────────────────────────────────────────
  const ownerEmail = process.env.OWNER_EMAIL!
  const adminEmail = process.env.ADMIN_EMAIL!
  const ownerPass = process.env.OWNER_PASSWORD || 'cambiar123'
  const adminPass = process.env.ADMIN_PASSWORD || 'cambiar123'

  const owner = await db.user.upsert({
    where: { email: ownerEmail },
    update: { role: 'OWNER', name: 'Carlos Andrés Torres', isActive: true },
    create: {
      email: ownerEmail, name: 'Carlos Andrés Torres', role: 'OWNER',
      passwordHash: await bcrypt.hash(ownerPass, 10),
    },
  })
  await db.user.upsert({
    where: { email: adminEmail },
    update: { role: 'ADMIN', name: 'Sara Yepes Zapata', isActive: true },
    create: {
      email: adminEmail, name: 'Sara Yepes Zapata', role: 'ADMIN',
      passwordHash: await bcrypt.hash(adminPass, 10),
    },
  })

  // Mecánico: entra con un código simple (sin contraseña). Un solo usuario MECANICO.
  const mecanicoCode = process.env.MECANICO_ACCESS_CODE || generateAccessCode(6)
  const mecanico = await db.user.upsert({
    where: { email: 'mecanico@flota.local' },
    update: { role: 'MECANICO', name: 'Mecánico', isActive: true },
    create: {
      email: 'mecanico@flota.local', name: 'Mecánico', role: 'MECANICO',
      accessCode: mecanicoCode,
      passwordHash: await bcrypt.hash(randomUUID(), 10),
    },
  })
  // Si ya existía sin código (o se pasó uno por env), asegurarlo.
  if (!mecanico.accessCode || process.env.MECANICO_ACCESS_CODE) {
    await db.user.update({ where: { id: mecanico.id }, data: { accessCode: mecanicoCode } })
  }

  console.log(`  ✓ OWNER    ${ownerEmail}`)
  console.log(`  ✓ ADMIN    ${adminEmail}`)
  console.log(`  ✓ MECANICO código: ${mecanico.accessCode ?? mecanicoCode}`)

  // ── Vehículos, conductores, asignaciones ──────────────────────
  for (const v of VEHICLES) {
    const vehicle = await db.vehicle.upsert({
      where: { plate: v.plate },
      update: {
        alias: v.alias, brand: v.brand, model: v.model, year: v.year ?? null,
        color: v.color, status: v.status, notes: v.notes ?? null,
        ...(v.currentKm ? { currentKm: v.currentKm } : {}),
      },
      create: {
        plate: v.plate, alias: v.alias, brand: v.brand, model: v.model,
        year: v.year ?? null, color: v.color, status: v.status,
        currentKm: v.currentKm ?? null, notes: v.notes ?? null,
      },
    })
    console.log(`  ✓ ${v.plate} (${v.alias}) — ${v.status}`)

    // Documentos legales
    for (const [kind, expiry] of [
      ['SOAT', v.soatExpiry],
      ['TECNO', v.tecnoExpiry],
    ] as const) {
      if (!expiry) continue
      const existing = await db.vehicleDocument.findFirst({
        where: { vehicleId: vehicle.id, docKind: kind },
      })
      const [y, m, d] = expiry.split('-').map(Number)
      const data = { expiryDate: calendarDate(y, m, d) }
      if (existing) await db.vehicleDocument.update({ where: { id: existing.id }, data })
      else await db.vehicleDocument.create({ data: { vehicleId: vehicle.id, docKind: kind, ...data } })
    }

    // Conductor + asignación
    if (v.driverAlias && v.weeklyRate) {
      const [firstName, lastName] = ['Conductor', v.driverAlias]
      let driver = await db.driver.findFirst({
        where: { firstName, lastName },
      })
      if (!driver) {
        driver = await db.driver.create({
          data: { firstName, lastName, status: v.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE' },
        })
      }

      // Cuenta de acceso del conductor (rol DRIVER). El conductor entra solo con
      // la placa de su carro (ver auth.ts, provider 'driver-plate') — no usa
      // email/contraseña, así que passwordHash queda sin uso, solo relleno
      // para satisfacer el esquema.
      const driverActive = v.status === 'ACTIVE' && !v.driverEnded
      const driverEmail = `${v.driverAlias.toLowerCase()}@flota.local`
      await db.user.upsert({
        where: { email: driverEmail },
        update: { driverId: driver.id, isActive: driverActive },
        create: {
          email: driverEmail,
          name: `${firstName} ${lastName}`,
          role: 'DRIVER',
          driverId: driver.id,
          isActive: driverActive,
          mustChangePassword: false,
          passwordHash: await bcrypt.hash(crypto.randomUUID(), 10),
        },
      })

      // Asignación vigente
      const existing = await db.vehicleAssignment.findFirst({
        where: { vehicleId: vehicle.id, isCurrent: true },
      })

      // El conductor dejó el carro → cerrar la asignación, sin cuota activa.
      if (v.driverEnded) {
        const lastPay = await db.transaction.findFirst({
          where: { vehicleId: vehicle.id, kind: 'PAYMENT', deletedAt: null },
          orderBy: { date: 'desc' },
          select: { date: true },
        })
        const [ey, em, ed] = v.driverEnded.split('-').map(Number)
        const endDate = lastPay?.date ?? calendarDate(ey, em, ed)
        if (existing) {
          await db.vehicleAssignment.update({
            where: { id: existing.id },
            data: { isCurrent: false, endDate, paymentWeekday: v.paymentWeekday ?? null },
          })
        }
        await db.driver.update({ where: { id: driver.id }, data: { status: 'INACTIVE' } })
        console.log(`      ${v.driverAlias} dejó ${v.plate} — asignación cerrada (${endDate.toISOString().slice(0, 10)})`)
        continue
      }

      const assignmentData = {
        weeklyRate: v.weeklyRate,
        adminFee: v.adminFee ?? 0,
        paymentWeekday: v.paymentWeekday ?? null,
        notes: v.assignmentNote ?? 'Cuota confirmada por Cale (ago-2026).',
      }
      if (existing) {
        await db.vehicleAssignment.update({
          where: { id: existing.id },
          data: { ...assignmentData, driverId: driver.id },
        })
      } else {
        await db.vehicleAssignment.create({
          data: {
            vehicleId: vehicle.id,
            driverId: driver.id,
            startDate: calendarDate(2025, 1, 1),
            isCurrent: true,
            ...assignmentData,
          },
        })
      }
      console.log(`      conductor ${v.driverAlias} · cuota $${v.weeklyRate.toLocaleString('es-CO')} · ${driverEmail}`)
    }
  }

  console.log('\n  Los conductores entran con la placa de su carro, sin contraseña.')
  console.log('\n✅ Seed completado.')
  void owner
}

main()
  .catch((e) => {
    console.error('❌ Seed falló:', e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
