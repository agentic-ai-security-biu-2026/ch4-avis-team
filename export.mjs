// Standalone local review. All markup from the spreadsheet and AI remains escaped React text.
import { withComparison } from './src/comparison.ts'
import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
const source = join(process.env.PLANNER_DIR || '.local', 'analysis.json')
const lab = process.argv.includes('--lab')
let data = lab ? null : JSON.parse(await readFile(source, 'utf8'))
if (!lab && process.env.COMPARE_FILE) {
  data = withComparison(data, JSON.parse(await readFile(process.env.COMPARE_FILE, 'utf8')))
}
const target = lab
  ? process.argv[3] || '../ControlPilot-lab.html'
  : process.argv[2] || join(process.env.PLANNER_DIR || '.local', 'report.html')
const bundle = await build({
  entryPoints: [lab ? 'web/lab-report.tsx' : 'web/report.tsx'],
  bundle: true,
  outdir: 'dist',
  write: false,
  minify: true,
  loader: { '.woff2': 'dataurl' },
  define: { 'process.env.NODE_ENV': '"production"' },
})
const get = (suffix) => bundle.outputFiles.find((f) => f.path.endsWith(suffix)).text
const safeData = JSON.stringify(data).replaceAll('<', '\\u003c')
const output = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; img-src data:; base-uri 'none'; form-action 'none'">
<title>ControlPilot · ${lab ? 'בדיקת בקרות' : 'תוכניות בדיקה'}</title><style>${get('.css')}</style></head>
<body><div id="root"></div><script type="application/json" id="report-data">${safeData}</script><script>${get('.js').replaceAll('</script', '<\\/script')}</script></body></html>`
await writeFile(target, output, { mode: 0o600 })
if (lab) console.log('Saved', target)
else console.log('Saved', target, data.items.filter((i) => i.result).length, '/', data.items.length)
