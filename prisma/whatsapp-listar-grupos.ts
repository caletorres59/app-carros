// Lista los chats de grupo de la instancia de Green-API para copiar el chatId
// del grupo al que se enviarán los avisos (GREENAPI_GROUP_CHAT_ID en .env.local).
//
//   npm run whatsapp:grupos
//
// Requiere GREENAPI_ID_INSTANCE y GREENAPI_API_TOKEN en .env.local, y que el
// número ya esté vinculado (QR escaneado) en el panel de Green-API.

const id = process.env.GREENAPI_ID_INSTANCE
const token = process.env.GREENAPI_API_TOKEN

async function main() {
  if (!id || !token) {
    console.error('Falta GREENAPI_ID_INSTANCE o GREENAPI_API_TOKEN en .env.local')
    process.exit(1)
  }

  const url = `https://api.green-api.com/waInstance${id}/getChats/${token}`
  const res = await fetch(url)
  if (!res.ok) {
    console.error(`Green-API respondió ${res.status}: ${await res.text()}`)
    process.exit(1)
  }

  const chats = (await res.json()) as { id: string; name?: string }[]
  const grupos = chats.filter((c) => c.id.endsWith('@g.us'))

  if (grupos.length === 0) {
    console.log('No se encontraron grupos. ¿El número está vinculado y el grupo tiene actividad reciente?')
    return
  }

  console.log('\nGrupos encontrados:\n')
  for (const g of grupos) {
    console.log(`  ${g.name ?? '(sin nombre)'}`)
    console.log(`  GREENAPI_GROUP_CHAT_ID="${g.id}"\n`)
  }
}

main()
