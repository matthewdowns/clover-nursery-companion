// Builds app/dist, the folder tools/v2.py packs into the firmware. Beside each file is the same one compressed, as phones get it.
import * as esbuild from 'esbuild'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join, parse } from 'node:path'
import { fileURLToPath } from 'node:url'
import { smaller, zip } from './pack.ts'

export const root = fileURLToPath(new URL('..', import.meta.url))
export const dist = join(root, 'dist')

const entries = { app: 'src/main.tsx', first: 'src/first.ts', style: 'src/styles/style.css', rest: 'src/styles/rest.css' }
// The later parts say that they come after `app.tsx`. In the app that's all of `main.tsx`, and then the page waits for one script,
// not for one that asks for another. The demo has a main file of its own.
const oneScript: esbuild.Plugin = {
  name: 'one script',
  setup: (build) => build.onResolve({ filter: /\/app\.tsx$/ }, ({ importer }) => (/screens.\w+\.ts$/.test(importer) ? { path: join(root, entries.app) } : undefined)),
}
const options = {
  absWorkingDir: root,
  entryPoints: entries,
  outdir: 'dist',
  bundle: true,
  write: false,
  format: 'esm',
  splitting: true,
  minify: true,
  target: ['safari16.4', 'chrome111'],
  entryNames: 'a/[name]',
  chunkNames: 'a/[name]-[hash]',
  assetNames: 'a/[name]-[hash]',
  loader: { '.woff2': 'file' },
  jsx: 'automatic',
  jsxImportSource: 'preact',
  legalComments: 'none',
  metafile: true,
  logLevel: 'warning',
  plugins: [oneScript],
} satisfies esbuild.BuildOptions

const text = new Set(['.html', '.js', '.css', '.svg', '.webmanifest'])
const lines = (words: string) => words.replaceAll('\r\n', '\n') // Windows may have checked it out with others.

// Names end in a hash, so Clover lets phones keep these files for a year. See FIXED_NAME in tools/v2.py.
// A script never names another one with its hash: it says "rest", and a map in the page has the file. Otherwise a new word on
// one page of the app would rename every script, and phones would fetch them all again after an update.
async function write(result: esbuild.BuildResult<typeof options>, packed: boolean) {
  const files = new Map<string, string | Uint8Array>()
  const outputs = Object.entries(result.metafile.outputs).map(([path, { entryPoint, imports }]) => ({
    path, entryPoint, imports, file: result.outputFiles.find((one) => one.path.replaceAll('\\', '/').endsWith(path))!,
  }))
  const isScript = ({ path, entryPoint }: { path: string; entryPoint?: string | undefined }) => path.endsWith('.js') && entryPoint !== entries.first
  // What two parts share has no name of its own, so it goes by the parts that use it.
  const scripts = outputs.filter(isScript).filter((one) => !(one.entryPoint === entries.app && one.imports.length))
  const users = (path: string) => scripts.flatMap(({ entryPoint, imports }) => (entryPoint && imports.some((to) => to.path === path && to.kind === 'import-statement') ? [parse(entryPoint).name] : [])).sort()
  const has = (path: string, source: string) => source in result.metafile.outputs[path]!.inputs
  const names = new Map(scripts.map(({ path, entryPoint }) => [path, entryPoint ? parse(entryPoint).name : has(path, entries.app) ? 'app' : users(path).join('-')]))
  if (new Set(names.values()).size < names.size) throw new Error(`Two scripts have one name: ${[...names.values()].join(', ')}`)

  const kept = (name: string, end: string, what: string) => {
    const path = `/a/${name}-${createHash('sha256').update(what).digest('hex').slice(0, 10)}${end}`
    files.set(path, what)
    return path
  }
  const map: Record<string, string> = {}
  for (const { path, imports, file } of scripts) {
    let code = packed ? await smaller(file.text) : file.text.trim()
    for (const to of new Set(imports.filter((one) => !one.external).map((one) => one.path))) {
      const parts = code.split(`"./${basename(to)}"`)
      if (parts.length < 2) throw new Error(`${path} doesn't name ${to}`)
      code = parts.join(`"${names.get(to)}"`)
    }
    map[names.get(path)!] = kept(names.get(path)!, '.js', code)
  }
  const of = (entry: string) => outputs.find((one) => one.entryPoint === entry)!
  const style = (entry: string) => kept(basename(of(entry).path, '.css'), '.css', of(entry).file.text.trim())
  for (const { path, file } of outputs) if (path.endsWith('.woff2')) files.set(path.replace('dist', ''), file.contents)

  // The first script goes into the page itself: it helps when a file got lost, so it can't be one. Clover's security policy
  // names it by its hash, and the map too.
  const within = packed ? await smaller(of(entries.first).file.text, false) : of(entries.first).file.text.trim()
  if (/<\/script|<!--/i.test(within)) throw new Error('first.ts has something in it that would end its element')
  files.set('/index.html', lines(await readFile(join(root, 'src/index.html'), 'utf8'))
    .replace('<!-- map -->', () => `<script type="importmap">${JSON.stringify({ imports: map })}</script>`)
    .replace('/style.css', style(entries.style))
    .replace('/rest.css', style(entries.rest))
    .replace('<script src="/first.js"></script>', () => `<script>${within}</script>`)
    .replace('/main.js', map.app!))

  const assets = join(root, 'assets')
  for (const name of existsSync(assets) ? await readdir(assets) : []) {
    const what = await readFile(join(assets, name))
    files.set(`/${name}`, text.has(extname(name)) ? lines(what.toString()) : what)
  }

  await rm(dist, { recursive: true, force: true })
  // The page is last: tools/v2.py goes by its time.
  for (const [path, what] of [...files].sort(([one]) => (one === '/index.html' ? 1 : -1))) {
    const to = join(dist, path)
    await mkdir(dirname(to), { recursive: true })
    if (packed) await writeFile(`${to}.gz`, await zip(what))
    await writeFile(to, what)
  }
}

export const build = async () => write(await esbuild.build(options), true)
// While developing there's nothing to gain from smaller files, and they take a while.
export const watch = async () => {
  const page: esbuild.Plugin = {
    name: 'page',
    setup: (build) => build.onEnd(async (result) => {
      if (!result.errors.length) await write(result as esbuild.BuildResult<typeof options>, false)
    }),
  }
  const context = await esbuild.context({ ...options, plugins: [oneScript, page] })
  await context.watch()
  return context
}
