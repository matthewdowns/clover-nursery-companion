// "Your data": how much there is, where it is, and everything as a file. Also the ways to a backup and to a new start.
import { nearly } from '../../day/news.ts'
import { address, clover, entries, local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Row } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { cantRead, illSay, percent, startingOver } from '../../words/clover.ts'
import { again, copySay, count, dataWords, fullSay, inSafari, isFull, noCopy, notInIt } from '../../words/data.ts'
import { sentences } from '../../words/entries.ts'
import { gone } from '../../words/entry.ts'
import { many } from '../../words/time.ts'
import { useAsked } from './asked.ts'
import { cantSave, Filling, leftOut, useEverything, usePhotos, useTable } from './download.tsx'
import { daysLeft, type Health } from './health.ts'
import { Days, useCopy } from './picture.tsx'
import { Telling } from './telling.tsx'

export function Data() {
  const copy = useCopy()
  const file = useEverything()
  const table = useTable()
  const photos = usePhotos()
  const last = [file, table, photos].reduce((a, b) => (b.at > a.at ? b : a))
  const { records, now: heard } = clover.state.value
  const job = clover.restorer.state.value
  const all = copy?.entries ?? []
  const first = all.reduce((least, one) => Math.min(least, one.at), now.value)
  const { used = 0, total = 0 } = heard?.storage ?? {}
  const filled = total ? used / total : 0

  const n = heard?.entries ?? entries.value.length
  // Some of its records are damaged, or it can't read any of them. Then a download is this phone's copy.
  const health = useAsked(clover.api.health, records === 'damaged' ? 5000 : undefined).said as Health | undefined
  const none = records === 'damaged' && health?.storage.readOnly === 'no'

  const { say, more } = records === 'full' ? isFull
    : none ? illSay('damaged', { health, heardAt: null, now: now.value, local: local.value })
    : records === 'damaged' ? cantRead
    : records === 'erasing' ? startingOver
    : filled >= nearly ? fullSay(filled, daysLeft({ used, total }, (now.value - first) / 86400))
    : copy === undefined ? { say: dataWords.title, more: '' }
    : copy || !n ? copySay({ whole: true, copiedAt: null, unsent: 0, ...copy?.backup, n: all.length, from: first, of: heard?.entries }, now.value, local.value)
    : { say: count(n, 'entry', local.value), more: noCopy }
  const left = leftOut(copy?.backup)
  const download = file.own || none ? dataWords.fromHere : dataWords.download
  const sign = (part: number | undefined) => (part === undefined ? <Icon name="save" size={22} /> : percent(part))
  return (
    <Telling
      say={say} more={more}
      foot={!cantSave && <Filling part={file.part} name={file.made ? again(download) : download} onClick={() => void file.start()} />}
    >
      {all.length > 0 && <Days here={all} />}
      <p class="tells" role="status">{sentences(last.say, dataWords.open, left > 0 && notInIt(left, local.value), cantSave && inSafari(address))}</p>
      {!cantSave ? (
        <div class="rows files">
          <Row name={dataWords.sheet} note={dataWords.sheetNote} value={sign(table.part)} onClick={() => void table.start()} />
          {photos.n > 0 && <Row name={`Download ${many(photos.n, 'photo')}`} note={dataWords.photosNote} value={sign(photos.part)} onClick={() => void photos.start()} />}
        </div>
      ) : photos.n > 0 && <p class="tells">{dataWords.holdPhoto}</p>}
      <div class="rows">
        <Row name={gone.title} note={dataWords.goneNote} onClick={() => open('removed')} />
        <Row name={dataWords.restore} value={job && job.state !== 'over' ? percent(job.part) : ''} onClick={() => open('restore')} />
        <Row name={dataWords.startOver} note={dataWords.startOverNote} onClick={() => open('startover')} />
      </div>
    </Telling>
  )
}
