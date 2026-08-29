import path from 'path'
import { PrismaClient } from '@prisma/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'

const dbPath = path.join(process.cwd(), 'prisma', 'flotamanager.db')
const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` })
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = new PrismaClient({ adapter } as any)

// Formato de fecha: M/D/YYYY  →  Date
function parseDate(s: string): Date {
  const [m, d, y] = s.split('/').map(Number)
  return new Date(y, m - 1, d)
}

// Formato de monto: "$300,000" o "$ 300,000" → 300000
function parseAmount(s: string): number {
  if (!s) return 0
  return parseInt(s.replace(/[$\s,.]/g, ''), 10) || 0
}

type Row = {
  plate:    string
  date:     string   // M/D/YYYY
  type:     'INCOME' | 'EXPENSE' | 'MAINTENANCE'
  amount:   number
  pending?: number
  notes?:   string
  km?:      number
}

// Todas las transacciones históricas extraídas del archivo Carros.xlsx
const ROWS: Row[] = [
  // ── Enero 2025 ────────────────────────────────────────────────────────
  { plate:'BCP242', date:'1/29/2025', type:'INCOME',      amount:300000 },
  // ── Febrero 2025 ──────────────────────────────────────────────────────
  { plate:'BCP242', date:'2/10/2025', type:'INCOME',      amount:300000 },
  { plate:'BCP242', date:'2/13/2025', type:'EXPENSE',     amount:220000, pending:80000 },
  { plate:'BCP242', date:'2/27/2025', type:'INCOME',      amount:300000 },
  // ── Marzo 2025 ────────────────────────────────────────────────────────
  { plate:'BCP242', date:'3/9/2025',  type:'INCOME',      amount:100000 },
  { plate:'BCP242', date:'3/15/2025', type:'INCOME',      amount:260000 },
  { plate:'BCP242', date:'3/15/2025', type:'EXPENSE',     amount:40000,  notes:'DIA NO TRABAJADO' },
  { plate:'BCP242', date:'3/19/2025', type:'EXPENSE',     amount:220000, pending:80000 },
  { plate:'BOV856', date:'3/26/2025', type:'INCOME',      amount:270000, notes:'DEPOSITO' },
  { plate:'BYK745', date:'3/26/2025', type:'INCOME',      amount:270000, notes:'CUOTA' },
  { plate:'BCP242', date:'3/26/2025', type:'INCOME',      amount:40000 },
  { plate:'BOV856', date:'3/27/2025', type:'INCOME',      amount:270000 },
  // ── Abril 2025 ────────────────────────────────────────────────────────
  { plate:'BCP242', date:'4/1/2025',  type:'INCOME',      amount:300000 },
  { plate:'BYK745', date:'4/2/2025',  type:'INCOME',      amount:255000 },
  { plate:'BOV856', date:'4/3/2025',  type:'INCOME',      amount:258000 },
  { plate:'BOV856', date:'4/3/2025',  type:'EXPENSE',     amount:12000,  notes:'PARQUEADERO' },
  { plate:'CVD343', date:'4/3/2025',  type:'INCOME',      amount:270000 },
  { plate:'BCP242', date:'4/8/2025',  type:'INCOME',      amount:255000 },
  { plate:'BCP242', date:'4/8/2025',  type:'EXPENSE',     amount:45000 },
  { plate:'BYK745', date:'4/10/2025', type:'INCOME',      amount:255000 },
  { plate:'CVD343', date:'4/10/2025', type:'INCOME',      amount:270000 },
  { plate:'BOV856', date:'4/10/2025', type:'INCOME',      amount:270000 },
  { plate:'BCP242', date:'4/15/2025', type:'INCOME',      amount:300000 },
  { plate:'BYK745', date:'4/20/2025', type:'INCOME',      amount:255000 },
  { plate:'BOV856', date:'4/20/2025', type:'INCOME',      amount:270000 },
  { plate:'CVD343', date:'4/20/2025', type:'INCOME',      amount:270000 },
  { plate:'BOV856', date:'4/28/2025', type:'INCOME',      amount:225000, notes:'DESCUENTO POR VIERNES SANTO' },
  { plate:'BYK745', date:'4/28/2025', type:'INCOME',      amount:210000, notes:'DESCUENTO POR VIERNES SANTO' },
  { plate:'CVD343', date:'4/28/2025', type:'INCOME',      amount:225000, notes:'DESCUENTO POR VIERNES SANTO' },
  { plate:'BCP242', date:'4/29/2025', type:'EXPENSE',     amount:220000, notes:'PRIMERA CUOTA SEGURO' },
  { plate:'BCP242', date:'4/29/2025', type:'EXPENSE',     amount:220000, notes:'SEGURO ABRIL' },
  // ── Mayo 2025 ─────────────────────────────────────────────────────────
  { plate:'CVD343', date:'5/6/2025',  type:'INCOME',      amount:230000 },
  { plate:'BCP242', date:'5/6/2025',  type:'INCOME',      amount:300000 },
  { plate:'BPN190', date:'5/6/2025',  type:'MAINTENANCE', amount:295000, notes:'MANTENIMIENTO' },
  { plate:'BYK745', date:'5/9/2025',  type:'INCOME',      amount:255000 },
  { plate:'BOV856', date:'5/9/2025',  type:'INCOME',      amount:200000, notes:'SE DESCONTO DIA Y MEDIO POR ESTAR EN TALLER' },
  { plate:'BPN190', date:'5/9/2025',  type:'MAINTENANCE', amount:335000 },
  { plate:'BCP242', date:'5/12/2025', type:'INCOME',      amount:255000, notes:'SE DESCUENTA 1 DIA' },
  { plate:'CVD343', date:'5/12/2025', type:'INCOME',      amount:270000 },
  { plate:'CVD343', date:'5/12/2025', type:'EXPENSE',     amount:191000, notes:'SEGURO TODO RIESGO' },
  { plate:'CVD343', date:'5/12/2025', type:'EXPENSE',     amount:20000,  notes:'REFRIGERANTE' },
  { plate:'BPN190', date:'5/16/2025', type:'INCOME',      amount:290000 },
  { plate:'BYK745', date:'5/16/2025', type:'INCOME',      amount:118000 },
  { plate:'CVD343', date:'5/16/2025', type:'INCOME',      amount:270000 },
  { plate:'BCP242', date:'5/16/2025', type:'INCOME',      amount:300000 },
  { plate:'BYK745', date:'5/16/2025', type:'EXPENSE',     amount:120000, notes:'3 DIAS DE TALLER' },
  { plate:'BOV856', date:'5/16/2025', type:'MAINTENANCE', amount:150000, notes:'CAMBIO DE ACEITE' },
  { plate:'BYK745', date:'5/22/2025', type:'INCOME',      amount:189000 },
  { plate:'BOV856', date:'5/22/2025', type:'INCOME',      amount:270000 },
  { plate:'BPN190', date:'5/22/2025', type:'INCOME',      amount:240000 },
  { plate:'BCP242', date:'5/23/2025', type:'INCOME',      amount:200000, notes:'DEBE $100.000' },
  { plate:'BPN190', date:'5/28/2025', type:'MAINTENANCE', amount:70000,  notes:'CAMBIO DE CHAPA' },
  { plate:'BCP242', date:'5/31/2025', type:'EXPENSE',     amount:242000, notes:'SEGURO TODO RIESGO' },
  { plate:'BCP242', date:'5/31/2025', type:'INCOME',      amount:270000 },
  { plate:'BOV856', date:'5/31/2025', type:'INCOME',      amount:240000 },
  { plate:'BOV856', date:'5/31/2025', type:'EXPENSE',     amount:480000, notes:'REPARACIONES' },
  { plate:'BPN190', date:'5/31/2025', type:'INCOME',      amount:260000 },
  { plate:'BPN190', date:'5/31/2025', type:'MAINTENANCE', amount:70000,  notes:'CHAPA DERECHA' },
  // ── Junio 2025 ────────────────────────────────────────────────────────
  { plate:'BOV856', date:'6/9/2025',  type:'INCOME',      amount:270000 },
  { plate:'BOV856', date:'6/9/2025',  type:'EXPENSE',     amount:90000 },
  { plate:'BPN190', date:'6/9/2025',  type:'INCOME',      amount:290000 },
  { plate:'BPN190', date:'6/9/2025',  type:'EXPENSE',     amount:240000 },
  { plate:'BYK745', date:'6/9/2025',  type:'INCOME',      amount:255000 },
  { plate:'CVD343', date:'6/9/2025',  type:'INCOME',      amount:270000 },
  { plate:'CVD343', date:'6/9/2025',  type:'EXPENSE',     amount:192000, notes:'SEGURO' },
  { plate:'BCP242', date:'6/9/2025',  type:'INCOME',      amount:300000 },
  { plate:'BPN190', date:'6/10/2025', type:'MAINTENANCE', amount:290000, notes:'BATERIA' },
  { plate:'BOV856', date:'6/16/2025', type:'INCOME',      amount:270000 },
  { plate:'BOV856', date:'6/16/2025', type:'EXPENSE',     amount:110000 },
  { plate:'BYK745', date:'6/16/2025', type:'INCOME',      amount:255000 },
  { plate:'BPN190', date:'6/16/2025', type:'INCOME',      amount:290000 },
  { plate:'CVD343', date:'6/16/2025', type:'INCOME',      amount:270000 },
  { plate:'BCP242', date:'6/16/2025', type:'INCOME',      amount:300000 },
  { plate:'BOV856', date:'6/16/2025', type:'EXPENSE',     amount:300000, notes:'SOAT' },
  { plate:'BOV856', date:'6/21/2025', type:'INCOME',      amount:270000 },
  { plate:'BYK745', date:'6/21/2025', type:'INCOME',      amount:255000 },
  { plate:'BYK745', date:'6/21/2025', type:'EXPENSE',     amount:412000 },
  { plate:'BPN190', date:'6/21/2025', type:'INCOME',      amount:290000 },
  { plate:'CVD343', date:'6/21/2025', type:'INCOME',      amount:270000 },
  { plate:'BCP242', date:'6/21/2025', type:'INCOME',      amount:230000 },
  // ── Julio 2025 ────────────────────────────────────────────────────────
  { plate:'BOV856', date:'7/1/2025',  type:'INCOME',      amount:270000 },
  { plate:'BYK745', date:'7/1/2025',  type:'INCOME',      amount:190000, notes:'DESCUENTO 1 DIA DE TALLER' },
  { plate:'BPN190', date:'7/1/2025',  type:'INCOME',      amount:240000, notes:'DESCUENTO 1 DIA DE TALLER' },
  { plate:'CVD343', date:'7/1/2025',  type:'INCOME',      amount:270000 },
  { plate:'BCP242', date:'7/1/2025',  type:'INCOME',      amount:150000 },
  { plate:'BCP242', date:'7/1/2025',  type:'MAINTENANCE', amount:370000, notes:'CAMBIO DE ACEITE, FILTRO DE AIRE Y SEMANA ANTERIOR' },
  { plate:'CVD343', date:'7/1/2025',  type:'EXPENSE',     amount:330000 },
  { plate:'CVD343', date:'7/1/2025',  type:'EXPENSE',     amount:25000 },
  { plate:'BYK745', date:'7/5/2025',  type:'INCOME',      amount:255000 },
  { plate:'BCP242', date:'7/5/2025',  type:'INCOME',      amount:300000 },
  { plate:'BPN190', date:'7/5/2025',  type:'INCOME',      amount:240000, notes:'DESCUENTO DE 1 DIA' },
  { plate:'CVD343', date:'7/5/2025',  type:'INCOME',      amount:270000, notes:'DEPOSITO' },
  { plate:'CVD343', date:'7/5/2025',  type:'EXPENSE',     amount:145000, notes:'ACEITE' },
  { plate:'CVD343', date:'7/5/2025',  type:'EXPENSE',     amount:60000,  notes:'PARQUEADERO' },
  { plate:'CVD343', date:'7/5/2025',  type:'EXPENSE',     amount:30000,  notes:'GASOLINA' },
  { plate:'BPN190', date:'7/11/2025', type:'INCOME',      amount:290000 },
  { plate:'CVD343', date:'7/11/2025', type:'INCOME',      amount:270000 },
  { plate:'BOV856', date:'7/11/2025', type:'INCOME',      amount:270000 },
  { plate:'BYK745', date:'7/11/2025', type:'INCOME',      amount:255000 },
  { plate:'BCP242', date:'7/11/2025', type:'INCOME',      amount:300000 },
  { plate:'BCP242', date:'7/11/2025', type:'EXPENSE',     amount:221000, notes:'SEGURO' },
  { plate:'CVD343', date:'7/11/2025', type:'EXPENSE',     amount:158000, notes:'SEGURO' },
  { plate:'CVD343', date:'7/11/2025', type:'EXPENSE',     amount:24000,  notes:'LIQUIDO DE FRENOS' },
  { plate:'BCP242', date:'7/22/2025', type:'INCOME',      amount:300000 },
  { plate:'BOV856', date:'7/22/2025', type:'INCOME',      amount:270000 },
  { plate:'BYK745', date:'7/22/2025', type:'INCOME',      amount:255000 },
  { plate:'CVD343', date:'7/22/2025', type:'INCOME',      amount:270000 },
  { plate:'BPN190', date:'7/22/2025', type:'INCOME',      amount:240000, notes:'DESCUENTO 1 DIA DE TALLER' },
  { plate:'BPN190', date:'7/22/2025', type:'EXPENSE',     amount:310000 },
  { plate:'BCP242', date:'7/22/2025', type:'EXPENSE',     amount:200000 },
  { plate:'CVD343', date:'7/28/2025', type:'INCOME',      amount:270000 },
  { plate:'BYK745', date:'7/28/2025', type:'INCOME',      amount:255000 },
  { plate:'BPN190', date:'7/28/2025', type:'INCOME',      amount:290000 },
  { plate:'BOV856', date:'7/28/2025', type:'INCOME',      amount:270000 },
  { plate:'BCP242', date:'7/28/2025', type:'INCOME',      amount:255000, notes:'DESCUENTO 1 DIA DE TALLER' },
  { plate:'BCP242', date:'7/28/2025', type:'EXPENSE',     amount:340000 },
  { plate:'BCP242', date:'7/28/2025', type:'EXPENSE',     amount:43000 },
  { plate:'BOV856', date:'7/28/2025', type:'MAINTENANCE', amount:150000, notes:'CAMBIO DE ACEITE' },
  { plate:'BOV856', date:'7/28/2025', type:'EXPENSE',     amount:38000,  notes:'CAMBIO DE BOMBILLOS' },
  { plate:'BOV856', date:'7/28/2025', type:'EXPENSE',     amount:125000, notes:'IMPUESTO' },
  // ── Agosto 2025 ───────────────────────────────────────────────────────
  { plate:'CVD343', date:'8/5/2025',  type:'INCOME',      amount:270000 },
  { plate:'BOV856', date:'8/5/2025',  type:'INCOME',      amount:270000 },
  { plate:'BCP242', date:'8/5/2025',  type:'INCOME',      amount:300000 },
  { plate:'BYK745', date:'8/5/2025',  type:'INCOME',      amount:255000 },
  { plate:'BPN190', date:'8/5/2025',  type:'INCOME',      amount:290000 },
  { plate:'CVD343', date:'8/5/2025',  type:'EXPENSE',     amount:330000, notes:'DEVOLUCION DEPOSITO' },
  { plate:'CVD343', date:'8/5/2025',  type:'EXPENSE',     amount:20000 },
  { plate:'CVD343', date:'8/5/2025',  type:'EXPENSE',     amount:90000 },
  { plate:'CVD343', date:'8/5/2025',  type:'EXPENSE',     amount:10000 },
  { plate:'CVD343', date:'8/5/2025',  type:'EXPENSE',     amount:40000 },
  { plate:'CVD343', date:'8/5/2025',  type:'EXPENSE',     amount:120000 },
  { plate:'CVD343', date:'8/5/2025',  type:'EXPENSE',     amount:50000 },
  { plate:'CVD343', date:'8/5/2025',  type:'EXPENSE',     amount:60000 },
  { plate:'BCP242', date:'8/12/2025', type:'INCOME',      amount:300000 },
  { plate:'BOV856', date:'8/12/2025', type:'INCOME',      amount:270000 },
  { plate:'BYK745', date:'8/12/2025', type:'INCOME',      amount:255000 },
  { plate:'CVD343', date:'8/12/2025', type:'EXPENSE',     amount:330000, notes:'DEVOLUCION DEPOSITO' },
  { plate:'BYK745', date:'8/12/2025', type:'EXPENSE',     amount:150000 },
  { plate:'BPN190', date:'8/12/2025', type:'EXPENSE',     amount:230000 },
  { plate:'CVD343', date:'8/12/2025', type:'EXPENSE',     amount:100000 },
  { plate:'BPN190', date:'8/12/2025', type:'EXPENSE',     amount:310000 },
  { plate:'BPN190', date:'8/12/2025', type:'EXPENSE',     amount:50000 },
  { plate:'BCP242', date:'8/12/2025', type:'EXPENSE',     amount:230000, notes:'SEGURO' },
  { plate:'BOV856', date:'8/19/2025', type:'INCOME',      amount:270000 },
  { plate:'BYK745', date:'8/19/2025', type:'INCOME',      amount:270000 },
  { plate:'BPN190', date:'8/19/2025', type:'INCOME',      amount:290000 },
  { plate:'BCP242', date:'8/19/2025', type:'INCOME',      amount:300000 },
  { plate:'CVD343', date:'8/19/2025', type:'INCOME',      amount:270000 },
  { plate:'BOV856', date:'8/19/2025', type:'EXPENSE',     amount:330000 },
  { plate:'BOV856', date:'8/19/2025', type:'EXPENSE',     amount:650000, notes:'SOAT' },
  { plate:'BOV856', date:'8/19/2025', type:'EXPENSE',     amount:70000,  notes:'PARQUEADERO' },
  { plate:'CVD343', date:'8/19/2025', type:'EXPENSE',     amount:90000,  notes:'LLANTA' },
  { plate:'BPN190', date:'8/27/2025', type:'INCOME',      amount:290000 },
  { plate:'CVD343', date:'8/27/2025', type:'INCOME',      amount:270000 },
  { plate:'BOV856', date:'8/27/2025', type:'INCOME',      amount:270000 },
  { plate:'BCP242', date:'8/27/2025', type:'INCOME',      amount:300000 },
  { plate:'BYK745', date:'8/27/2025', type:'INCOME',      amount:255000 },
  { plate:'BPN190', date:'8/27/2025', type:'EXPENSE',     amount:190000, notes:'DOS LLANTAS' },
  { plate:'BPN190', date:'8/27/2025', type:'MAINTENANCE', amount:50000,  notes:'ACEITE' },
  { plate:'BPN190', date:'8/27/2025', type:'MAINTENANCE', amount:40000,  notes:'ALINEACION' },
  { plate:'BPN190', date:'8/27/2025', type:'MAINTENANCE', amount:15000,  notes:'REFRIGERANTE' },
  { plate:'CVD343', date:'8/27/2025', type:'MAINTENANCE', amount:120000, notes:'PASTILLAS' },
  { plate:'CVD343', date:'8/27/2025', type:'EXPENSE',     amount:260000 },
  // ── Marzo 2026 ────────────────────────────────────────────────────────
  { plate:'CVD343', date:'3/16/2026', type:'MAINTENANCE', amount:225000, notes:'CORREA DE DISTRIBUCION', km:195187 },
  { plate:'CVD343', date:'3/16/2026', type:'MAINTENANCE', amount:75000,  notes:'RETENES',                km:195187 },
  { plate:'CVD343', date:'3/16/2026', type:'MAINTENANCE', amount:59000,  notes:'ROTULA',                 km:195187 },
  { plate:'CVD343', date:'3/16/2026', type:'MAINTENANCE', amount:119000, notes:'BOMBA DE AGUA',          km:195187 },
  { plate:'CVD343', date:'3/16/2026', type:'MAINTENANCE', amount:200000, notes:'MANO DE OBRA DESMONTE CORREA', km:195187 },
  { plate:'BOV856', date:'3/17/2026', type:'INCOME',      amount:240000, pending:60000, notes:'ENTREGA AZUL' },
  { plate:'BYK745', date:'3/18/2026', type:'INCOME',      amount:255000, notes:'CUOTA PROFE SEM 09-14 MAR' },
  { plate:'CVD343', date:'3/20/2026', type:'MAINTENANCE', amount:280000, notes:'AMORTIGUADORES TRASEROS Y MANO DE OBRA', km:195436 },
  { plate:'CVD343', date:'3/24/2026', type:'INCOME',      amount:210000, notes:'SE DESCONTO DIA Y MEDIO' },
  { plate:'BCP242', date:'3/25/2026', type:'INCOME',      amount:240000, notes:'ENTREGA ROJO SEM 16-21 MAR' },
  { plate:'BYK745', date:'3/26/2026', type:'INCOME',      amount:255000, notes:'CUOTA PROFE SEM 16-21 MAR' },
  { plate:'BOV856', date:'3/27/2026', type:'INCOME',      amount:310000, notes:'SYMBOL AZUL 10 DIAS' },
  { plate:'CVD343', date:'3/31/2026', type:'INCOME',      amount:270000, notes:'ENTREGA' },
  // ── Abril 2026 ────────────────────────────────────────────────────────
  { plate:'BCP242', date:'4/1/2026',  type:'INCOME',      amount:220000, notes:'SE DESCUENTA TAPON Y 1 DIA' },
  { plate:'BYK745', date:'4/1/2026',  type:'INCOME',      amount:230000, notes:'SE DESCUENTA BOMBILLO' },
  { plate:'BOV856', date:'4/4/2026',  type:'INCOME',      amount:270000, notes:'ENTREGA SEM 30-04' },
  { plate:'CVD343', date:'4/7/2026',  type:'INCOME',      amount:135000, notes:'ENTREGA MITAD SEMANA SANTA' },
  { plate:'BCP242', date:'4/8/2026',  type:'INCOME',      amount:120000, notes:'ENTREGA 50% SEMANA SANTA' },
  { plate:'BYK745', date:'4/8/2026',  type:'INCOME',      amount:128000, notes:'ENTREGA PROFE 50% SEMANA SANTA' },
  { plate:'CVD343', date:'4/8/2026',  type:'MAINTENANCE', amount:170000, notes:'ARREGLO Y PINTURA 4 RINES',   km:196817 },
  { plate:'CVD343', date:'4/8/2026',  type:'MAINTENANCE', amount:360000, notes:'2 LLANTAS DELANTERAS',         km:196817 },
  { plate:'CVD343', date:'4/8/2026',  type:'MAINTENANCE', amount:65000,  notes:'MANO DE OBRA LLANTAS',         km:196817 },
  { plate:'BYK745', date:'4/13/2026', type:'MAINTENANCE', amount:160000, notes:'TIJERA DERECHA',               km:133393 },
  { plate:'BYK745', date:'4/13/2026', type:'MAINTENANCE', amount:65000,  notes:'MANO DE OBRA TIJERA' },
  { plate:'BYK745', date:'4/13/2026', type:'MAINTENANCE', amount:15000,  notes:'DOMICILIO TIJERA' },
  { plate:'CVD343', date:'4/14/2026', type:'INCOME',      amount:240000, notes:'SE DESCONTO TIEMPO CAMBIO LLANTAS' },
  { plate:'BYK745', date:'4/14/2026', type:'INCOME',      amount:183000, notes:'ENTREGA PROFE SEM STA' },
  { plate:'BOV856', date:'4/17/2026', type:'INCOME',      amount:270000, notes:'ENTREGA CARRO AZUL' },
  { plate:'CVD343', date:'4/17/2026', type:'MAINTENANCE', amount:130000, notes:'CAMBIO DE ACEITE',             km:197530 },
  { plate:'CVD343', date:'4/21/2026', type:'INCOME',      amount:270000, notes:'ENTREGA 21 ABRIL 2026' },
  { plate:'BYK745', date:'4/24/2026', type:'MAINTENANCE', amount:302000, notes:'PARQUEADERO, LAVADA, REVISION, CAMBIO ACEITE' },
  { plate:'BCP242', date:'4/24/2026', type:'MAINTENANCE', amount:337700, notes:'REVISION TECNOMECANICA',       km:217463 },
  { plate:'BCP242', date:'4/24/2026', type:'MAINTENANCE', amount:138000, notes:'CAMBIO DE ACEITE',             km:217463 },
  { plate:'BCP242', date:'4/24/2026', type:'INCOME',      amount:138000, notes:'SE DESCUENTAN DIAS POR TECNO Y CAMBIO ACEITE' },
  { plate:'BCP242', date:'4/24/2026', type:'MAINTENANCE', amount:35000,  notes:'CAMBIO LLANTA REPUESTO' },
  { plate:'CVD343', date:'4/27/2026', type:'MAINTENANCE', amount:58000,  notes:'MUÑECO BARRA MAZDA IZQ' },
  { plate:'CVD343', date:'4/27/2026', type:'MAINTENANCE', amount:20000,  notes:'MANO DE OBRA MUÑECO' },
  { plate:'CVD343', date:'4/28/2026', type:'INCOME',      amount:190000, notes:'ENTREGA, SE DESCUENTA MUÑECO' },
]

// Mapeo placa sin guión → placa con guión (como está en la DB)
const PLATE_MAP: Record<string, string> = {
  BCP242: 'BCP-242',
  BOV856: 'BOV-856',
  BYK745: 'BYK-745',
  CVD343: 'CVD-343',
  BPN190: 'BPN-190',
}

async function main() {
  const existing = await db.transaction.count()
  if (existing > 0) {
    console.log(`⚠️  Ya existen ${existing} transacciones. Para re-importar, borra la DB y corre 'npm run seed' primero.`)
    process.exit(0)
  }

  // Cargar vehículos
  const vehicles = await db.vehicle.findMany()
  const vehicleMap = new Map(vehicles.map(v => [v.plate, v.id]))

  let imported = 0
  let skipped  = 0
  const kmUpdates = new Map<string, number>() // vehicleId → km más alto

  for (const row of ROWS) {
    const normalizedPlate = PLATE_MAP[row.plate]
    if (!normalizedPlate) { skipped++; continue }

    const vehicleId = vehicleMap.get(normalizedPlate)
    if (!vehicleId) { skipped++; continue }

    if (row.amount <= 0) { skipped++; continue }

    await db.transaction.create({
      data: {
        vehicleId,
        date:          parseDate(row.date),
        type:          row.type,
        amount:        row.amount,
        pendingAmount: row.pending ?? 0,
        notes:         row.notes ?? null,
        km:            row.km ?? null,
        createdBy:     'import',
      },
    })

    if (row.km) {
      const current = kmUpdates.get(vehicleId) ?? 0
      if (row.km > current) kmUpdates.set(vehicleId, row.km)
    }

    imported++
  }

  // Actualizar km de los vehículos
  for (const [vehicleId, km] of kmUpdates) {
    await db.vehicle.update({ where: { id: vehicleId }, data: { currentKm: km } })
  }

  console.log(`✅ Importadas ${imported} transacciones, ${skipped} omitidas, ${kmUpdates.size} km actualizados.`)
  await db.$disconnect()
}

main().catch(e => { console.error(e); process.exit(1) })
