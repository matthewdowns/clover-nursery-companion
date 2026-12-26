// What a tap led to, and what's wrong. What was saved goes by itself after some seconds. Whatever wasn't saved, or is
// only on this phone, stays until that's over or somebody has seen to it.
import { batch, computed, effect, signal, untracked } from '@preact/signals'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { nameOfChild, several, whose } from '../../children.ts'
import { childrenOf, maybeForgotten, type Entry } from '../../core/index.ts'
import { isFamilys } from '../../day/log.ts'
import { asksMe } from '../../day/news.ts'
import { canChange, clover, entries, items, local, me, nameOf, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { open, place } from '../../ui/route.ts'
import { together } from '../../words/children.ts'
import { closeMessage, restore, notYet, savedSay, undo, undone, unsynced, type Message } from '../../words/log.ts'
import { askedYou, asks, atTheDoor, sameQuestion, stillQuestion } from '../../words/slot.ts'
import { when } from '../../words/time.ts'
import { comingBack, notSaved, wrong, type Remedy, type Trouble } from '../../words/trouble.ts'
import { asking as atDoor } from '../join/asking.ts'
import { answer, answered, sameOne } from './fixes.ts'
import { entryOf, fix, receipts, refusal, running, wordsFor, type Receipt } from './acts.ts'

const stays = 6000 // Milliseconds

type Said =
  | { is: 'refusal'; words: string }
  | { is: 'same'; mine: Entry; theirs: Entry }
  | { is: 'trouble'; one: Trouble }
  | { is: 'door'; name: string }
  | { is: 'still'; one: Entry }
type Passes = { is: 'fine'; words: string; made: number } | { is: 'receipt'; number: number; one: Receipt; made: number }

// ---- What goes by itself ----

const latest = computed((): Passes | undefined => {
  const [number, one] = [...receipts.value].sort(([, a], [, b]) => b.made - a.made)[0] ?? []
  const fine = refusal.value?.fine ? refusal.value : undefined
  if (fine && fine.made > (one?.made ?? -1)) return { is: 'fine', ...fine }
  return one && { is: 'receipt', number: number!, one, made: one.made }
})
const gone = signal(-Infinity) // Whatever is as old as this has gone.
const passes = computed(() => (latest.value && latest.value.made > gone.value ? latest.value : undefined))
const says = signal('') // For a screen reader, where nothing else says it

// A phone goes on reporting a finger that has left as "hover", and its last button as focused. So only a mouse that
// really moved, and the focus of somebody who last used the keyboard, keep a message.
let [byKeyboard, mouseOver] = [false, false]
const isHeld = () => mouseOver || (byKeyboard && !!document.activeElement?.closest('[data-passes]'))
let timer: ReturnType<typeof setTimeout> | undefined
const leave = () => {
  clearTimeout(timer)
  mouseOver = false
  if (latest.peek()) gone.value = latest.peek()!.made
}
const wait = () => {
  clearTimeout(timer)
  timer = setTimeout(() => (isHeld() ? wait() : leave()), stays)
}
export function followMessages() {
  addEventListener('keydown', () => { byKeyboard = true }, true)
  addEventListener('pointerdown', () => { byKeyboard = false }, true)
  const made = computed(() => latest.value?.made)
  effect(() => {
    if (made.value === undefined) return
    mouseOver = false
    untracked(wait)
  })
  // Clover usually answers at once. What still hasn't reached it after a moment is said for as long as that's so.
  // Once the way to it is there again, it has another moment.
  const away = computed(() => clover.state.value.link === 'away')
  effect(() => {
    late.value = false
    void away.value
    if (!clover.waiting.value) return
    const soon = setTimeout(() => { late.value = true }, 2500)
    return () => clearTimeout(soon)
  })
  // Nobody hears what's under a sheet, and that goes for its last moment too. What passed while it was open is only said
  // if it belongs to the tap that closed it.
  let [sheet, closed] = [false, -Infinity]
  effect(() => {
    const [said, asked, open, made] = [saying.value, asking.value, place.value.over.length > 0, latest.value?.made ?? 0]
    if (open) { sheet = true; return }
    if (sheet) [sheet, closed] = [false, running()]
    const say = () => batch(() => {
      saidAloud.value = made > closed - 1500 || !passes.peek() ? said : ''
      askedAloud.value = asked
    })
    const rest = closed + 450 - running()
    if (rest <= 0) return untracked(say)
    const soon = setTimeout(say, rest)
    return () => clearTimeout(soon)
  })
}
export const [saidAloud, askedAloud] = [signal(''), signal('')]
const late = signal(false)

const itemOf = (one: Entry) => (one.kind === 'custom' && items.value.find(({ id }) => id === one.d.what)?.name) || ''
const nameFor = (one: Entry) => (several.value && !isFamilys(one) ? together(childrenOf(one).map(nameOfChild)) : '')

// It's read as of the moment it came up. So its words don't change while somebody reads them.
let [cameUp, asOf] = [NaN, 0]
const since = (made: number) => {
  if (made !== cameUp) [cameUp, asOf] = [made, now.peek()]
  return asOf
}

function messageOf(number: number, one: Receipt): Message | undefined {
  const words = wordsFor(number)
  const entry = entryOf(one)
  if (!words || !entry) return undefined
  // Clover refused it, so nothing ended or changed. What stays below says that.
  if (words.is === 'notSaved' && !one.removed && ['woke', 'stopped', 'switched'].includes(one.did)) return undefined
  const said = savedSay({
    did: one.did, entry, removed: one.removed, save: words.is, name: nameFor(entry), itemName: itemOf(entry), unit: items.value.find(({ id }) => entry.kind === 'custom' && id === entry.d.what)?.unit, edited: !!one.steps?.length || (one.among?.length ?? 1) > 1,
  }, since(one.made), local.value)
  return said ?? { words: words.title, small: one.removed || entry.kind === 'pressed' || (one.among?.length ?? 1) > 1 ? words.small.replace(' · Saved', '').replaceAll(' · ', ', ') : notYet(words.is) }
}

// ---- What stays ----

function troubleNow(): Trouble | undefined {
  const [held] = clover.held.value
  const job = clover.restorer.state.value
  const seen = held && clover.entries.value.get(held.id)
  if (held) return notSaved(held, seen, nameOf(held.held?.entry?.editedBy ?? held.held?.entry?.by), seen && whose(seen.entry), seen && when(seen.entry.at, now.value, local.value))
  const some = clover.waiting.value
  return wrong(clover.state.value, clover.storage.value, now.value, local.value, some)
    ?? (some && late.value ? { words: unsynced(some), grave: false, remedies: [] } : undefined)
    ?? (job && job.state !== 'over' ? comingBack(job.state) : undefined)
}
const unanswered = (id: string) => (answered.value.get(id) ?? 0) < now.value

const staying = computed((): Said | undefined => {
  void now.value
  if (refusal.value && !refusal.value.fine) return { is: 'refusal', words: refusal.value.words }
  // The other parent wrote it down already.
  for (const one of receipts.value.values()) {
    const mine = one.removed || !unanswered(one.id) ? undefined : entryOf(one)
    const [theirs] = mine ? clover.alike(mine.id) : []
    if (theirs) return { is: 'same', mine: mine!, theirs }
  }
  const trouble = troubleNow()
  if (trouble?.grave) return { is: 'trouble', one: trouble }
  const [door] = atDoor.value
  if (door && !place.value.over.length) return { is: 'door', name: door.name }
  const long = clover.running.value.map((one) => one.entry).find((one) => maybeForgotten(one, now.value) && canChange(one) && unanswered(one.id))
  if (long) return { is: 'still', one: long }
  return trouble && { is: 'trouble', one: trouble }
})

// Somebody asks this one to take over. It comes by itself, maybe while a finger is on its way to a button that this line would
// lie over. So for a moment it can only be read, and taps go to what's below.
const handoff = computed(() => {
  const graver = staying.value && !['still', 'trouble'].includes(staying.value.is) || (staying.value?.is === 'trouble' && staying.value.one.grave)
  return graver ? undefined : asksMe({ entries: entries.value, me: me.value, now: now.value })
})
const arriving = 900 // Milliseconds

const twice = (theirs: Entry) => sameQuestion(theirs, nameOf(theirs.by), local.value, itemOf(theirs), whose(theirs))

// Said once. How many entries wait and how long something has been on would have it said again and again.
const saying = computed(() => {
  const what = passes.value
  if (!what) return says.value
  if (what.is === 'fine') return what.words
  const settled = what.one.removed || clover.entries.value.get(what.one.id)?.save !== 'waiting' || late.value
  const words = settled ? messageOf(what.number, what.one) : undefined
  return words ? [words.words, words.small].filter(Boolean).join(', ') : ''
})
const asking = computed(() => [handoff.value && askedYou(nameOf(handoff.value.by)), questionOf(staying.value)].filter(Boolean).join('. '))
function questionOf(what: Said | undefined) {
  switch (what?.is) {
    case 'refusal': return what.words
    case 'door': return atTheDoor(what.name)
    case 'same': return twice(what.theirs)
    case 'still': return stillQuestion(what.one, Infinity, whose(what.one))
    case 'trouble': return clover.waiting.value && !what.one.grave ? wrong(clover.state.value, clover.storage.value, now.value, local.value, 0)?.words ?? unsynced(1) : what.one.words
    default: return ''
  }
}

function remedy(act: Remedy, n = 0) {
  switch (act) {
    case 'tryAgain': return void clover.tryAgain(n)
    case 'letGo': return void clover.letGo(n)
    case 'keepMine': return void clover.keepMine(n)
    case 'stopOther': return void clover.stopOther(n)
    case 'join': return open('join')
    case 'data': return open('data')
    case 'settings': return open('clover')
    case 'us': return open('us')
    case 'restore': return open('restore')
  }
}

// ---- As it looks ----

// It follows the finger in any direction. Far enough, it's gone.
function swipes(el: HTMLElement) {
  let from: { x: number; y: number; id: number } | undefined
  let moved = false
  const rest = () => {
    from = undefined
    el.style.transform = el.style.opacity = ''
  }
  el.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button) return
    from = { x: e.clientX, y: e.clientY, id: e.pointerId }
    moved = false
  })
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') mouseOver = true
    if (!from || e.pointerId !== from.id) return
    const [x, y] = [e.clientX - from.x, e.clientY - from.y]
    if (!moved) {
      if (Math.hypot(x, y) < 8) return
      moved = true
      el.setPointerCapture(e.pointerId)
      clearTimeout(timer)
    }
    el.style.transform = Math.abs(x) > Math.abs(y) ? `translateX(${x}px)` : `translateY(${y}px)`
    el.style.opacity = `${Math.max(0.2, 1 - Math.hypot(x, y) / 160)}`
  })
  el.addEventListener('pointerup', (e) => {
    if (!from) return
    const far = Math.hypot(e.clientX - from.x, e.clientY - from.y) > 32
    rest()
    if (moved) (far ? leave : wait)()
  })
  el.addEventListener('pointercancel', () => {
    if (!from) return
    rest()
    wait()
  })
  el.addEventListener('pointerleave', () => {
    if (mouseOver) { mouseOver = false; wait() }
  })
  el.addEventListener('focusout', () => { if (byKeyboard) wait() })
  // A swipe that begins on Undo isn't a tap on it.
  el.addEventListener('click', (e) => {
    if (!moved) return
    e.stopPropagation()
    e.preventDefault()
    moved = false
  }, true)
}

