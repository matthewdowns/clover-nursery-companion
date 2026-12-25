// A letter: one form with whom it's for, its words and when it opens. Once it's saved, a page that says when that is.
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { several } from '../../children.ts'
import type { Child, Entry } from '../../core/index.ts'
import { isFor, isOpen, oldest, opening, type Wish } from '../../day/letters.ts'
import { isTheirs } from '../../day/log.ts'
import { child, children, clover, family, keep, local, me, nameOf, now, quiet, recall } from '../../state.ts'
import { Card, Choice, Field, Main, Row } from '../../ui/kit.tsx'
import { rest } from '../../ui/press.ts'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { monthTitle } from '../../words/book.ts'
import { nameFor } from '../../words/children.ts'
import { refused } from '../../words/trouble.ts'
import { foundIn, heart, kept, letter as say, opensWords, savedWords, turn } from '../../words/us.ts'
import { monthsBy } from '../book/pages.ts'
import { today } from '../days/model.ts'
import { other } from '../today/acts.ts'
import { useOnce } from './acts.ts'
import { Missing, useEntry } from './kept.tsx'
import { Reading } from './reading.tsx'
import { others, writeTo } from './who.ts'

const most = 2000 // Letters of the alphabet

interface Draft extends Wish {
  text: string
  to: string
}

// Where this phone has it until Clover does
const place = (id: string) => `clover.letter${id && `.${id}`}`
const dateOf = (utc: number) => new Date((utc + local.value.zone.offsetAt(utc)) * 1000).toISOString().slice(0, 10)
function freshOf(one?: Entry<'letter'>): Draft {
  const opens = one && !isOpen(one, now.value) ? one.d.opens! : 0
  const to = one?.d.to ?? child.value?.name ?? ''
  return { text: one ? one.d.text ?? '' : `${say.dear(to)}\n`, to, way: !one ? 'age' : opens ? 'date' : 'now', years: 18, date: dateOf(opens || now.value + 365 * 86_400) }
}
const draftOf = (one?: Entry<'letter'>): Draft => ({ ...freshOf(one), ...recall<Partial<Draft>>(place(one?.id ?? '')) })
// A new one begins with its greeting. With only that, nothing has been written yet.
const isWritten = (text = '', to = '') => !['', say.dear(to)].includes(text.trim())
// One that was closed before it was saved
export function begun(): { to?: string | undefined } | undefined {
  const { text, to } = recall<Partial<Draft>>(place('')) ?? {}
  return isWritten(text, to) ? { to } : undefined
}
// The page of the baby book for what's written today. 0 is everything from before they came.
const monthOf = ({ born }: Child) => (born && monthsBy(born, today.value)[0]?.n) || 0
// Whoever has no name of their own yet, or changed it, is one of the children too.
const childNamed = (name: string) => (writeTo.value.includes(name) ? undefined : children.value.find((one) => one.name === name) ?? children.value[0])

interface WriteProps {
  one: Entry<'letter'> | undefined // The one that's being changed
  id: string
  onDone: (id: string) => void
}
function Write({ one, id, onDone }: WriteProps) {
  const [was] = useState(one) // As it was then
  const [draft, setDraft] = useState(() => draftOf(one))
  const [wrong, setWrong] = useState('')
  const { once } = useOnce()
  const { paused = false } = family.value
  const { text, to } = draft
  const child = childNamed(to)
  const wish = opening(draft, { paused, now: now.value, zone: local.value.zone, quiet: quiet.value, child })
  const { big, small } = opensWords({ ...wish, to, child, paused, others: others.value.map((each) => each.name) }, { local: local.value, now: now.value, quiet: quiet.value })
  const put = (more: Partial<Draft>) => {
    const next = { ...draft, ...more }
    setWrong('')
    setDraft(next)
    keep(place(id), next)
  }
  const save = async () => {
    const d = { text: text.trim(), ...(to ? { to } : {}) }
    // If only its words changed, it opens to the minute when it did.
    const fresh = was && freshOf(was)
    const asIs = fresh && fresh.to === to && fresh.way === draft.way && fresh.date === draft.date
    const opens = asIs ? was.d.opens ?? 0 : wish.opens || (child ? 0 : clover.now())
    const done = one ? await clover.edit(id, { d: { ...d, opens: opens || null } }, was) : await other({ kind: 'letter', ...(child ? { child: [child.number] } : {}), d: opens ? { ...d, opens } : d })
    if (!done.ok) return setWrong(refused(done))
    keep(place(id), null)
    onDone(done.id)
  }
  const names = [...new Set([...[...children.value, ...others.value].map((each) => each.name), to])]
  const { ways, way, years, least } = wish
  return (
    <Sheet
      page title={one ? say.to(to) : say.write} kind="us"
      foot={<>{wrong && <p class="unkept" role="alert">{wrong}</p>}<Main lacks={!isWritten(text, to) ? say.first : way === 'date' && !wish.opens && say.past} onClick={() => once(save)}>{say.save}</Main></>}
    >
      {names.length > 1 && (
        <Choice
          title={say.toWhom} value={to} options={names.map((name) => ({ value: name, name: name || say.baby }))}
          onChange={(name) => put({ to: name, text: text.replace(say.dear(to), say.dear(name)) })}
        />
      )}
      <Paper value={text} isSafe={isWritten(text, to) && recall<Partial<Draft>>(place(id))?.text === text} onType={(typed) => put({ text: typed })} />
      <Card kind="when-opens">
        <Choice title={say.opens} options={ways.map((value) => ({ value, name: say.ways[value] }))} value={way} onChange={(value) => put({ way: value })} />
        {way === 'age' && (
          <input
            class="dimmer" type="range" min={least} max={oldest} value={years} aria-label={say.age} style={{ '--far': (years - least) / (oldest - least) }}
            onInput={(e) => put({ years: e.currentTarget.valueAsNumber })}
          />
        )}
        {way === 'date' && <Field type="date" name={say.day} value={draft.date} onType={(value) => put({ date: value })} />}
        <div role="status"><p><b>{big}</b></p>{small && <p class="lines">{small}</p>}</div>
      </Card>
    </Sheet>
  )
}

