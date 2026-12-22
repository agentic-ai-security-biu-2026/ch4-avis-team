import { unzipSync, strFromU8 } from 'fflate'

// Template-specific local reader. Only the two 10.4 rows are shown. No macros,
// external relationships, workbook formulas, links or HTML are executed.
export async function readBook(file: File) {
  if (file.size > 1_000_000) throw Error('קובץ גדול מדי. בחרו תבנית 1.4 ריקה עד 1 MB.')
  let size = 0
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (meta) => {
      if (!/^xl\/(?:sharedStrings|workbook|worksheets\/sheet[12])\.xml$/.test(meta.name)) return false
      size += meta.originalSize
      if (size > 4_000_000) throw Error('תוכן הקובץ גדול מדי')
      return true
    },
  })
  function xml(path: string) {
    const data = files['xl/' + path + '.xml']
    if (!data) throw Error('נדרש קובץ XLSX של שאלון 1.4')
    const raw = strFromU8(data)
    if (/<!DOCTYPE|<!ENTITY/i.test(raw)) throw Error('XML אינו נתמך')
    const doc = new DOMParser().parseFromString(raw, 'application/xml')
    if (doc.querySelector('parsererror')) throw Error('קובץ פגום')
    return doc
  }
  const strings = Array.from(xml('sharedStrings').querySelectorAll('si'), (el) => el.textContent || '')
  const names = Array.from(xml('workbook').querySelectorAll('sheet'), (e) => e.getAttribute('name'))
  if (names[0] !== 'שאלון 1.4' || names[1] !== 'שאלון 1.4- מודול בנקאי')
    throw Error('הגיליונות לא תואמים לתבנית ההדגמה.')
  return [1, 2].map((index) => {
    const doc = xml('worksheets/sheet' + index)
    function cell(key: string) {
      const el = doc.querySelector('c[r="' + key + '"]')
      if (el?.querySelector('f')) throw Error('תא נוסחה אינו ראיה נתמכת')
      const v = el?.querySelector('v')?.textContent || ''
      return (el?.getAttribute('t') === 's' ? strings[+v] : v)?.trim() || ''
    }
    const rows = Array.from(doc.querySelectorAll('row'), (r) => r.getAttribute('r')).filter(
      (n) => cell('D' + n) === '10.4',
    )
    if (rows.length !== 1) throw Error('בקרה 10.4 חסרה או כפולה')
    const row = rows[0],
      question = cell('G' + row),
      depth = cell('I' + row)
    // Validate known wording. Unknown clauses stay out of the running demo.
    const q = /^האם בארגונך רשומות הלוג נשמרות למשך (\d+) חודשים לפחות\?$/.exec(question)
    const d =
      /^1\. מינימום נדרש : שמירת כל רשומות הלוג למשך (שנה לפחות|\d+ חודשים)\. הלוגים כוללים/.exec(
        depth.replace(/\s+/g, ' '),
      )
    const months = d?.[1] === 'שנה לפחות' ? 12 : parseInt(d?.[1] || '')
    if (!q || +q[1] !== 6 || months !== (index === 1 ? 6 : 12))
      throw Error('הניסוח או הסף שונה מהתבנית המוכרת. נדרשת בדיקה ידנית.')
    return { question, depth, months, row }
  })
}
