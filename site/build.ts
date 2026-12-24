// Makes the folder for GitHub Pages: the front page with the app to try, and the install page with the firmware that it
// puts onto boards, and a list of its parts.
//   python3 tools/v2.py build --public --app-dir app/dist   (after `npm run build` in app/)
//   node site/build.ts [--guide <address of the wiring guide>] [--firmware <what v2.py built>] [folder]
import * as esbuild from '../app/node_modules/esbuild/lib/main.js'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { compareVersions, tableOf } from './install/flash.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const { values: { guide, firmware = join(root, 'build/v2-public') }, positionals } = parseArgs({ options: { guide: { type: 'string' }, firmware: { type: 'string' } }, allowPositionals: true })
const out = resolve(positionals[0] ?? join(root, 'build/site'))
const install = join(out, 'install')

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
await mkdir(join(install, 'firmware'), { recursive: true })
const parts: Record<string, object> = {}
for (const [name, data] of Object.entries({ bootloader, table, app })) {
  const sha256 = createHash('sha256').update(data).digest('hex')
  const file = `${name}-${sha256.slice(0, 8)}.bin`
  parts[name] = { file, size: data.length, sha256 }
  await writeFile(join(install, 'firmware', file), data)
}
await writeFile(join(install, 'firmware/manifest.json'), `${JSON.stringify({ version, parts }, null, 2)}\n`)

// ---- The pages ----

// A page's script and style. Their names change with what's in them, so a browser that has one never needs it twice.
async function pack(folder: string, script: string, to: string, options: esbuild.BuildOptions) {
  const style = `${folder}/style.css`
  const { metafile } = await esbuild.build({
    ...options,
    absWorkingDir: root,
    entryPoints: { page: `${folder}/${script}`, style },
    outdir: to,
    bundle: true,
    format: 'esm',
    minify: true,
    nodePaths: [join(root, 'app/node_modules')],
    entryNames: 'a/[name]-[hash]',
    chunkNames: 'a/[name]-[hash]',
    assetNames: 'a/[name]-[hash]',
    loader: { '.woff2': 'file' },
    jsx: 'automatic',
    jsxImportSource: 'preact',
    legalComments: 'none',
    banner: { js: `/* Whose work this has in it, and their licenses: ${relative(to, join(install, 'licenses.txt')).replaceAll('\\', '/')} */` },
    metafile: true,
    logLevel: 'warning',
  })
  const inPage = (path: string) => relative(to, join(root, path)).replaceAll('\\', '/')
  const outputs = Object.entries(metafile.outputs).map(([path, output]) => ({ ...output, path: inPage(path) }))
  const named = (entry: string) => outputs.find((one) => one.entryPoint === entry) ?? stop(`${entry} wasn’t built.`)
  return {
    fill: (html: string) => html.replace('/style.css', named(style).path).replace('/main.js', named(`${folder}/${script}`).path),
    soon: named(`${folder}/${script}`).imports.filter((one) => one.kind === 'import-statement').map((one) => inPage(one.path)),
    font: (name: string) => outputs.find((one) => new RegExp(`^a/${name}-\\w+\\.woff2$`).test(one.path))?.path ?? stop(`${name} isn’t in it.`),
    size: Math.round(outputs.filter((one) => /\.(js|css|woff2)$/.test(one.path)).reduce((sum, { bytes }) => sum + bytes, 0) / 1024),
  }
}

// The flasher brings a helper for each of Espressif's chips. This page has one kind of board.
const oneChip: esbuild.Plugin = {
  name: 'one chip',
  setup(build) {
    build.onResolve({ filter: /stub_flasher\/.*\.json$/ }, ({ path }) => (path.endsWith('/esp32c5.json') ? undefined : { path: 'none', namespace: 'none' }))
    build.onLoad({ filter: /.*/, namespace: 'none' }, () => ({ contents: 'export default undefined' }))
  },
}
const installer = await pack('site/install', 'main.tsx', install, { splitting: true, target: 'chrome111', plugins: [oneChip] })
const html = installer.fill(await readFile(join(root, 'site/install/index.html'), 'utf8'))
  .replace('<!-- preload -->\n', installer.soon.map((path) => `<link rel="modulepreload" href="${path}">\n`).join(''))
  .replace('<!-- guide -->\n', guide ? `<meta name="guide" content="${guide.replaceAll('"', '&quot;')}">\n` : '')
await writeFile(join(install, 'index.html'), html)

const door = await pack('site/door', 'main.ts', out, { target: ['safari16.4', 'chrome111'] })
const front = door.fill(await readFile(join(root, 'site/index.html'), 'utf8'))
  .replace('<!-- preload -->', `<link rel="preload" href="${door.font('instrument-serif')}" as="font" type="font/woff2" crossorigin>`)
  // The guides are beside the wiring guide.
  .replace(/<a class="build".*?<\/a>/, (link) => (guide ? link.replace('guides', new URL('README.md', guide).href) : ''))
await writeFile(join(out, 'index.html'), front)

// The app to try is one file with everything in it, so all its rules can say no.
const demo = join(out, 'try/index.html')
execFileSync(process.execPath, [join(root, 'app/demo/build.ts'), demo])
const rules = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; base-uri 'none'; form-action 'none'"
const head = `<meta http-equiv="Content-Security-Policy" content="${rules}">\n${/<link rel="icon".*>\n/.exec(front)![0]}<!-- Whose work this has in it, and their licenses: ../install/licenses.txt -->\n`
await writeFile(demo, (await readFile(demo, 'utf8')).replace('<meta charset="utf-8">\n', (charset) => charset + head))

// The card that `tools/v2.py card` fills in here gets places for the page to fill
const card = (await readFile(join(root, 'tools/card.html'), 'utf8'))
  .replace('data:font/woff2;base64,$lettering', installer.font('instrument-serif'))
  .replace(/\$(join|open)/g, '<div data-put="$1"></div>')
  .replace(/\$(name|password|hostname|address)/g, '<span data-put="$1"></span>')
expect(!/\$[a-z]/.test(card), 'tools/card.html has a place that this page doesn’t know.')
await writeFile(join(install, 'card.html'), card)
const licenses = ['THIRD_PARTY_NOTICES.md', 'site/lgpl-2.1.txt', ...['esptool-js/LICENSE', 'pako/LICENSE', 'pako/lib/zlib/README', 'atob-lite/LICENSE.md'].map((one) => `app/node_modules/${one}`)]
const texts = await Promise.all(licenses.map((path) => readFile(join(root, path), 'utf8')))
await writeFile(join(install, 'licenses.txt'), texts.join(`\n${'-'.repeat(80)}\n\n`))

console.log(`Clover ${version}, ${app.length.toLocaleString('en-US')} bytes, with an install page of ${installer.size} KB and a front page of ${door.size} KB: ${relative(root, out)}`)
