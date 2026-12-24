// The files that go onto a board. site/build.ts puts them beside the page, with their sizes and SHA-256.
import type { Parts } from './flash.ts'

export interface Manifest { version: string; parts: Record<keyof Parts, { file: string; size: number; sha256: string }> }

export class Damaged extends Error {}

async function load(file: string) {
  const reply = await fetch(`firmware/${file}`, { cache: file.endsWith('.json') ? 'no-cache' : 'default' }).catch(() => undefined)
  if (!reply?.ok) throw new Damaged(`${file} wasn’t downloaded`)
  return reply
}

export const manifest = async () => await (await load('manifest.json')).json() as Manifest

// Nothing is written before all of it is here and is what the build made.
export async function parts({ parts }: Manifest): Promise<Parts> {
  const all = await Promise.all(Object.entries(parts).map(async ([name, { file, size, sha256 }]) => {
    const bytes = await (await load(file)).arrayBuffer()
    const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
    if (bytes.byteLength !== size || Array.from(sum, (byte) => byte.toString(16).padStart(2, '0')).join('') !== sha256) throw new Damaged(`${file} is damaged`)
    return [name, new Uint8Array(bytes)]
  }))
  return Object.fromEntries(all)
}
