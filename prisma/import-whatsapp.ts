// Importa exports de WhatsApp desde HdvCarros/whatsapp/<chat>/.
// Cada carpeta debe tener el _chat.txt y sus adjuntos.
//
//   npm run import:whatsapp -- --dry-run   → informe, no escribe nada
//   npm run import:whatsapp                → escribe en la BD
//
// PENDIENTE: correr cuando el dueño deje los archivos. Las notas de voz (.opus)
// no se transcriben automáticamente — se listan para pasar a texto manualmente.

import { promises as fs } from 'node:fs'
import path from 'node:path'
import { parseChat, classifyMessage } from '../src/lib/importers/whatsapp'
import { makeClient } from './_client'

const db = makeClient()
const DRY = process.argv.includes('--dry-run')
const ROOT = path.join(process.cwd(), 'HdvCarros', 'whatsapp')

async function main() {
  console.log(`▶ Import WhatsApp ${DRY ? '(DRY RUN)' : ''}\n`)

  let chatDirs: string[]
  try {
    chatDirs = (await fs.readdir(ROOT, { withFileTypes: true }))
      .filter((e) => e.isDirectory())
      .map((e) => path.join(ROOT, e.name))
  } catch {
    console.log(`⚠ No existe ${ROOT}.`)
    console.log('  Deja ahí una carpeta por chat con su _chat.txt y adjuntos, y vuelve a correr.')
    process.exit(0)
  }

  const summary = { payment: 0, invoice: 0, novedad: 0, worked_day: 0, unknown: 0, audio: 0 }

  for (const dir of chatDirs) {
    const files = await fs.readdir(dir)
    const chatFile = files.find((f) => /_chat\.txt$/i.test(f) || /\.txt$/i.test(f))
    if (!chatFile) {
      console.log(`  ⚠ ${path.basename(dir)}: sin _chat.txt`)
      continue
    }
    const content = await fs.readFile(path.join(dir, chatFile), 'utf8')
    const messages = parseChat(content)
    console.log(`  ${path.basename(dir)}: ${messages.length} mensajes`)

    for (const msg of messages) {
      if (msg.attachment && /\.opus$/i.test(msg.attachment)) {
        summary.audio++
        console.log(`     🎤 audio sin transcribir: ${msg.attachment} (${msg.timestamp.toISOString().slice(0, 16)})`)
        continue
      }
      const item = classifyMessage(msg)
      summary[item.type]++
      if (DRY && item.type !== 'unknown') {
        console.log(`     [${item.type}] ${msg.timestamp.toISOString().slice(0, 10)} — ${item.raw.slice(0, 70)}`)
      }
    }
  }

  console.log('\n  Resumen de clasificación:')
  for (const [k, v] of Object.entries(summary)) console.log(`     ${k.padEnd(12)} ${v}`)

  if (DRY) {
    console.log('\n  (dry run) No se escribió nada. Revisa el mapeo y corre sin --dry-run.')
  } else {
    console.log('\n  ⚠ La escritura real aún no está implementada — necesita el mapeo confirmado')
    console.log('     con los archivos reales (qué chat, qué vehículo, cómo ligar).')
  }
}

main()
  .catch((e) => {
    console.error('❌', e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
