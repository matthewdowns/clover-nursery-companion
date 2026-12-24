// The files somebody can keep: every entry, the same as a spreadsheet, and the photos on this phone
import { useEffect, useState } from 'preact/hooks'
import { several, whose } from '../../children.ts'
import { ApiError, readBackup, type Entry } from '../../core/index.ts'
import { child, clover, items, local, nameOf, now } from '../../state.ts'
import { packPhotos } from '../../ui/photos.tsx'
import { saveFile } from '../../ui/save.ts'
import { dataWords, downloading, handed, lostBefore } from '../../words/data.ts'
import { logged } from './days.ts'
import { tableOf } from './table.ts'

interface File {
  file: Blob
  name: string
  note?: string // What isn't in it
}
interface Download {
  part: number | undefined // While it's being made, from 0 to 1
  made: File | undefined
  say: string // What became of it, and when
  at: number
  start: () => Promise<void> // Once it's made, it's only handed over again.
}

function useFile(what: string, make: (onProgress: (part: number) => void) => Promise<File | null>, sorry: string): Download {
  const [part, setPart] = useState<number>()
  const [made, setMade] = useState<File>()
  const [failed, setFailed] = useState(false)
  const [at, setAt] = useState(0)
  const start = async () => {
    if (part !== undefined) return
    setAt(performance.now())
    if (made) return saveFile(made.file, made.name)
    setPart(0)
    setFailed(false)
    try {
      const it = await make(setPart)
      if (!it) throw new Error('nothing')
      saveFile(it.file, it.name)
      setMade(it)
    } catch {
      setFailed(true)
    }
    setPart(undefined)
  }
  return { part, made, at, say: failed ? sorry : made ? handed(what, made.name, made.file.size, made.note) : '', start }
}

// From Clover. Or from this phone's copy, if `own` says so or Clover can't read its records any more.
async function everything(own: boolean, onProgress: (part: number) => void): Promise<File | null> {
  if (!own) {
    try {
      const it = await clover.backup({ onProgress })
      return { ...it, note: it.missing ? lostBefore(it.missing, local.value) : '' }
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== 'damaged') throw error
    }
  }
  const copy = await clover.copyBackup()
  return copy && { ...copy, note: copy.whole ? '' : dataWords.onlyCopy }
}
const isApart = () => {
  const { link, records } = clover.state.value
  return link === 'away' || records === 'other' || records === 'erasing'
}

export const useEverything = () => ({ own: isApart(), ...useFile(dataWords.backup, (onProgress) => everything(isApart(), onProgress), dataWords.failed) })

const today = () => new Date((clover.now() + clover.zone.value.offsetAt(clover.now())) * 1000).toISOString().slice(0, 10)

export function useTable() {
  return useFile(dataWords.table, async (onProgress) => {
    const it = await everything(isApart(), onProgress)
    const read = it && (await readBackup(it.file))
    if (!read?.ok) return null
    const all = logged(read.file.versions).sort((a, b) => a.at - b.at)
    const names = { person: nameOf, child: (one: Entry) => (several.value ? whose(one) : child.value?.name ?? ''), item: (id: string | undefined) => items.value.find((one) => one.id === id) }
    return { ...it!, file: new Blob([tableOf(all, names, now.value, local.value)], { type: 'text/csv' }), name: `clover-${today()}.csv` }
  }, dataWords.failed)
}

export function usePhotos() {
  useEffect(() => void clover.photos.open(), [])
  const names = [...(clover.photos.names.value ?? [])]
  return { n: names.length, ...useFile(dataWords.photos, async () => ({ file: await packPhotos(names), name: `clover-photos-${today()}.zip` }), dataWords.noPhotos) }
}

interface Props {
  part: number | undefined
  name: string
  onClick: () => void
  chief?: boolean
}
// A button that fills while the file is made
export const Filling = ({ part, name, onClick, chief = true }: Props) => (
  <button class={`wide ${chief ? 'chief' : ''} filling`} aria-busy={part !== undefined} style={{ '--part': part ?? 0 }} onClick={onClick}><span>{part === undefined ? name : downloading(part)}</span></button>
)