function Fleeting({ what }: { what: Passes }) {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => swipes(box.current!), [])
  const message = what.is === 'fine' ? { words: what.words } : messageOf(what.number, what.one)
  if (!message) return null
  const one = what.is === 'receipt' ? what.one : undefined
  const entry = entryOf(one)
  const fixes = what.is === 'receipt' ? wordsFor(what.number)?.fixes ?? [] : []
  // Once somebody else has changed it, taking it back is to delete it, and the button says so.
  const last = fixes.findLast(({ act }) => act === 'undo' || act === 'goOn')
  const anew = last?.act === 'goOn' && !canChange(entry!) // A helper can't change what a parent began.
  const signs = entry?.kind === 'temperature' && !one!.removed && fixes.find(({ act }) => act === 'signs')
  const back = async () => {
    if (anew && !one!.removed) return fix('goOn', (what as Passes & { is: 'receipt' }).number)
    const [act, number] = [one!.removed ? 'putBack' as const : 'undo' as const, (what as Passes & { is: 'receipt' }).number]
    const { did } = one!
    await fix(act, number)
    if (act === 'undo' && !receipts.value.get(number)?.removed && !refusal.value) {
      // Its place is empty now: the timer runs again, or isn't on the other side.
      gone.value = running()
      says.value = undone
      setTimeout(() => { says.value = '' }, 2000)
      if (did !== 'started') document.querySelector<HTMLElement>('.front h1')?.focus({ preventScroll: true })
    }
  }
  return (
    <div class={`notice passes ${signs ? 'many' : ''}`} data-passes ref={box}>
      <p>{message.words}{message.small && <small>{message.small}</small>}</p>
      {signs && <button onClick={() => open('signs')}>{signs.name}</button>}
      {one && (one.removed || last) && <button onClick={() => void back()}>{one.removed ? restore : last!.act === 'goOn' && !anew ? undo : last!.name}</button>}
    </div>
  )
}

