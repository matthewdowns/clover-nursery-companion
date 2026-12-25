// A first: what it was in large words, the day, and a photo if there is one. It's written on a form with a field for each.
import { useEffect, useState } from 'preact/hooks'
import { childOf, several, whose } from '../../children.ts'
import { childrenOf, civil, utcOf, type Entry } from '../../core/index.ts'
import { clover, entries, family, keep, local, now, recall } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { ItsChild } from '../../ui/its.tsx'
import { Field } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import { refused } from '../../words/trouble.ts'
import { first as say, firstsFor, us, writtenAt } from '../../words/us.ts'
import { rewrite } from '../care/acts.ts'
import { other } from '../today/acts.ts'
import { useOnce } from './acts.ts'
import { atTop, Ending, Keep, Missing, useEntry } from './kept.tsx'
import { Chosen, keepPhoto, PhotoOn } from './pictures.tsx'

const most = 40
const mostNote = 240
const place = 'clover.first' // On this phone, until it's kept

interface Draft {
  title: string
  note: string
  date: string
  time: string // Empty if nobody knows
  timed?: boolean // Somebody said it. Otherwise it's the time the form was opened, which is right only for that day.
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
  const [adds, setAdds] = useState(() => !!recall<Partial<Draft>>(place)?.note && !known)
  const its = childOf(one)
  const child = family.value.paused ? undefined : its

  if (looking) return null
  if (!draft) {
    if (!one) return <Missing title={say.name} />
    const { title = say.name, timeUnknown } = one.d
    const change = () => {
      begin(one)
      setAdds(!!one.note)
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
  return (
    <Sheet title={one ? say.edit : us.first[0]} kind="logs" foot={<Keep name={say.save} wrong={wrong} busy={busy} lacks={!draft.title.trim() && say.titleFirst} go={(button) => once(() => save(button))} />}>
      {one ? <ItsChild entry={one} /> : <InView />}
      <Field name={say.title} value={draft.title} most={most} onType={(title) => put({ title })} />
      {!draft.title && (
        <div class="chips">{firstsFor(child, used, now.value, local.value).map((title) => <button key={title} onClick={() => put({ title })}>{title}</button>)}</div>
      )}
      <label class="field"><span>{say.day}</span><input type="date" value={draft.date} max={dayOf(now.value)} onInput={(e) => { const date = e.currentTarget.value; if (date) put({ date, ...(was || draft.timed ? {} : { time: date === dayOf(now.value) ? timeOf(now.value) : '' }) }) }} /></label>
      <Chosen file={file} choose={choose} on={id} />
      <div class="extras">
        <button class="opener" aria-expanded={adds} onClick={() => setAdds(!adds)}><Icon name={adds ? 'minus' : 'plus'} size={20} />{say.details}</button>
        {adds && (
          <div class="its">
            <label class="field"><span>{say.time}</span><input type="time" value={draft.time} onInput={(e) => put({ time: e.currentTarget.value, timed: true })} /></label>
            <Field name={say.note} value={draft.note} long most={mostNote} onType={(note) => put({ note })} />
          </div>
        )}
      </div>
    </Sheet>
  )
}
