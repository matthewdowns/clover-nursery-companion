// Builds the app, the demo page and a simulated Clover that serves the app, then runs the tests beside this file. A name runs only
// the files that have it: npm run test:browser wifi
// `phones-…` are phones at the simulated Clover, and `screens-…` pictures of the demo. Phones run in Chromium and WebKit.
// ENGINE=firefox takes one engine, also for the pictures, and LOOK=bloom one look.
import { execFileSync, spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const app = fileURLToPath(new URL('../../', import.meta.url))
const here = join(app, 'test/browser')
const node = (...parts: string[]) => spawnSync(process.execPath, parts, { cwd: app, stdio: 'inherit', env: process.env }).status

if (node('tools/build.ts') || node('demo/build.ts', 'build/demo.html')) process.exit(1)
const python = process.platform === 'win32' ? 'python' : 'python3'
const said = execFileSync(python, ['../tools/v2.py', 'sim', '--build', 'build/sim', '--app-dir', 'dist'], { cwd: app, encoding: 'utf8' })
process.env.CLOVER_SIM = said.trim().split('\n').at(-1)!.trim()

const names = process.argv.slice(2)
const files = readdirSync(here).filter((file) => file.endsWith('.test.ts') && (!names.length || names.some((name) => file.includes(name))))
// Each file has a few phones open at once already. With more of them than cores, a receipt could be gone before Clover has answered.
const atOnce = Math.min(4, Math.ceil(availableParallelism() / 4))
process.exitCode = node('--test', '--test-force-exit', `--test-concurrency=${atOnce}`, ...files.map((file) => join(here, file))) ?? 1
