// Packs the real app, the pretend server, the pictures and the font into one HTML file
import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.join(here, '../web')
const need = createRequire(path.join(web, 'package.json'))
const tw = need('@tailwindcss/postcss')
const postcss = createRequire(need.resolve('@tailwindcss/postcss'))('postcss')
const data = (file, type) => `data:${type};base64,${readFileSync(path.join(web, file)).toString('base64')}`

const pictures = { '/icon.svg': data('public/icon.svg', 'image/svg+xml') }
for (const n of ['coins1', 'coins2', 'coins3', 'hero', 'podium', 'tile']) pictures[`/3d/${n}.webp`] = data(`public/3d/${n}.webp`, 'image/webp')

const swap = { 'next/link': 'next.jsx', 'next/navigation': 'next.jsx', '@/lib/api': 'api.js', '@/lib/install': 'phone.js', '@/lib/push': 'phone.js' }
const zeus = {
  name: 'zeus',
  setup(b) {
    b.onResolve({ filter: /^(next\/|@\/)/ }, (a) => (swap[a.path] ? { path: path.join(here, swap[a.path]) } : b.resolve(path.join(web, 'src', a.path.slice(2)), { resolveDir: web, kind: a.kind })))
    b.onLoad({ filter: /web[\\/]src[\\/].*\.tsx$/ }, (a) => ({
      loader: 'tsx',
      contents: readFileSync(a.path, 'utf8').replace(/src="(\/(?:icon|3d\/)[^"]+)"/g, 'src={window.__pictures["$1"]}').replace(/src=\{(`\/3d\/[^`]+`)\}/g, 'src={window.__pictures[$1]}'),
    }))
  },
}
const out = await build({
  entryPoints: [path.join(here, 'main.jsx')], bundle: true, write: false, minify: true, format: 'iife', target: 'es2022', jsx: 'automatic',
  nodePaths: [path.join(web, 'node_modules')], plugins: [zeus], logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_WHATSAPP': '""', 'window.location.origin': '"https://zeusajor.name.ng"' },
})
const styles = readFileSync(path.join(web, 'src/app/globals.css'), 'utf8') + `\n@source "${here.replaceAll('\\', '/')}/*.jsx";\n` + readFileSync(path.join(here, 'extra.css'), 'utf8')
const css = (await postcss([tw({ base: path.join(web, 'src'), optimize: true })]).process(styles, { from: path.join(web, 'src/app/globals.css') })).css
const fonts = [500, 700, 800, 900].map((w) => `@font-face{font-family:"Red Hat Display";font-weight:${w};font-display:swap;src:url(${data(`node_modules/@fontsource/red-hat-display/files/red-hat-display-latin-${w}-normal.woff2`, 'font/woff2')})format("woff2")}`).join('')
const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script')

writeFileSync(path.join(here, 'zeus-prototype.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Zeus Ajor prototype</title>
<meta name="claude:search" content="A clickable prototype of Zeus Ajor, a rotating savings (ajor) app. Switch between the public website, a member's phone app and the admin screens, pay a round, confirm receipts and record a cash-out. Green and white with a 3D circle of slots. All members and amounts are samples.">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#04260f">
<style>${fonts}${css}</style></head>
<body><div id="root"><p style="padding:40px 20px">Opening Zeus…</p></div>
<script>window.__pictures=${JSON.stringify(pictures)}</script>
<script>${js}</script></body></html>`)
console.log('Made zeus-prototype.html')
