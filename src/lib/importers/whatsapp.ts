// Parser de exports de WhatsApp ("Exportar chat" → _chat.txt + media).
//
// Estado: LISTO PARA USAR pero pendiente de archivos reales.
// Cuando el dueño deje los exports en HdvCarros/whatsapp/<chat>/, correr:
//   npm run import:whatsapp -- --dry-run    (informe de qué se encontró)
//   npm run import:whatsapp                 (escribe en la BD)

export type WhatsAppMessage = {
  timestamp: Date
  sender: string
  text: string
  attachment: string | null // nombre de archivo adjunto, si el mensaje es "<archivo adjunto>"
}

// Formatos de línea de _chat.txt (varían por OS/idioma):
//   [8/12/25, 14:03:22] Sara Yepes: mensaje
//   12/8/25, 2:03 p. m. - Sara Yepes: mensaje
const LINE_RE =
  /^\[?(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?)?\]?\s*[-–]?\s*([^:]+):\s?([\s\S]*)$/i

const ATTACHMENT_RE =
  /<(?:adjunto|attached|archivo adjunto):?\s*([^>]+)>|‎?([\w.-]+\.(?:jpg|jpeg|png|pdf|opus|mp4|webp))\s*\(archivo adjunto\)/i

/** Parsea el contenido de un _chat.txt a mensajes. Une líneas de continuación. */
export function parseChat(content: string): WhatsAppMessage[] {
  const lines = content.split(/\r?\n/)
  const messages: WhatsAppMessage[] = []

  for (const line of lines) {
    const m = line.match(LINE_RE)
    if (!m) {
      // continuación del mensaje anterior
      if (messages.length) messages[messages.length - 1].text += '\n' + line
      continue
    }
    const [, dd, mm, yyRaw, hhRaw, min, sec, ampm, sender, body] = m
    let hh = parseInt(hhRaw, 10)
    if (/p/i.test(ampm ?? '') && hh < 12) hh += 12
    if (/a/i.test(ampm ?? '') && hh === 12) hh = 0
    const yy = yyRaw.length === 2 ? 2000 + parseInt(yyRaw, 10) : parseInt(yyRaw, 10)
    const timestamp = new Date(yy, parseInt(mm, 10) - 1, parseInt(dd, 10), hh, parseInt(min, 10), sec ? parseInt(sec, 10) : 0)

    const att = body.match(ATTACHMENT_RE)
    messages.push({
      timestamp,
      sender: sender.trim(),
      text: body.trim(),
      attachment: att ? (att[1] || att[2] || '').trim() : null,
    })
  }
  return messages
}

export type ClassifiedItem =
  | { type: 'payment'; amount: number; date: Date; ref?: string; attachment?: string; raw: string }
  | { type: 'invoice'; amount?: number; date: Date; vendor?: string; attachment?: string; raw: string }
  | { type: 'novedad'; category: string; date: Date; attachment?: string; raw: string }
  | { type: 'worked_day'; status: 'NOT_WORKED' | 'WORKSHOP'; date: Date; raw: string }
  | { type: 'unknown'; date: Date; raw: string; attachment?: string }

const AMOUNT_RE = /\$?\s?(\d{1,3}(?:[.,]\d{3})+|\d{4,7})/

/** Heurística de clasificación. Lo ambiguo cae en 'unknown' para revisión manual. */
export function classifyMessage(msg: WhatsAppMessage): ClassifiedItem {
  const t = msg.text.toLowerCase()
  const amountMatch = msg.text.match(AMOUNT_RE)
  const amount = amountMatch ? parseInt(amountMatch[1].replace(/[.,]/g, ''), 10) : undefined

  if (/comprobante|nequi|transferencia|env[ií]o a banco|pag[oué]|consign/.test(t) && amount) {
    return { type: 'payment', amount, date: msg.timestamp, attachment: msg.attachment ?? undefined, raw: msg.text }
  }
  if (/factura|repuesto|taller|mano de obra/.test(t)) {
    return { type: 'invoice', amount, date: msg.timestamp, attachment: msg.attachment ?? undefined, raw: msg.text }
  }
  if (/choqu|accidente|golpe|rayaron|se var|no prende|humo|fuga|comparendo|multa|grúa|grua|polic[ií]a/.test(t)) {
    const category = /comparendo|multa/.test(t)
      ? 'MULTA'
      : /choqu|accidente|golpe/.test(t)
        ? 'ACCIDENTE'
        : 'MECANICO'
    return { type: 'novedad', category, date: msg.timestamp, attachment: msg.attachment ?? undefined, raw: msg.text }
  }
  if (/no trabaj|no rod[oó]|en el taller|est[aá] en taller/.test(t)) {
    return {
      type: 'worked_day',
      status: /taller/.test(t) ? 'WORKSHOP' : 'NOT_WORKED',
      date: msg.timestamp,
      raw: msg.text,
    }
  }
  return { type: 'unknown', date: msg.timestamp, raw: msg.text, attachment: msg.attachment ?? undefined }
}
