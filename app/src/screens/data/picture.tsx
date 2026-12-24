// The log as a picture, and what this phone has of it
import { useEffect, useMemo, useState } from 'preact/hooks'
import { readBackup, type Entry, type PhoneBackup } from '../../core/index.ts'
import { clover, local, look, now } from '../../state.ts'
import { dataWords } from '../../words/data.ts'
import { shortDate } from '../../words/time.ts'
import { logged, rowOf, shapes } from './days.ts'

interface Copy {
  backup: PhoneBackup
  entries: Entry[]
}
// Undefined until it's read, and null if this phone keeps none, or isn't a parent's.
export function useCopy(): Copy | null | undefined {
  const [copy, setCopy] = useState<Copy | null>()
  useEffect(() => {
    let over = false
    const read = async () => {
      const backup = await clover.copyBackup()
      const file = backup && (await readBackup(backup.file))
      return backup && file?.ok ? { backup, entries: logged(file.file.versions) } : null
    }
    read().catch(() => null).then((it) => { if (!over) setCopy(it) })
    return () => { over = true }
  }, [clover.copy.value?.whole]) // It may still be coming in while this is open.
  return copy
}

interface Props {
  here: readonly Entry[]
  added?: readonly Entry[] // Not on Clover yet
  back?: number // How many of those are there by now
}
export function Days({ here, added = [], back }: Props) {
  const zone = clover.zone.value
  const row = useMemo(() => rowOf(here, added, zone, now.value, back), [here, added, zone, back, Math.floor(now.value / 3600)])
  const draw = shapes[look.value]
  return (
    <div class="clover-wall log-days">
      <svg viewBox={`0 0 ${row.here.length} 100`} preserveAspectRatio="none" aria-hidden="true">
        {added.length > 0 && <path class="added" d={draw(row.all)} />}
        <path class="have" d={draw(row.here)} />
      </svg>
      <p><span>{shortDate(row.first, local.value)}</span><span>{row.weekly ? dataWords.perWeek : dataWords.perDay}</span><span>{dataWords.today}</span></p>
    </div>
  )
}
