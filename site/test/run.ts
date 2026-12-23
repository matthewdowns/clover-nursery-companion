// Builds the app, a simulated Clover that serves it, and the pages with made-up firmware. Then it runs the tests beside this file.
//   node site/test/run.ts
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { image } from './desk.ts'
import { partitions } from './partitions.ts'

const root = fileURLToPath(new URL('../../', import.meta.url))
const scratch = join(root, 'build/site-test')
const node = (cwd: string, ...parts: string[]) => spawnSync(process.execPath, parts, { cwd: join(root, cwd), stdio: 'inherit', env: process.env }).status

const version = /version = "([^"]+)"/.exec(readFileSync(join(root, 'firmware/Clover/src/Version.h'), 'utf8'))![1]!
for (const [path, data] of Object.entries({
  'compiled/Clover.ino.bootloader.bin': image('', { size: 20_976 }),
  'compiled/Clover.ino.partitions.bin': partitions(readFileSync(join(root, 'firmware/Clover/partitions.csv'), 'utf8')),
  'compiled/Clover.ino.bin': image(version),
  'sketch/Clover/src/Device.h': 'plateCount = 0; hotspotPassword = "";',
})) {
  mkdirSync(join(scratch, 'firmware', path, '..'), { recursive: true })
  writeFileSync(join(scratch, 'firmware', path), data)
}

if (node('app', 'tools/build.ts') || node('', 'site/build.ts', '--guide', 'https://example.com/docs/v2/wiring.md', '--firmware', join(scratch, 'firmware'), join(scratch, 'site'))) process.exit(1)
const python = process.platform === 'win32' ? 'python' : 'python3'
const simulator = (...more: string[]) =>
  execFileSync(python, ['tools/v2.py', 'sim', '--build', join(scratch, 'sim'), '--app-dir', 'app/dist', ...more], { cwd: root, encoding: 'utf8' }).trim().split('\n').at(-1)!.trim()
process.env.CLOVER_SIM = simulator('--public')
process.env.CLOVER_FAMILY_SIM = simulator() // As if a family had built its own from the example
process.exitCode = node('', '--test', '--test-force-exit', 'site/test/*.test.ts') ?? 1
