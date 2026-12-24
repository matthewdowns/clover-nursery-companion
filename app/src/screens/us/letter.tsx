// A letter. It's written on paper with nothing around it. Folded, it waits in its writer's flower until it opens.
import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { several } from '../../children.ts'
import type { Child, Entry, Person } from '../../core/index.ts'
import { isFor, isOpen, oldest, opening, type Wish } from '../../day/letters.ts'
import { isTheirs } from '../../day/log.ts'
import { child, children, clover, family, keep, local, me, nameOf, now, personAt, quiet, recall } from '../../state.ts'
import { Choice, Field } from '../../ui/kit.tsx'
import { rest } from '../../ui/press.ts'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { monthTitle } from '../../words/book.ts'
import { nameFor } from '../../words/children.ts'
import { fullDate } from '../../words/time.ts'
import { refused } from '../../words/trouble.ts'
import { foundIn, heart, kept, letter as say, opensWords, savedWords, turn, type Lines } from '../../words/us.ts'
import { monthsBy } from '../book/pages.ts'
import { today } from '../days/model.ts'
import { other } from '../today/acts.ts'
import { useOnce } from './acts.ts'
import { middleOf } from './flowers.tsx'
import { Missing, useEntry } from './kept.tsx'
import { Reading } from './reading.tsx'
import { Said } from './said.tsx'
import { Scene, type Act } from './scene.tsx'
import { others, writerOf, writeTo } from './who.ts'

const most = 2000 // Letters of the alphabet

interface Draft extends Wish {
  text: string
  to: string
}
type Put = (more: Partial<Draft>) => void

// Where this phone has it until Clover does
const place = (id: string) => `clover.letter${id && `.${id}`}`
const dateOf = (utc: number) => new Date((utc + local.value.zone.offsetAt(utc)) * 1000).toISOString().slice(0, 10)
function draftOf(one?: Entry<'letter'>): Draft {
  const opens = one && !isOpen(one, now.value) ? one.d.opens! : 0
  const to = one?.d.to ?? child.value?.name ?? ''
  return {
    text: one ? one.d.text ?? '' : `${say.dear(to)}\n`, to, way: !one ? 'age' : opens ? 'date' : 'now', years: 18,
    date: dateOf(opens || now.value + 365 * 86_400), ...recall<Partial<Draft>>(place(one?.id ?? '')),
  }
}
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

