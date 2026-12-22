import { strFromU8, unzipSync } from 'fflate'
import { validateBlocks, type Block } from '../src/letter.ts'

function blocks(lines: string[], page: number | null = null) {
  return lines.map((text, i) => ({ text: text.trim(), page, position: i + 1 })).filter((b) => b.text)
}
export function plainText(text: string) {
  if (text.includes('\u0000')) throw Error('נדרש קובץ טקסט UTF-8.')
  return validateBlocks(blocks(text.replace(/^\uFEFF/, '').split(/\r\n?|\n/)))
}
function word(bytes: Uint8Array) {
  let size = 0
  const xml = unzipSync(bytes, {
    filter: (f) => {
      if (f.name !== 'word/document.xml') return false
      size += f.originalSize
      if (size > 2_000_000) throw Error('קובץ Word גדול מדי.')
      return true
    },
  })['word/document.xml']
  if (!xml) throw Error('לא נמצא גוף מסמך Word.')
  const text = strFromU8(xml)
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('מסמך Word לא נתמך.')
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.querySelector('parsererror')) throw Error('מבנה Word לא תקין.')
  const paragraphs = Array.from(doc.getElementsByTagNameNS('*', 'p'))
  return validateBlocks(
    blocks(
      paragraphs.map((p) =>
        Array.from(p.getElementsByTagNameNS('*', 't'))
          .filter((t) => {
            let parent = t.parentElement
            while (parent && parent !== p) {
              if (['del', 'moveFrom', 'p'].includes(parent.localName)) return false
              parent = parent.parentElement
            }
            return true
          })
          .map((t) => t.textContent || '')
          .join(''),
      ),
    ),
  )
}
type Piece = { str: string; dir: string; transform: number[]; hasEOL: boolean }
// PDF.js can emit physically ordered RTL words, each already internally shaped.
// Reorder pieces on a single baseline without reversing text within a word.
export function pdfLines(items: Piece[]) {
  const lines: string[] = []
  let pieces: Piece[] = [],
    lastY = NaN
  function flush() {
    if (!pieces.length) return
    const rtl =
      pieces.some((p) => p.dir === 'rtl') &&
      pieces.reduce(
        (n, p) => n + (p.dir === 'rtl' ? 1 : -1) * (p.str.match(/[a-zA-Zא-ת]/g)?.length ?? 0),
        0,
      ) > 0
    if (rtl) pieces.sort((a, b) => b.transform[4] - a.transform[4])
    const line = pieces
      .map((p) => p.str)
      .join('')
      .trim()
    if (line) lines.push(line)
    pieces = []
  }
  for (const item of items) {
    const y = item.transform[5]
    if (Math.abs(y - lastY) > 3) flush()
    if (item.str) pieces.push(item)
    lastY = y
    if (item.hasEOL) flush()
  }
  flush()
  return lines
}
async function pdf(bytes: Uint8Array) {
  const path = '/pdf-reader.js'
  const lib: typeof import('pdfjs-dist') = await import(path)
  lib.GlobalWorkerOptions.workerSrc = '/pdf-worker.js'
  const job = lib.getDocument({
    data: bytes,
    useWorkerFetch: false,
    useWasm: false,
    disableFontFace: true,
    stopAtErrors: true,
  })
  try {
    const doc = await job.promise
    if (doc.numPages > 20) throw Error('עד 20 עמודי PDF.')
    const out: Block[] = []
    for (let page = 1; page <= doc.numPages; page++) {
      const sheet = await doc.getPage(page)
      const content = await sheet.getTextContent()
      const lines = pdfLines(content.items.filter((i) => 'str' in i))
      const segments = blocks(lines, page)
      if (!segments.length) throw Error('בעמוד ' + page + ' אין שכבת טקסט. קובץ סרוק דורש בדיקה ידנית.')
      out.push(...segments)
      validateBlocks(out)
    }
    return validateBlocks(out)
  } finally {
    await job.destroy()
  }
}
export async function readLetter(file: File) {
  if (!file.size || file.size > 4_000_000) throw Error('נדרש קובץ שאינו ריק, עד 4MB.')
  const data = new Uint8Array(await file.arrayBuffer())
  try {
    if (/\.txt$/i.test(file.name))
      return plainText(new TextDecoder('utf-8', { fatal: true }).decode(data))
    if (/\.docx$/i.test(file.name)) return word(data)
    if (/\.pdf$/i.test(file.name)) return await pdf(data)
  } catch (err) {
    if (err instanceof Error && /^[א-ת]/.test(err.message)) throw err
  }
  throw Error('לא ניתן לקרוא את המסמך. אפשר לבחור TXT בקידוד UTF-8, גוף DOCX או PDF טקסטואלי ללא סיסמה.')
}