export function Letter({ id: known }: { id: string }) {
  const [id, setId] = useState(known)
  const { one, gone, looking } = useEntry(id, 'letter')
  const [writes, setWrites] = useState(!known)
  const [open, unfold] = useState<boolean>()
  const [isKept, setKept] = useState<false | 'now' | 'late'>(false) // Just now, or a moment ago
  const { paused = false } = family.value

  if (looking) return null
  if (writes) {
    return (
      <Write one={one} id={id} onDone={(done) => {
        setId(done)
        setWrites(false)
        setKept('now')
        setTimeout(() => setKept('late'), 1200)
      }} />
    )
  }
  if (!one) return <Missing title={say.title} />

  const { to = '', opens = 0 } = one.d
  const [mine, forYou, waits] = [!isTheirs(one, me.value), isFor(one, writeTo.value), !isOpen(one, now.value)]
  const child = childNamed(to)
  const read = () => {
    if (forYou && !waits) void clover.edit(id, { d: { openedAt: clover.now() } })
    unfold(true)
  }
  const change = () => { setKept(false); setWrites(true) }
  const remove = (button: Element) => { rest(button); void clover.remove(id) }
  const title = mine ? say.forName(to) : say.from(nameOf(one.by))
  if (gone) {
    const { big, small } = say.removed(to)
    return <Sheet page title={title} kind="us"><Card><p role="status"><b>{big}</b></p><p>{small}</p></Card><button class="wide" onClick={(e) => { rest(e.currentTarget); void clover.putBack(id) }}>{kept.putBack}</button></Sheet>
  }
  // One that waits is read before its time only by a tap. All others are open.
  const canChange = mine && (waits || !forYou || !opens)
  if (!isKept && (open ?? (!!one.d.openedAt || !opens))) {
    return <Sheet page title={title} kind="us"><Reading letter={one} />{mine && <Changes onChange={change} onRemove={remove} />}</Sheet>
  }
  const here = { local: local.value, now: now.value, quiet: quiet.value }
  const found = isKept ? foundIn(child && !paused ? monthTitle(monthOf(child)) : undefined, several.value && child ? nameFor(child) : '') : undefined
  const lines = waits || !opens ? opensWords({ opens, to, child, paused, others: others.value.map((each) => each.name), found }, here)
    : mine && !forYou ? { big: say.canRead(to), small: [turn.later(to), found].filter(Boolean).join('\n') }
    : { big: say.arrived, small: '' }
  const { big, small } = isKept ? savedWords(clover.entries.value.get(id)?.save, isKept === 'late', lines) : lines
  return (
    <Sheet page title={title} kind="us" foot={isKept ? <Main onClick={shut}>{heart.done}</Main> : <Main onClick={read}>{waits || !forYou ? say.read : say.open}</Main>}>
      <Card><div role="status"><p><b>{big}</b></p>{small && <p class="lines">{small}</p>}</div></Card>
      {canChange && <Changes onChange={change} onRemove={isKept ? undefined : remove} />}
    </Sheet>
  )
}

const Changes = ({ onChange, onRemove }: { onChange: () => void; onRemove?: ((button: Element) => void) | undefined }) => (
  <Card><Row name={say.change} note={say.changeWhat} onClick={onChange} />{onRemove && <button class="row" onClick={(e) => onRemove(e.currentTarget)}><span class="name">{say.remove}</span></button>}</Card>
)

function Paper({ value, isSafe, onType }: { value: string; isSafe: boolean; onType: (text: string) => void }) {
  const box = useRef<HTMLTextAreaElement>(null)
  // Whoever comes to a letter goes on at its end, from the first key on. When a
  // sheet opens, Safari goes to the start of what has the focus, so this comes right after that.
  useLayoutEffect(() => queueMicrotask(() => box.current?.setSelectionRange(value.length, value.length)), [])
  return (
    <div class="field letter-words">
      <label>{say.words}<textarea ref={box} rows={8} autofocus value={value} maxLength={most} onInput={(e) => onType(e.currentTarget.value)} /></label>
      <p class="note" role="status">{isSafe && say.goOn[1]}</p>
    </div>
  )
}
