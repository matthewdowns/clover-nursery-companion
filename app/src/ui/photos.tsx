// Photos: taking one in, showing one, and handing them to the other parent's phone
import { useEffect, useState } from 'preact/hooks'
import { civil, photoName, photoSize, takenAt, unzip, utcOf, zip, type NewPhoto } from '../core/index.ts'
import { clover, me, nameOf, theChild } from '../state.ts'
import { photoWords } from '../words/photos.ts'

const [most, mostSmall] = [1600, 480] // Pixels on the longer side
const start = 131_072 // When it was taken stands in the first part of a file.

async function opened<T>(file: Blob, then: (img: HTMLImageElement) => Promise<T>): Promise<T> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return await then(img)
  } finally {
    URL.revokeObjectURL(url)
  }
}

const sizeOf = (img: HTMLImageElement, longest: number) => {
  const less = Math.min(1, longest / Math.max(img.naturalWidth, img.naturalHeight))
  return { width: Math.max(1, Math.round(img.naturalWidth * less)), height: Math.max(1, Math.round(img.naturalHeight * less)) }
}

// Drawn anew, so nothing else that was in the file is in it, such as the place where it was taken.
async function drawn(img: HTMLImageElement, longest: number): Promise<ArrayBuffer> {
  const canvas = document.createElement('canvas')
  Object.assign(canvas, sizeOf(img, longest))
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((then) => canvas.toBlob(then, 'image/jpeg', 0.84))
  canvas.width = 0 // Safari keeps the room for it otherwise.
  if (!blob) throw new Error('unreadable')
  return blob.arrayBuffer()
}

const shrunk = (file: Blob) =>
  opened(file, async (img): Promise<NewPhoto & { width: number; height: number }> => ({
    ...sizeOf(img, most), full: await drawn(img, most), small: await drawn(img, mostSmall),
  }))

export type Added = { ok: true; id: string; name: string } | { ok: false; why: keyof typeof photoWords.wrong }

// Keeps it on this phone first, and then writes down that it's there. `on` is the entry it's a photo of, such as a first.
export async function addPhoto(file: File, d: { on?: string; text?: string } = {}, child?: readonly number[]): Promise<Added> {
  let photo
  try {
    photo = await shrunk(file)
  } catch {
    return { ok: false, why: 'unreadable' }
  }
  const now = clover.now()
  const name = photoName(photo.width, photo.height)
  try {
    await clover.photos.add(name, photo, now)
  } catch {
    return { ok: false, why: 'notKept' }
  }
  const [year, month, day, hour, minute] = takenAt(await file.slice(0, start).arrayBuffer()) ?? []
  const taken = year ? utcOf(clover.zone.value, year, month!, day!, hour! * 3600 + minute! * 60) : now
  const outcome = await clover.log({ kind: 'photo', ...(child ? { child: [...child] } : theChild()), at: Math.min(taken, now), d: { ...d, file: name } })
  if (outcome.ok) await clover.photos.belongs(name, outcome.id)
  else await clover.photos.remove(name)
  return outcome.ok ? { ok: true, id: outcome.id, name } : { ok: false, why: 'notSaved' }
}

// ---- Showing one ----

function usePhoto(name: string, large: boolean): string | undefined {
  const [url, setUrl] = useState<string>()
  const here = clover.photos.names.value?.has(name) ?? false
  useEffect(() => {
    if (!here) return void clover.photos.open()
    let made: string | undefined
    let over = false
    void clover.photos[large ? 'full' : 'small'](name).then((blob) => {
      if (blob && !over) setUrl((made = URL.createObjectURL(blob)))
    })
    return () => {
      over = true
      if (made) URL.revokeObjectURL(made)
      setUrl(undefined)
    }
  }, [name, here, large])
  return url
}

interface Props {
  name: string // The entry's `d.file`
  by?: number | undefined // Who added it
  text?: string | undefined
  large?: boolean // Filling the screen, and not one among others
}

// Whose phone has it. What's mine and isn't here is on one that I had before, or in a file.
export const holder = (by: number | undefined) => (by === me.value ? '' : nameOf(by))

// It has its own shape from the start, also on a phone that doesn't have it.
export function Photo({ name, by, text, large = false }: Props) {
  const url = usePhoto(name, large)
  const { width, height } = photoSize(name) ?? { width: 4, height: 3 }
  const missing = clover.photos.names.value?.has(name) === false
  return (
    <span class={`photo ${missing ? 'elsewhere' : ''}`} style={{ aspectRatio: `${width} / ${height}` }}>
      {url && <img src={url} alt={text || photoWords.alt} />}
      {missing && <span>{photoWords.elsewhere(holder(by))}</span>}
    </span>
  )
}

// ---- Handing them over ----

// The photos in one file, each as a picture that any phone or computer opens
export async function packPhotos(names: readonly string[]): Promise<Blob> {
  const files = []
  await clover.loadKinds('photo')
  for (const { name, d, at } of photosNamed(names)) {
    const full = await clover.photos.full(d.file!)
    if (!full) continue
    const { year, month, day, hour, minute, second } = civil(at, clover.zone.value)
    const two = (n: number) => String(n).padStart(2, '0')
    files.push({ name, at: Date.UTC(year, month - 1, day, hour, minute, second) / 1000, bytes: new Uint8Array(await full.arrayBuffer()), date: `${year}-${two(month)}-${two(day)}` })
  }
  return zip(files.map(({ date, name, ...rest }) => ({ ...rest, name: `${date} ${name}.jpg` })))
}

const photosNamed = (names: readonly string[]) =>
  [...clover.entries.value.values()].flatMap(({ entry }) => (entry.kind === 'photo' && entry.d.file && names.includes(entry.d.file) ? [{ ...entry, name: entry.d.file }] : []))

// Takes in such a file, or the pictures out of one. `strange` ones belong to nothing in this family's log.
export async function takeIn(files: readonly File[]): Promise<{ added: number; known: number; strange: number }> {
  const count = { added: 0, known: 0, strange: 0 }
  await Promise.all([clover.photos.open(), clover.loadKinds('photo')])
  for (const file of files) {
    const inside = unzip(await file.arrayBuffer())
    for (const one of inside.length ? inside.map(({ name, bytes }) => ({ name, blob: new Blob([bytes], { type: 'image/jpeg' }) })) : [{ name: file.name, blob: file as Blob }]) {
      const name = /([0-9a-f]{16}-\d+x\d+)\.jpe?g$/i.exec(one.name)?.[1] ?? ''
      const [entry] = photosNamed([name])
      if (!entry) count.strange++
      else if (clover.photos.names.value!.has(name)) count.known++
      else {
        try {
          await clover.photos.add(name, { entry: entry.id, full: await one.blob.arrayBuffer(), small: await opened(one.blob, (img) => drawn(img, mostSmall)) }, clover.now())
          count.added++
        } catch {
          count.strange++
        }
      }
    }
  }
  return count
}
