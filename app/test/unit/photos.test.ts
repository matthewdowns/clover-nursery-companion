// Photos on the phone, and the file they're handed over in.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { IDBFactory } from 'fake-indexeddb'
import { PhotoBox, photoName, photoSize, takenAt } from '../../src/core/photos.ts'
import type { Entry } from '../../src/core/types.ts'
import { crc32, unzip, zip } from '../../src/core/zip.ts'

const bytes = (text: string) => new TextEncoder().encode(text) as Uint8Array<ArrayBuffer>
const read = async (blob: Blob | undefined) => blob && `${blob.type} ${await blob.text()}`
const photo = (entry: string, text = entry) => ({ entry, full: bytes(`full ${text}`).buffer, small: bytes(`small ${text}`).buffer })
const [now, day] = [1_798_000_000, 86400]

test('a photo is kept with its size in its name, and is there again after a reload', async () => {
  const factory = new IDBFactory()
  const box = new PhotoBox(factory)
  assert.equal(box.names.value, undefined, 'nobody has looked yet')
  await box.open()
  assert.deepEqual([...box.names.value!], [])
  const name = photoName(1600, 1067)
  assert.deepEqual(photoSize(name), { width: 1600, height: 1067 })
  for (const wrong of [undefined, '', 'IMG_0001.jpg', '../etc', `${name}.jpg`, '0123456789abcdef-0x5']) assert.equal(photoSize(wrong), undefined, String(wrong))
  await box.add(name, photo('one'), now)
  const again = new PhotoBox(factory)
  await again.open()
  assert.deepEqual([...again.names.value!], [name])
  assert.equal(await read(await again.full(name)), 'image/jpeg full one')
  assert.equal(await read(await again.small(name)), 'image/jpeg small one')
  assert.equal(await again.full('nothing'), undefined)
  await again.clear()
  assert.deepEqual([[...again.names.value!], await again.full(name), await again.all()], [[], undefined, []])
})

test('a browser that keeps nothing says so when a photo is added, and shows none', async () => {
  const box = new PhotoBox()
  await box.open()
  assert.deepEqual([[...box.names.value!], await box.all(), await box.small('x')], [[], [], undefined])
  await assert.rejects(box.add(photoName(10, 10), photo('one'), now))
  assert.equal(box.names.value!.size, 0)
})

test('photos go with their entries, and never only because an entry is missing', async () => {
  const box = new PhotoBox(new IDBFactory())
  const names: Record<string, string> = {}
  for (const id of ['here', 'removed', 'erased', 'changed', 'changedToday', 'unknown']) {
    names[id] = photoName(800, 600)
    await box.add(names[id]!, photo(id), id === 'changedToday' ? now - 60 : now - 40 * day)
  }
  const [early, late] = [photoName(5, 5), photoName(5, 5)]
  await box.add(early, { full: bytes('x').buffer, small: bytes('x').buffer }, now - 2 * day)
  await box.add(late, { full: bytes('x').buffer, small: bytes('x').buffer }, now - 60)
  await box.belongs(names.unknown!, 'unknown')
  const entry = (id: string, more: Partial<Entry> = {}) => ({ id, kind: 'photo', at: now, zone: 0, rev: 1, d: { file: names[id] }, ...more }) as Entry
  const entries = new Map([
    entry('here'), entry('removed', { removed: true, removedAt: now - day }), entry('erased', { removed: true, textDropped: true, d: {} }),
    entry('changed', { d: { file: 'another' } }), entry('changedToday', { d: { file: 'another' } }),
  ].map((one) => [one.id, one]))
  await box.tidy(async (ids) => new Map(ids.flatMap((id) => (entries.has(id) ? [[id, entries.get(id)!]] : []))), now)
  assert.deepEqual([...box.names.value!].sort(), [names.here, names.removed, names.changedToday, names.unknown, late].sort())
})

test('a photo says when it was taken, whichever way round its numbers are', () => {
  const exif = (little: boolean, taken: string) => {
    const out = new DataView(new ArrayBuffer(100))
    const put = (at: number, text: string) => [...text].forEach((one, i) => out.setUint8(at + i, one.charCodeAt(0)))
    out.setUint16(0, 0xffd8)
    out.setUint16(2, 0xffe1)
    out.setUint16(4, 96)
    put(6, 'Exif')
    put(12, little ? 'II' : 'MM')
    const [short, long] = [(at: number, n: number) => out.setUint16(12 + at, n, little), (at: number, n: number) => out.setUint32(12 + at, n, little)]
    short(2, 42)
    long(4, 8)
    short(8, 1)
    short(10, 0x8769)
    long(18, 26)
    short(26, 1)
    short(28, 0x9003)
    long(36, 44)
    put(56, taken)
    return out.buffer
  }
  assert.deepEqual(takenAt(exif(true, '2026:12:22 14:10:59')), [2026, 12, 22, 14, 10])
  assert.deepEqual(takenAt(exif(false, '2026:03:01 00:05:00')), [2026, 3, 1, 0, 5])
  for (const wrong of ['0000:00:00 00:00:00', '2026:13:22 14:10:59', '    :  :     :  :  ']) assert.equal(takenAt(exif(true, wrong)), undefined, wrong)
  const whole = exif(true, '2026:12:22 14:10:59')
  for (let cut = 0; cut < 74; cut++) assert.equal(takenAt(whole.slice(0, cut)), undefined)
  assert.equal(takenAt(bytes('GIF89a and so on').buffer), undefined)
})

test('a zip comes back as it was, and anything else comes back as nothing', async () => {
  assert.equal(crc32(bytes('123456789')), 0xcbf43926)
  const files = [
    { name: '2026-12-22 Wren’s first snow.jpg', at: Date.UTC(2026, 11, 22, 14, 10, 8) / 1000, bytes: bytes('one') },
    { name: 'empty.jpg', at: Date.UTC(2027, 0, 1) / 1000, bytes: bytes('') },
  ]
  const file = await zip(files).arrayBuffer()
  assert.deepEqual(unzip(file), files)
  assert.deepEqual(unzip(await zip([]).arrayBuffer()), [])
  assert.deepEqual(unzip(bytes('not a zip at all, only some words').buffer), [])
  for (let cut = 0; cut < file.byteLength; cut += 7) assert.ok(unzip(file.slice(0, cut)).length <= 2)
  const spoilt = new Uint8Array(file.slice(0))
  const place = 30 + bytes(files[0]!.name).length
  spoilt[place] = spoilt[place]! ^ 1
  assert.deepEqual(unzip(spoilt.buffer).map((one) => one.name), ['empty.jpg'], 'a photo that arrived broken is left out')
})
