// Builds the demo: the real app with a pretend Clover, as one page that needs nothing else.
//   node demo/build.ts <out.html> [--inside] [--readable]
// --inside leaves out the doctype and the html, head and body tags, for a host that adds its own. --readable keeps the
// names in the script, so an error says where it is.
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import * as esbuild from 'esbuild'
import { smaller } from '../tools/pack.ts'

const inside = process.argv.includes('--inside')
const readable = process.argv.includes('--readable')
const out = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'build/demo.html'
const root = fileURLToPath(new URL('..', import.meta.url))

const later = ['everyone', 'rest', 'helper'] // As the app's page has them
const first = existsSync(join(root, 'src/first.ts')) ? ['src/first.ts'] : []
const { outputFiles } = await esbuild.build({
  absWorkingDir: root,
  entryPoints: ['demo/main.ts', 'src/styles/style.css', ...later.map((name) => `src/styles/${name}.css`), ...first],
  bundle: true, write: false, outdir: 'build', format: 'iife', minify: !readable, legalComments: 'none', logLevel: 'warning',
  target: ['safari16.4', 'chrome111'], jsx: 'automatic', jsxImportSource: 'preact',
  loader: { '.woff2': 'dataurl' },
})
const built = (name: string) => outputFiles.find((one) => one.path.endsWith(name))!.text.trim()
// As small as the app itself, so that the tests of the demo try what phones get
const scripts = new Map(await Promise.all(['main.js', ...(first.length ? ['first.js'] : [])].map(async (name) => [name, readable ? built(name) : await smaller(built(name), false)] as const)))
const script = (name: string) => `<script>${scripts.get(name)!.replaceAll('</script', '<\\/script')}</script>\n`
const style = `<style>${(['style', ...later].map((name) => built(`/${name}.css`)).join('')).replaceAll('</style', '<\\/style')}</style>\n${first.length ? script('first.js') : ''}`

// The app's own page, without what it would ask a server for
const page = (await readFile(join(root, 'src/index.html'), 'utf8'))
  .replace('<!-- map -->\n', '')
  .replace(/<script[^>]* src="\/[^>]*><\/script>\n/g, '')
  .replace(/<link [^>]*href="\/[^>]*>\n/g, '')

function withoutFrame(): string {
  const [, marks = '', head = '', body = ''] = /<html([^>]*)>\s*<head>\n([\s\S]*)<\/head>\s*<body[^>]*>\n([\s\S]*)<\/body>/.exec(page)!
  const title = /<title>.*<\/title>\n/.exec(head)![0]
  // What the app's html tag says about itself, since the host has its own
  const said = Object.fromEntries([...marks.matchAll(/ data-([a-z]+)="([^"]*)"/g)].map(([, name, value]) => [name, value]))
  const mark = `<script>Object.assign(document.documentElement.dataset, ${JSON.stringify(said)})</script>\n`
  return title + mark + head.replace(title, '').replace(/<meta (charset|name="viewport")[^>]*>\n/g, '') + style + body + script('main.js')
}
const withFrame = () => page.replace('</head>', () => `${style}</head>`).replace('</body>', () => `${script('main.js')}</body>`)

const html = inside ? withoutFrame() : withFrame()
await mkdir(dirname(out), { recursive: true })
await writeFile(out, html)
console.log(`${out}: ${Math.round(html.length / 1024)} KB, ${Math.round(gzipSync(html).length / 1024)} KB compressed`)
