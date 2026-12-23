// Puts the try-out into one page that opens from disk: node tryout/build.ts [file] [--inside]
// With --inside it leaves out the outermost tags, for a site that adds its own.
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import * as esbuild from 'esbuild'

const [out = 'build/tryout.html', inside] = process.argv.slice(2)
const { outputFiles } = await esbuild.build({
  entryPoints: ['tryout/main.tsx', 'tryout/style.css'],
  bundle: true,
  write: false,
  outdir: 'build',
  format: 'iife',
  minify: true,
  target: ['safari16.4', 'chrome111'],
  jsx: 'automatic',
  jsxImportSource: 'preact',
})
const find = (end: string) => outputFiles.find((one) => one.path.endsWith(end))!.text.trim()
const fonts = 'family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,500..700&family=Instrument+Serif&family=Nunito:wght@500..800&display=swap'

const frame = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
`

await mkdir(dirname(out), { recursive: true })
await writeFile(out, `${inside ? '' : frame}<title>Hills, Bloom, Blocks</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fonts}">
<style>${find('.css')}</style>
<div id="app"></div>
<script>${find('.js')}</script>
`)
console.log(`${out}: ${Math.round((find('.css').length + find('.js').length) / 1024)} KB`)
