import { build } from 'esbuild'
import { mkdir, copyFile } from 'node:fs/promises'
await mkdir('dist', { recursive: true })
await build({
  entryPoints: ['web/main.tsx'],
  bundle: true,
  minify: true,
  outdir: 'dist',
  loader: { '.woff2': 'file' },
  define: { 'process.env.NODE_ENV': '"production"' },
})
await copyFile('web/index.html', 'dist/index.html')
await copyFile('node_modules/pdfjs-dist/legacy/build/pdf.min.mjs', 'dist/pdf-reader.js')
await copyFile('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'dist/pdf-worker.js')
