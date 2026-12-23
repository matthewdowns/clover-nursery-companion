// Photos that last as long as the page does, and two that are drawn here: light from a window, out of focus. Nobody's child is in them.
import { signal } from '@preact/signals'
import { PhotoBox, type NewPhoto, type Photo } from '../src/core/photos.ts'
import { chances } from './chance.ts'
import { photos, type Family } from './family.ts'

export class Album extends PhotoBox {
  #all = new Map<string, Photo & { full: ArrayBuffer }>()
  #named = signal<ReadonlySet<string>>(new Set())
  #tell = () => { this.#named.value = new Set(this.#all.keys()) }

  override get names() { return this.#named }
  override open() { return Promise.resolve() }
  override add(name: string, { entry, full, small }: NewPhoto, added: number) {
    this.#all.set(name, { name, added, small, full, ...(entry ? { entry } : {}) })
    return Promise.resolve(this.#tell())
  }
  override belongs(name: string, entry: string) {
    const one = this.#all.get(name)
    if (one) one.entry = entry
    return Promise.resolve()
  }
  override small(name: string) { return this.#picture(this.#all.get(name)?.small) }
  override full(name: string) { return this.#picture(this.#all.get(name)?.full) }
  override all() { return Promise.resolve([...this.#all.values()] as Photo[]) }
  override remove(...names: string[]) {
    for (const name of names) this.#all.delete(name)
    return Promise.resolve(this.#tell())
  }
  override clear() { return this.remove(...this.#all.keys()) }
  #picture(bytes?: ArrayBuffer) { return Promise.resolve(bytes && new Blob([bytes], { type: 'image/jpeg' })) }
}

const lights = {
  morning: { from: '#f3d9b4', to: '#8f5f49', pane: '#fff6e2', cloth: '#d6a687', fold: '#a06f58' },
  snow: { from: '#cfdbe6', to: '#59677d', pane: '#f8fbff', cloth: '#a9b4c4', fold: '#6d7a90' },
}
export type Light = keyof typeof lights

// Drawn tiny and stretched, as a lens that's out of focus would see it, with some grain on top
export async function draw(light: Light, wide: number, high: number): Promise<ArrayBuffer> {
  const { from, to, pane, cloth, fold } = lights[light]
  const tiny = Object.assign(document.createElement('canvas'), { width: 48, height: 36 })
  const ctx = tiny.getContext('2d')!
  const sky = ctx.createLinearGradient(0, 0, 48, 36)
  sky.addColorStop(0, from)
  sky.addColorStop(1, to)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 48, 36)
  ctx.fillStyle = pane
  for (const [x, tall] of [[7, 17], [15, 18], [26, 15], [34, 16]] as const) {
    ctx.beginPath()
    ctx.moveTo(x, 2)
    ctx.lineTo(x + 6, 2)
    ctx.lineTo(x + 6 + tall / 4, 2 + tall)
    ctx.lineTo(x + tall / 4, 2 + tall)
    ctx.fill()
  }
  for (const [colour, top, tilt] of [[cloth, 25, 5], [fold, 31, -4]] as const) {
    ctx.fillStyle = colour
    ctx.beginPath()
    ctx.moveTo(-2, 40)
    ctx.lineTo(-2, top + tilt)
    ctx.bezierCurveTo(14, top - 6, 30, top + 7, 50, top - tilt)
    ctx.lineTo(50, 40)
    ctx.fill()
  }
  const large = Object.assign(document.createElement('canvas'), { width: wide, height: high })
  const on = large.getContext('2d')!
  on.imageSmoothingQuality = 'high'
  on.drawImage(tiny, 0, 0, wide, high)
  const grain = on.getImageData(0, 0, wide, high)
  const next = chances(wide, high)
  for (let i = 0; i < grain.data.length; i += 4) {
    const by = (next() - 0.5) * 14
    for (const c of [0, 1, 2]) grain.data[i + c]! += by
  }
  on.putImageData(grain, 0, 0)
  const file = await new Promise<Blob | null>((done) => large.toBlob(done, 'image/jpeg', 0.85))
  return file!.arrayBuffer()
}

// Puts the family's two into the album, as if this phone had taken them.
export async function hang(album: Album, { versions }: Family) {
  if (typeof document === 'undefined') return // Nothing can be drawn in a test without a browser.
  for (const light of ['morning', 'snow'] as const) {
    const name = photos[light]
    const entry = versions.find((one) => one.kind === 'photo' && one.d.file === name)
    if (entry) await album.add(name, { entry: entry.id, full: await draw(light, 900, 675), small: await draw(light, 480, 360) }, entry.at)
  }
}
