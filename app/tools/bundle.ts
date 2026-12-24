// Builds app/dist, the folder tools/v2.py packs into the firmware.
import * as esbuild from 'esbuild'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('..', import.meta.url))
export const dist = join(root, 'dist')

// Names end in a hash, so Clover lets phones keep these files for a year. See FIXED_NAME in tools/v2.py.
const options: esbuild.BuildOptions = {
  absWorkingDir: root,
  entryPoints: { app: 'src/main.tsx', first: 'src/first.ts', style: 'src/styles/style.css', rest: 'src/styles/rest.css' },
  outdir: 'dist',
  bundle: true,
  format: 'esm',
  splitting: true,
  minify: true,
  target: ['safari16.4', 'chrome111'],
  entryNames: 'a/[name]-[hash]',
  chunkNames: 'a/[name]-[hash]',
  assetNames: 'a/[name]-[hash]',
  loader: { '.woff2': 'file' },
  jsx: 'automatic',
  jsxImportSource: 'preact',
  legalComments: 'none',
  metafile: true,
  logLevel: 'warning',
}

// Fills in the names that carry a hash. The first load is the page and whatever it names here. The first script goes into
// the page itself: it helps when a file got lost, so it can't be one. Clover's security policy names it by its hash.
async function writePage(result: esbuild.BuildResult) {
  const outputs = Object.entries(result.metafile!.outputs)
  const named = (entry: string) => {
    const found = outputs.find(([, output]) => output.entryPoint === entry)
    if (!found) throw new Error(`${entry} wasn't built`)
    return { path: '/' + relative('dist', found[0]).replaceAll('\\', '/'), output: found[1] }
  }
  const script = named('src/main.tsx')
  const style = named('src/styles/style.css')
  const soon = script.output.imports
    .filter((one) => one.kind === 'import-statement')
    .map((one) => `<link rel="modulepreload" href="/${relative('dist', one.path).replaceAll('\\', '/')}">\n`)
  const first = join(root, 'dist', named('src/first.ts').path)
  const within = (await readFile(first, 'utf8')).trim()
  if (/<\/script|<!--/i.test(within)) throw new Error('first.ts has something in it that would end its element')
  await rm(first)
  const page = (await readFile(join(root, 'src/index.html'), 'utf8'))
    .replace('<!-- preload -->\n', soon.join(''))
    .replace('/style.css', style.path)
    .replace('/rest.css', named('src/styles/rest.css').path)
    .replace('<script src="/first.js"></script>', () => `<script>${within}</script>`)
    .replace('/main.js', script.path)
  await mkdir(dist, { recursive: true })
  await writeFile(join(dist, 'index.html'), page)
  if (existsSync(join(root, 'assets'))) await cp(join(root, 'assets'), dist, { recursive: true })
}

const page: esbuild.Plugin = {
  name: 'page',
  setup(build) {
    build.onStart(() => rm(dist, { recursive: true, force: true }))
    build.onEnd(async (result) => {
      if (!result.errors.length) await writePage(result)
    })
  },
}

export const build = () => esbuild.build({ ...options, plugins: [page] })
export const watch = async () => {
  const context = await esbuild.context({ ...options, plugins: [page] })
  await context.watch()
  return context
}
