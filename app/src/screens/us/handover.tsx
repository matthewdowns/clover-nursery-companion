// Photos stay on the phone that added them. A file takes them to the other one, by whatever way you like.
import { useEffect, useState } from 'preact/hooks'
import { civil, type Entry } from '../../core/index.ts'
import { isTheirs } from '../../day/log.ts'
import { clover, entries, keep, local, me, now, recall } from '../../state.ts'
import { Choice } from '../../ui/kit.tsx'
import { packPhotos, takeIn } from '../../ui/photos.tsx'
import { saveFile } from '../../ui/save.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { photoWords } from '../../words/photos.ts'
import { photo as say, together, tookIn } from '../../words/us.ts'
import { others } from './who.ts'

const place = 'clover.sent' // The photos that went into a file already

export function HandOver() {
  useEffect(() => void clover.photos.open(), [])
  const [sent] = useState(() => new Set(recall<string[]>(place)))
  const [which, pick] = useState<'fresh' | 'all'>('fresh')
  const [said, tell] = useState({ made: '', took: '' })
  const here = clover.photos.names.value
  const photos = entries.value.filter((one): one is Entry<'photo'> => one.kind === 'photo' && !!one.d.file)
  const mine = photos.filter((one) => !isTheirs(one, me.value) && here?.has(one.d.file!))
  const fresh = mine.filter((one) => !sent.has(one.d.file!))
  const theirs = photos.filter((one) => isTheirs(one, me.value) && here && !here.has(one.d.file!))
  const to = together(others.value.map((one) => one.name))
  const some = fresh.length > 0 && fresh.length < mine.length
  const make = async () => {
    tell({ ...said, made: say.making })
    const { year, month, day } = civil(now.value, local.value.zone)
    saveFile(await packPhotos((some && which === 'fresh' ? fresh : mine).map((one) => one.d.file!)), `Clover photos ${year}-${month}-${day}.zip`)
    keep(place, mine.map((one) => one.d.file))
    tell({ ...said, made: say.made(to) })
  }
  const take = async (files: FileList | null) => {
    if (!files?.length) return
    tell({ ...said, took: say.taking })
    tell({ ...said, took: tookIn(await takeIn([...files])) })
  }
  return (
    <Sheet title={say.send(to)} kind="keepsake handover">
      <section>
        <p class="gist">{say.onThis(mine.length)}{mine.length > 0 && <small>{say.how(to)}</small>}</p>
        {some && <Choice options={[{ value: 'fresh', name: say.fresh(fresh.length) }, { value: 'all', name: say.all(mine.length) }]} value={which} onChange={pick} />}
        {mine.length > 0 && <button class="wide chief" onClick={() => void make()}>{say.make}</button>}
        {mine.length > 0 && <p class="aside">{photoWords.nowhere}</p>}
        <p class="aside" role="status">{said.made}</p>
      </section>
      <section>
        <p class="gist">{say.from(to)}<small>{say.elsewhere(theirs.length, photos.some((one) => isTheirs(one, me.value)), to)}</small></p>
        <label class="wide take"><input type="file" accept=".zip,image/jpeg" multiple onChange={(e) => void take(e.currentTarget.files)} />{say.take}</label>
        <p class="aside" role="status">{said.took}</p>
      </section>
    </Sheet>
  )
}
