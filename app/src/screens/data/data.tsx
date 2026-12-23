// "Your data": how much there is, where it is, and everything as a file. Also the ways to a backup and to a new start.
import { clover, entries, local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Row } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { cantRead, percent, startingOver } from '../../words/clover.ts'
import { copySay, count, dataWords, fullSay, isFull, noCopy } from '../../words/data.ts'
import { many } from '../../words/time.ts'
import { Filling, useEverything, usePhotos, useTable } from './download.tsx'
import { daysLeft, nearly } from './health.ts'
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

  const { say, more } = records === 'full' ? isFull
    : records === 'damaged' ? cantRead
    : records === 'erasing' ? startingOver
    : filled >= nearly ? fullSay(filled, daysLeft({ used, total }, (now.value - first) / 86400))
    : copy === undefined ? { say: dataWords.title, more: '' }
    : copy || !n ? copySay({ whole: true, copiedAt: null, unsent: 0, ...copy?.backup, n: all.length, from: first, of: heard?.entries }, now.value, local.value)
    : { say: `${count(n, 'entry', local.value)}.`, more: noCopy }
  const sign = (part: number | undefined) => (part === undefined ? <Icon name="save" size={22} /> : percent(part))
  return (
    <Telling
      say={say} more={more}
      foot={<Filling part={file.part} name={file.made ? dataWords.again : file.own ? dataWords.fromHere : dataWords.download} onClick={() => void file.start()} />}
    >
      <Days here={all} />
      <p class="tells" role="status">{last.say || dataWords.open}</p>
      <div class="rows files">
        <Row name={dataWords.sheet} note={dataWords.sheetNote} value={sign(table.part)} onClick={() => void table.start()} />
        {photos.n > 0 && <Row name={many(photos.n, 'photo')} note={dataWords.photosNote} value={sign(photos.part)} onClick={() => void photos.start()} />}
      </div>
      <div class="rows">
        <Row name={dataWords.restore} value={job && job.state !== 'over' ? percent(job.part) : ''} onClick={() => open('restore')} />
        <Row name={dataWords.startOver} onClick={() => open('startover')} />
      </div>
    </Telling>
  )
}