function Lasting({ what }: { what: Said }) {
  switch (what.is) {
    case 'refusal': return (
      <div class="notice amiss"><Icon name="warning" /><p>{what.words}</p><button class="close" aria-label={closeMessage} onClick={() => (refusal.value = undefined)}><Icon name="close" /></button></div>
    )
    case 'door': return <div class="notice"><p>{atTheDoor(what.name)}</p><div><button onClick={() => open('join')}>{asks.look}</button></div></div>
    case 'same': return (
      <div class="notice many">
        <p>{twice(what.theirs)}</p>
        <div><button onClick={() => void sameOne(what.theirs, what.mine)}>{asks.same}</button><button onClick={() => answer(what.mine.id)}>{asks.both}</button></div>
      </div>
    )
    case 'still': return (
      <div class="notice many">
        <p>{stillQuestion(what.one, now.value, whose(what.one))}</p>
        <div><button onClick={() => answer(what.one.id, now.value + 7200)}>{asks.still}</button><button onClick={() => open(`entry/${what.one.id}`)}>{asks.ended}</button></div>
      </div>
    )
    case 'trouble': {
      const { grave, words, remedies, n } = what.one
      return (
        <div class={`notice ${grave ? 'amiss' : ''} ${remedies.length > 1 ? 'many' : ''}`}>
          <Icon name={grave ? 'warning' : clover.state.value.link === 'away' ? 'apart' : 'waits'} /><p>{words}</p>
          {remedies.length > 0 && <div>{remedies.map(({ act, name }) => <button key={act} onClick={() => remedy(act, n)}>{name}</button>)}</div>}
        </div>
      )
    }
  }
}

