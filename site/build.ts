// Makes the folder for GitHub Pages: the install page, the firmware that it puts onto boards, and a list of its parts.
//   python3 tools/v2.py build --public --app-dir app/dist   (after `npm run build` in app/)
//   node site/build.ts [--guide <address of the wiring guide>] [--firmware <what v2.py built>] [folder]
import * as esbuild from '../app/node_modules/esbuild/lib/main.js'
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { compareVersions, tableOf } from './install/flash.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const page = join(root, 'site/install')
const { values: { guide, firmware = join(root, 'build/v2-public') }, positionals } = parseArgs({ options: { guide: { type: 'string' }, firmware: { type: 'string' } }, allowPositionals: true })
const out = resolve(positionals[0] ?? join(root, 'build/site'))
const to = join(out, 'install')

const stop = (why: string): never => {
  console.error(why)
  process.exit(1)
}
const expect = (sound: boolean, why: string) => { if (!sound) stop(why) }

// ---- The firmware ----

const read = (path: string) => readFile(join(firmware, path)).catch(() => stop(`There's no ${path} in ${firmware}. First: python3 tools/v2.py build --public --app-dir app/dist`))
const [bootloader, table, app] = await Promise.all(['bootloader', 'partitions', ''].map((name) => read(`compiled/Clover.ino.${name && `${name}.`}bin`))) as [Buffer, Buffer, Buffer]

// An image says what it is in its first bytes: https://docs.espressif.com/projects/esptool/en/latest/esp32c5/advanced-topics/firmware-image-format.html
for (const image of [bootloader, app]) expect(image[0] === 0xe9 && image.readUInt16LE(12) === 23, 'That isn’t firmware for the ESP32-C5.')
const slot = tableOf(table).app0
expect(!!slot && app.length <= slot.size, 'The firmware doesn’t fit its place.')
const version = /version = "([^"]+)"/.exec(await readFile(join(root, 'firmware/Clover/src/Version.h'), 'utf8'))?.[1] ?? stop('Version.h has no version.')
expect(app.includes(`${version}\0`) && compareVersions(version, version) === 0, `The firmware isn’t version ${version}. Build it again.`)
const device = String(await read('sketch/Clover/src/Device.h'))
expect(/plateCount = 0;/.test(device) && /hotspotPassword = "";/.test(device), 'The firmware has lights or a password of its own, so it isn’t for everyone.')
expect(!app.includes(homedir()), 'The firmware names a folder of whoever built it. Build it again with --public.')

await rm(out, { recursive: true, force: true })
await mkdir(join(to, 'firmware'), { recursive: true })
const parts: Record<string, object> = {}
for (const [name, data] of Object.entries({ bootloader, table, app })) {
  const sha256 = createHash('sha256').update(data).digest('hex')
  const file = `${name}-${sha256.slice(0, 8)}.bin`
  parts[name] = { file, size: data.length, sha256 }
  await writeFile(join(to, 'firmware', file), data)
}
await writeFile(join(to, 'firmware/manifest.json'), `${JSON.stringify({ version, parts }, null, 2)}\n`)

// ---- The page ----

// The flasher brings a helper for each of Espressif's chips. This page has one kind of board.
const oneChip: esbuild.Plugin = {
  name: 'one chip',
  setup(build) {
    build.onResolve({ filter: /stub_flasher\/.*\.json$/ }, ({ path }) => (path.endsWith('/esp32c5.json') ? undefined : { path: 'none', namespace: 'none' }))
    build.onLoad({ filter: /.*/, namespace: 'none' }, () => ({ contents: 'export default undefined' }))
  },
}
const { metafile } = await esbuild.build({
  absWorkingDir: root,
  entryPoints: { page: join(page, 'main.tsx'), style: join(page, 'style.css') },
  outdir: to,
  bundle: true,
  format: 'esm',
  splitting: true,
  minify: true,
  target: 'chrome111',
  nodePaths: [join(root, 'app/node_modules')],
  entryNames: 'a/[name]-[hash]',
  chunkNames: 'a/[name]-[hash]',
  assetNames: 'a/[name]-[hash]',
  loader: { '.woff2': 'file' },
  jsx: 'automatic',
  jsxImportSource: 'preact',
  legalComments: 'none',
  banner: { js: '/* Whose work this has in it, and their licenses: licenses.txt */' },
  metafile: true,
  logLevel: 'warning',
  plugins: [oneChip],
})
const outputs = Object.entries(metafile.outputs).map(([path, output]) => ({ path: relative(to, join(root, path)).replaceAll('\\', '/'), ...output }))
const named = (entry: string) => outputs.find((one) => one.entryPoint?.endsWith(entry)) ?? stop(`${entry} wasn’t built.`)
const script = named('main.tsx')
const soon = script.imports.filter((one) => one.kind === 'import-statement').map((one) => `<link rel="modulepreload" href="${relative(to, join(root, one.path)).replaceAll('\\', '/')}">\n`)
const html = (await readFile(join(page, 'index.html'), 'utf8'))
  .replace('<!-- preload -->\n', soon.join(''))
  .replace('<!-- guide -->\n', guide ? `<meta name="guide" content="${guide.replaceAll('"', '&quot;')}">\n` : '')
  .replace('/style.css', named('style.css').path)
  .replace('/main.js', script.path)
await writeFile(join(to, 'index.html'), html)

// The card that `tools/v2.py card` fills in here gets places for the page to fill
const font = outputs.find((one) => one.path.endsWith('.woff2'))!.path
const card = (await readFile(join(root, 'tools/card.html'), 'utf8'))
  .replace('data:font/woff2;base64,$lettering', font)
  .replace(/\$(join|open)/g, '<div data-put="$1"></div>')
  .replace(/\$(name|password|hostname|address)/g, '<span data-put="$1"></span>')
expect(!/\$[a-z]/.test(card), 'tools/card.html has a place that this page doesn’t know.')
await writeFile(join(to, 'card.html'), card)
const licenses = ['THIRD_PARTY_NOTICES.md', 'site/lgpl-2.1.txt', ...['esptool-js/LICENSE', 'pako/LICENSE', 'pako/lib/zlib/README', 'atob-lite/LICENSE.md'].map((one) => `app/node_modules/${one}`)]
const texts = await Promise.all(licenses.map((path) => readFile(join(root, path), 'utf8')))
await writeFile(join(to, 'licenses.txt'), texts.join(`\n${'-'.repeat(80)}\n\n`))
await copyFile(join(root, 'site/index.html'), join(out, 'index.html'))

const size = outputs.filter((one) => /\.(js|css|woff2)$/.test(one.path)).reduce((sum, { bytes }) => sum + bytes, 0)
console.log(`Clover ${version}, ${app.length.toLocaleString('en-US')} bytes, and a page of ${Math.round(size / 1024)} KB: ${relative(root, out)}`)
