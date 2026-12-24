// A first: what it was in large words, the day, and a photo if there is one. It's written on the page where it stays.
import { useEffect, useState } from 'preact/hooks'
import { childOf, several, whose } from '../../children.ts'
import { childrenOf, civil, utcOf, type Entry } from '../../core/index.ts'
import { clover, entries, family, keep, local, now, recall } from '../../state.ts'
import { ItsChild } from '../../ui/its.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import { refused } from '../../words/trouble.ts'
import { first as say, firstsFor, us, writtenAt } from '../../words/us.ts'
import { clockTime, fullDate } from '../../words/time.ts'
import { rewrite } from '../care/acts.ts'
import { other } from '../today/acts.ts'
import { useOnce } from './acts.ts'
import { atTop, Ending, Keep, Missing, useEntry } from './kept.tsx'
import { Chosen, keepPhoto, PhotoOn } from './pictures.tsx'
import { Growing, Write } from './said.tsx'

const most = 40
const mostNote = 240
const place = 'clover.first' // On this phone, until it's kept

interface Draft {
  title: string
  note: string
  date: string
  time: string // Empty if nobody knows
}
const two = (n: number) => String(n).padStart(2, '0')
const dayOf = (utc: number) => {
  const { year, month, day } = civil(utc, local.value.zone)
  return `${year}-${two(month)}-${two(day)}`
}
const timeOf = (utc: number) => {
  const { hour, minute } = civil(utc, local.value.zone)
  return `${two(hour)}:${two(minute)}`
}
const timeIn = (one: Entry<'first'>) => (one.d.timeUnknown ? '' : timeOf(one.at))
// Noon stands for a day without a time, and nothing is ever still to come.
function when({ date, time }: Draft) {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = (time || '12:00').split(':').map(Number)
  return year && month && day ? Math.min(utcOf(local.value.zone, year, month, day, (hour! * 60 + minute!) * 60), now.value) : now.value
}

export function First({ id: known }: { id: string }) {
  useEffect(() => void clover.loadKinds('photo'), [])
  const [id, setId] = useState(known)
  const { one, gone, looking } = useEntry(id, 'first')
  const fresh = (): Draft => ({ title: '', note: '', date: dayOf(now.value), time: timeOf(now.value), ...recall<Partial<Draft>>(place) })
  const [draft, setDraft] = useState<Draft | undefined>(() => (known ? undefined : fresh()))
  const [was, begin] = useState<Entry<'first'>>() // The one that's being changed, as it was then
  const [file, choose] = useState<File>()
  const [wrong, setWrong] = useState('')
  const { once, busy } = useOnce()
  const its = childOf(one)
  const child = family.value.paused ? undefined : its

  if (looking) return null
  if (!draft) {
    if (!one) return <Missing title={say.name} />
    const { title = say.name, timeUnknown } = one.d
    const change = () => {
      begin(one)
      setDraft({ title, note: one.note ?? '', date: dayOf(one.at), time: timeIn(one) })
    }
    return (
      <Sheet title={say.name} kind="keepsake">
        <p class="gist">{title}<small>{writtenAt(one.at, child, local.value, !timeUnknown, whose(one))}</small></p>
        <PhotoOn id={id} />
        {one.note && <p class="tale">{one.note}</p>}
        <Ending of={one} gone={gone} change={change} />
      </Sheet>
    )
  }

  const put = (more: Partial<Draft>) => {
    const next = { ...draft, ...more }
    setWrong('')
    setDraft(next)
    if (!id) keep(place, next)
  }
  const save = async (button: Element) => {
    const title = draft.title.trim()
    const dialog = button.closest('dialog')!
    if (!title) return dialog.querySelector('textarea')!.focus()
    const [at, note] = [when(draft), draft.note.trim()]
    const done = was
      // The fields know no seconds, so a time that nobody touched isn't sent.
      ? await rewrite(was, { ...(draft.date === dayOf(was.at) && draft.time === timeIn(was) ? {} : { at }), note: note || null, d: { title, timeUnknown: draft.time ? null : true } })
      : await other({ kind: 'first', at, ...(note ? { note } : {}), d: { title, ...(draft.time ? {} : { timeUnknown: true }) } })
    if (!done.ok) return setWrong(refused(done))
    if (!id) keep(place, null)
    const photo = file && await keepPhoto(file, { on: done.id }, one && several.value ? childrenOf(one) : undefined)
    setId(done.id)
    if (photo?.wrong) return setWrong(photo.wrong)
    choose(undefined)
    setDraft(undefined)
    atTop(dialog)
  }
  const used = entries.value.flatMap((each) => (each.kind === 'first' && childrenOf(each).includes(its?.number ?? 1) ? each.d.title ?? [] : []))
  const at = when(draft)
  return (
    <Sheet title={one ? say.name : us.first[0]} kind="keepsake" foot={<Keep wrong={wrong} busy={busy} go={(button) => once(() => save(button))} />}>
      {one ? <ItsChild entry={one} /> : <InView />}
      <Write name={say.title} hint={say.what} value={draft.title} most={most} onType={(title) => put({ title })} />
      {!draft.title && (
        <div class="chips">{firstsFor(child, used, now.value, local.value).map((title) => <button key={title} onClick={() => put({ title })}>{title}</button>)}</div>
      )}
      <p class="dated">
        <Picker type="date" name={say.day} value={draft.date} most={dayOf(now.value)} put={(date) => date && put({ date, time: date === draft.date ? draft.time : '' })}>{fullDate(at, local.value)}</Picker>
        <Picker type="time" name={say.time} value={draft.time} put={(time) => put({ time })}>{draft.time ? clockTime(at, local.value) : say.time}</Picker>
      </p>
      <Chosen file={file} choose={choose} on={id} />
      <Growing class="tale" aria-label={say.note} placeholder={say.hint} maxLength={mostNote} value={draft.note} onInput={(e) => put({ note: e.currentTarget.value })} />
    </Sheet>
  )
}

// The phone's own wheel for a date or a time, behind words that read as they will on the page
interface PickerProps {
  type: 'date' | 'time'
  name: string
  value: string
  most?: string
  put: (value: string) => void
  children: string
}
function Picker({ type, name, value, most, put, children }: PickerProps) {
  return (
    <label class="picker">
      <u>{children}</u>
      <input type={type} aria-label={name} value={value} max={most} onClick={(e) => e.currentTarget.showPicker()} onInput={(e) => put(e.currentTarget.value)} />
    </label>
  )
}