export function Letter({ id: known }: { id: string }) {
  const [id, setId] = useState(known)
  const { one, gone, looking } = useEntry(id, 'letter')
  const [draft, setDraft] = useState(() => (known ? undefined : draftOf()))
  const [was, begin] = useState<Entry>() // The one that's being changed, as it was then
  const [open, unfold] = useState<boolean | undefined>(known ? undefined : true)
  const [wrong, setWrong] = useState('')
  const [isKept, setKept] = useState<false | 'now' | 'late'>(false) // Just now, or a moment ago
  const { once } = useOnce()
  const { paused = false } = family.value
  const them = others.value.map((each) => each.name)
  const here = { local: local.value, now: now.value, quiet: quiet.value }
  const around = { paused, now: now.value, zone: local.value.zone, quiet: quiet.value }

  if (looking) return null
  if (draft) {
    const { text, to } = draft
    const child = childNamed(to)
    const wish = opening(draft, { ...around, child })
    const put: Put = (more) => {
      const next = { ...draft, ...more }
      setWrong('')
      setDraft(next)
      keep(place(id), next)
    }
    // `asIs`: only its words changed, so it opens to the minute when it did.
    const save = async (button: Element, asIs = false) => {
      if (wish.way === 'date' && !wish.opens) return button.closest('dialog')!.querySelector<HTMLInputElement>('[type=date]')!.focus()
      const d = { text: text.trim(), ...(to ? { to } : {}) }
      const opens = asIs && one && one.d.to === d.to ? one.d.opens ?? 0 : wish.opens || (child ? 0 : clover.now())
      const done = one ? await clover.edit(id, { d: { ...d, opens: opens || null } }, was) : await other({ kind: 'letter', ...(child ? { child: [child.number] } : {}), d: opens ? { ...d, opens } : d })
      if (!done.ok) return setWrong(refused(done))
      keep(place(id), null)
      setId(done.id)
      setKept('now')
      setTimeout(() => setKept('late'), 1200)
      setDraft(undefined)
    }
    const names = [...new Set([...[...children.value, ...others.value].map((each) => each.name), to])]
    // Whoever only puts a word right saves with one tap, and the letter opens when it did.
    const next = (button: Element) => {
      unfold(false)
      if (one) once(() => save(button, true))
    }
    return (
      <Post
        writer={personAt(me.value)} open={!!open} title={names.length > 1 ? say.toWhom : say.to(to)}
        tools={<>
          {names.length > 1 && (
            <select class="whom" aria-label={say.toWhom} value={to} onChange={(e) => put({ to: e.currentTarget.value, text: text.replace(say.dear(to), say.dear(e.currentTarget.value)) })}>
              {names.map((name) => <option key={name} value={name}>{name || say.baby}</option>)}
            </select>
          )}
          {open && <button class="next" disabled={!isWritten(text, to)} onClick={(e) => next(e.currentTarget)}>{one ? say.save : say.next}</button>}
        </>}
        lines={{ ...opensWords({ ...wish, to, child, paused, others: them }, here), ...(wrong ? { small: wrong } : {}) }}
        ways={<Ways {...wish} date={draft.date} put={put} />}
        acts={[{ name: say.save, icon: 'check', go: (button) => once(() => save(button)) }, { name: say.unfold, icon: 'note', go: () => unfold(true) }]}
      ><Paper value={text} isSafe={isWritten(text, to) && recall<Partial<Draft>>(place(id))?.text === text} onType={(typed) => put({ text: typed })} /></Post>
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
  const remove: Act = { name: kept.remove, icon: 'close', go: (button) => { rest(button); unfold(false); void clover.remove(id) } }
  const again = (paper: boolean) => () => { begin(one); setDraft(draftOf(one)); unfold(paper) }
  const change: Act = { name: say.unfold, icon: 'note', go: again(true) }
  const move: Act = { name: say.move[0], small: say.move[1], icon: 'past', go: again(false) }
  const canChange = mine && (waits || !forYou || !opens)
  const acts: Act[] = gone ? [{ name: kept.putBack, icon: 'past', go: (button) => { rest(button); void clover.putBack(id) } }]
    : isKept ? [{ name: heart.done, icon: 'check', go: shut }, ...(canChange ? [change] : [])] // A second tap on Keep it changes nothing.
    : canChange ? [change, move, remove]
    : [{ name: waits || !forYou ? say.read : say.open, icon: 'letter', go: read }]
  const found = isKept ? foundIn(child && !paused ? monthTitle(monthOf(child)) : undefined, several.value && child ? nameFor(child) : '') : undefined
  const lines = waits || !opens ? opensWords({ opens, to, child, paused, others: them, found }, here)
    : mine && !forYou ? { big: say.canRead(to), small: [turn.later(to), found].filter(Boolean).join('\n') }
    : { big: mine ? say.forName(to) : say.from(nameOf(one.by)), small: fullDate(one.at, local.value) }
  return (
    <Post
      writer={writerOf(one)} open={!gone && (open ?? (!!one.d.openedAt || !opens))} title={say.to(to)}
      lines={gone ? say.removed(to) : isKept ? savedWords(clover.entries.value.get(id)?.save, isKept === 'late', lines) : lines}
      acts={acts}
    ><Reading letter={one} acts={mine ? [change, remove] : []} /></Post>
  )
}

interface PostProps {
  writer: Person | undefined
  open: boolean // The paper lies over everything else.
  title: string
  tools?: ComponentChildren
  lines: Lines
  ways?: ComponentChildren
  acts: readonly Act[]
  children: ComponentChildren
}
function Post({ writer, open, title, tools, lines, ways, acts, children }: PostProps) {
  const paper = useRef<HTMLDivElement>(null)
  const was = useRef(open)
  // The paper comes out of the middle of the flower, and goes back into it.
  useLayoutEffect(() => {
    const flower = writer && paper.current!.closest('dialog')!.querySelector('.blossom')
    if (!flower) return
    const { left, top } = paper.current!.getBoundingClientRect(), [x, y] = middleOf(flower)
    paper.current!.style.setProperty('--x', `${x - left}px`)
    paper.current!.style.setProperty('--y', `${y - top}px`)
  }, [open, writer])
  // The button that folded or unfolded it is out of reach now, so the focus goes to where someone writes, or to the title.
  useEffect(() => {
    if (was.current === open) return
    was.current = open
    const next = (open && paper.current!.querySelector('textarea')) || paper.current!.closest('dialog')!.querySelector('h2')!
    requestAnimationFrame(() => next.focus({ preventScroll: true }))
  }, [open])
  return (
    <Sheet title={title} kind={`us heart post ${open ? 'open' : ''}`} tools={tools}>
      <Scene cells={writer ? [{ who: writer }] : []} closed={!open} covered={open} words={<Said lines={lines} />} tools={ways} acts={acts} />
      <div class="folio" ref={paper} inert={!open}>{children}</div>
    </Sheet>
  )
}

function Paper({ value, isSafe, onType }: { value: string; isSafe: boolean; onType: (text: string) => void }) {
  const box = useRef<HTMLTextAreaElement>(null)
  // Whoever comes to a letter goes on at its end, from the first key on. When a
  // sheet opens, Safari goes to the start of what has the focus, so this comes right after that.
  useLayoutEffect(() => queueMicrotask(() => box.current?.setSelectionRange(value.length, value.length)), [])
  return (
    <>
      <p class="draft" role="status">{isSafe && say.goOn[1]}</p>
      <textarea class="hand" ref={box} autofocus aria-label={say.words} value={value} maxLength={most} onInput={(e) => onType(e.currentTarget.value)} />
    </>
  )
}

function Ways({ ways, way, years, least, date, put }: Omit<ReturnType<typeof opening>, 'opens'> & { date: string; put: Put }) {
  return (
    <div class="ways-to-open">
      <Choice title={say.opens} options={ways.map((value) => ({ value, name: say.ways[value] }))} value={way} onChange={(value) => put({ way: value })} />
      {way === 'age' && (
        <input
          type="range" min={least} max={oldest} value={years} aria-label={say.age} style={{ '--far': (years - least) / (oldest - least) }}
          onInput={(e) => put({ years: e.currentTarget.valueAsNumber })}
        />
      )}
      {way === 'date' && <Field type="date" name={say.day} value={date} onType={(value) => put({ date: value })} onSave={(value) => put({ date: value })} />}
    </div>
  )
}