// Below, it has the same place as the other messages. Where that would cover a button that logs, on a short screen and with
// large text, it's `above`, over the names.
export const Asked = ({ above = false }: { above?: boolean }) => (handoff.value ? <Handoff key={handoff.value.id} one={handoff.value} above={above} /> : null)
function Handoff({ one, above }: { one: Entry<'turn'>; above: boolean }) {
  const [here, setHere] = useState(false)
  useEffect(() => {
    const soon = setTimeout(() => setHere(true), arriving)
    return () => clearTimeout(soon)
  }, [])
  return (
    <div class={`notice turn ${above ? 'atop' : 'afoot'} ${here ? '' : 'arrives'}`} inert={!here}>
      <p>{askedYou(nameOf(one.by))}</p><button aria-haspopup="dialog" onClick={() => open(`turn/${one.id}/take`)}>{asks.takeOver}</button>
    </div>
  )
}

// On Today it's above the tabs. What stays takes its room from what scrolls, so no button moves, and what passes lies over it.
export const Messages = () => (
  <div class="messages">
    {passes.value && <Fleeting key={passes.value.is === 'receipt' ? `${passes.value.one.id} ${passes.value.one.did} ${!!passes.value.one.removed}` : passes.value.made} what={passes.value} />}
    {staying.value && <Lasting what={staying.value} />}
    <Asked />
  </div>
)

// Everywhere else only what somebody just did shows, and what's wrong. On a sheet it's what came from another one above it:
// `since` that covered this one.
export function PassingMessages({ since = 0 }: { since?: number }) {
  const [brief, what] = [passes.value, staying.value]
  const new_ = brief && brief.made > since ? brief : undefined
  const grave = what && (what.is === 'refusal' ? refusal.value!.made > since : what.is === 'trouble' && what.one.grave && !since) ? what : undefined
  if (!new_ && !grave) return null
  return <div class="messages over-page">{new_ ? <Fleeting key={new_.made} what={new_} /> : <Lasting what={grave!} />}</div>
}
