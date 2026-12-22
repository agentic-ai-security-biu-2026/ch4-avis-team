import { strFromU8, unzipSync } from 'fflate'
import type { Control } from '../src/planner.ts'

// Read the workbook as inert data. Resolve sheets using their workbook relationships,
// never follow external targets and never read an answer column into a model request.
export async function readQuestionnaire(file: File): Promise<Control[]> {
  if (file.size > 4_000_000) throw Error('הקובץ גדול מ־4 MB')
  let size = 0
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (f) => {
      if (
        !/^xl\/(sharedStrings|styles|workbook|worksheets\/sheet\d+|_rels\/workbook\.xml\.rels)(\.xml)?$/.test(
          f.name,
        )
      )
        return false
      size += f.originalSize
      if (size > 14_000_000) throw Error('הקובץ גדול מדי לאחר פתיחה')
      return true
    },
  })
  function xml(path: string) {
    if (!Object.hasOwn(files, path)) throw Error('חסר גיליון בקובץ XLSX')
    const text = strFromU8(files[path])
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('תוכן XML אינו נתמך')
    const doc = new DOMParser().parseFromString(text, 'application/xml')
    if (doc.querySelector('parsererror')) throw Error('קובץ פגום')
    return doc
  }
  const strings = files['xl/sharedStrings.xml']
    ? Array.from(xml('xl/sharedStrings.xml').querySelectorAll('si'), (n) => n.textContent ?? '')
    : []
  const formats = files['xl/styles.xml']
    ? Array.from(xml('xl/styles.xml').querySelectorAll('cellXfs > xf'), (el) =>
        el.getAttribute('numFmtId'),
      )
    : []
  const links = Array.from(xml('xl/_rels/workbook.xml.rels').querySelectorAll('Relationship'))
  const out: Control[] = []
  const fields = [
    'section',
    '',
    'topic',
    'id',
    'risk',
    'level',
    'question',
    'notes',
    'depth',
    'evidence',
    'review',
  ] as const
  for (const sh of xml('xl/workbook.xml').querySelectorAll('sheet')) {
    if (sh.getAttribute('state') && sh.getAttribute('state') !== 'visible') continue
    const sheet = sh.getAttribute('name')!
    const link = links.find((r) => r.getAttribute('Id') === sh.getAttribute('r:id'))
    const target = link?.getAttribute('Target')?.replace(/^\/xl\//, '')
    if (
      link?.getAttribute('TargetMode') === 'External' ||
      !target ||
      !/^worksheets\/sheet\d+\.xml$/.test(target)
    )
      throw Error('הפניה לגיליון אינה נתמכת')
    const rows = Array.from(xml('xl/' + target).querySelectorAll('sheetData > row'))
    let found = false
    for (const row of rows) {
      const number = Number(row.getAttribute('r'))
      const record: Control = {
        row: number,
        sheet,
        section: '',
        topic: '',
        id: '',
        risk: '',
        level: '',
        question: '',
        notes: '',
        depth: '',
        evidence: '',
        review: '',
      }
      for (const cell of row.querySelectorAll('c')) {
        const col = /^([A-K])\d+$/.exec(cell.getAttribute('r') || '')?.[1]
        if (!col) continue
        const field = fields[col.charCodeAt(0) - 65]
        if (!field) continue
        if (cell.querySelector('f') || cell.getAttribute('t') === 'e')
          throw Error('תא מחושב או שגוי בשורה ' + number + ' בגיליון ' + sheet)
        const v = cell.querySelector('v')?.textContent ?? ''
        const value =
          cell.getAttribute('t') === 's'
            ? strings[Number(v)]
            : cell.getAttribute('t') === 'inlineStr'
              ? cell.querySelector('is')?.textContent
              : v
        if (value == null) throw Error('ערך טקסט חסר בשורה ' + number)
        if ((!cell.hasAttribute('t') || cell.getAttribute('t') === 'n') && v && Number.isFinite(+v)) {
          // Excel style 0.00 distinguishes e.g. control 9.10 from 9.1.
          record[field] =
            field === 'id' && formats[Number(cell.getAttribute('s'))] === '2'
              ? Number(v).toFixed(2)
              : String(Number(v))
          continue
        }
        record[field] = value.replace(/\s+/g, ' ').trim()
      }
      if (!found) {
        found =
          record.question === 'הבקרה' &&
          record.id.includes('בקרה') &&
          record.depth.includes('יישום') &&
          record.evidence.includes('ראיות')
        continue
      }
      if (!record.question && !record.id) continue
      if (!record.question) throw Error('נוסח הבקרה חסר בשורה ' + number)
      out.push(record)
    }
    if (!found) throw Error('מבנה עמודות לא מוכר בגיליון ' + sheet + '. בחרו שאלון ספקים בתבנית 1.4.')
  }
  if (!out.length || out.length > 500) throw Error('נדרש שאלון ובו 1 עד 500 שורות בקרה')
  return out
}
