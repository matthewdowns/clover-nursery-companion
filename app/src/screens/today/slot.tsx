// One place between the picture and the buttons, for one thing at a time: a question, what was just saved with its
// quick fixes, what's wrong, or a note.
import { computed, signal } from '@preact/signals'
import type { ComponentChildren } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { nameInView, numberInView, several, shelved, shelves, twoRows, whose } from '../../children.ts'
import { isFeed, maybeForgotten, type Entry, type Kind, type Side } from '../../core/index.ts'
import { otherSide, sideOf } from '../../day/log.ts'
import { canChange, clover, feeding, items, local, may, nameOf, now } from '../../state.ts'
import { Icon, type IconName } from '../../ui/icons.tsx'
import { go, open, place } from '../../ui/route.ts'
import { forOne } from '../../words/children.ts'
import { lower } from '../../words/entries.ts'
import { asks, atTheDoor, goingOn, onSide, sameQuestion, sideQuestion, stillQuestion, switchTo } from '../../words/slot.ts'
import type { FixAct } from '../../words/receipt.ts'
import { when } from '../../words/time.ts'
import { comingBack, notSaved, wrong, type Remedy, type Trouble } from '../../words/trouble.ts'
import { answer, answered, asking, feed, fix, isNew, receipt, receiptEntry, receiptWords, refusal, sameOne, stop, switchSide } from './acts.ts'
import { asking as waiting } from '../join/asking.ts'
import { note, opened, type Note } from './notes.ts'

type Shown =
  | { is: 'refusal'; words: string; fine?: boolean | undefined }
  | { is: 'side' }
  | { is: 'receipt' }
  | { is: 'trouble'; one: Trouble }
  | { is: 'door'; name: string }
  | { is: 'same'; theirs: Entry }
  | { is: 'still'; one: Entry }
  | { is: 'going'; all: readonly Entry[]; fed?: { one: Entry; side: Side } | undefined }
  | { is: 'note'; one: Note }

const icons: Partial<Record<Kind, IconName>> = { pump: 'pump', bath: 'bath', tummy: 'tummy' }

const younger = (made: number, seconds: number) => performance.now() - made < seconds * 1000
// What was just saved gives way to something else after a while, but not while someone is at it with the keyboard or a mouse.
const isAt = () => !!document.querySelector(`[data-own]:is(:has(:focus-visible)${matchMedia('(hover: hover)').matches ? ', :hover' : ''})`)
const stays = (one: { made: number }) => younger(one.made, 10) || isAt()
// Whose it is, as long as that isn't clear by itself
const itsName = () => (several.value ? nameInView.value : '')
const unanswered = (id: string) => (answered.value.get(id) ?? 0) < now.value
const twice = (theirs: Entry) => sameQuestion(theirs, nameOf(theirs.by), local.value, items.value.find(({ id }) => theirs.kind === 'custom' && id === theirs.d.what)?.name, whose(theirs))

function troubleWith(waiting: number): Trouble | undefined {
  const held = clover.held.value[0]
  const job = clover.restorer.state.value
  const seen = held && clover.entries.value.get(held.id)
  if (held) return notSaved(held, seen, nameOf(held.held?.entry?.editedBy ?? held.held?.entry?.by), seen && whose(seen.entry), seen && when(seen.entry.at, now.value, local.value))
  return wrong(clover.state.value, clover.storage.value, now.value, local.value, waiting) ?? (job && job.state !== 'over' ? comingBack(job.state) : undefined)
}

// Feeds and sleeps have places of their own on Today. A pump or a walk has its End here.
const timers = computed(() => clover.running.value.map((one) => one.entry).filter((one) => one.kind !== 'sleep' && !isFeed(one.kind)))

export const shown = computed((): Shown | undefined => {
  void now.value
  if (refusal.value && younger(refusal.value.made, 20)) return { is: 'refusal', words: refusal.value.words, fine: refusal.value.fine }
  if (asking.value?.of === numberInView.value) return { is: 'side' }
  const mine = receipt.value
  // The other parent wrote it down already. That can't wait until the phone is back in a pocket.
  const theirs = mine && !mine.removed && unanswered(mine.id) ? clover.alike(mine.id)[0] : undefined
  if (theirs) return { is: 'same', theirs }
  // One of its buttons did nothing in the end. The line can't say that, so what's wrong comes at once.
  const no = clover.held.value[0]
  const refused = no && no.change.op !== 'create' && (no.id === mine?.id || no.id === mine?.slept)
  if (mine && !refused && (isNew.value ? stays(mine) : isAt())) return { is: 'receipt' }

  const trouble = troubleWith(clover.waiting.value)
  if (trouble?.grave) return { is: 'trouble', one: trouble }

  // Someone stands there with a phone in their hand, and their request lasts ten minutes.
  const [door] = waiting.value
  if (door && place.value.over.length === 0) return { is: 'door', name: door.name }

  const long = clover.running.value.map((one) => one.entry).find((one) => maybeForgotten(one, now.value) && canChange(one) && unanswered(one.id))
  if (long) return { is: 'still', one: long }

  const going = timers.value
  // Where the key on a shelf only stops the feed, changing sides comes here.
  const fed = shelves.value.length > 1 && !twoRows.value ? feeding.value : undefined
  const side = fed && canChange(fed) ? sideOf(fed) : undefined
  if ((going.length || side) && !(mine && younger(mine.made, 20))) return { is: 'going', all: going, fed: side && { one: fed!, side } }

  if (mine && (isNew.value || !(trouble || note.value))) return { is: 'receipt' }
  if (trouble) return { is: 'trouble', one: trouble }
  return note.value && { is: 'note', one: note.value }
})
// What comes up without a tap, or in place of what was tapped, is said once by a screen reader. How many entries wait and how
// long something has been on aren't part of it, or it would be said again and again.
export const asked = computed(() => {
  const what = shown.value
  switch (what?.is) {
    case 'side': return sideQuestion(itsName())
    case 'door': return atTheDoor(what.name)
    case 'same': return twice(what.theirs)
    case 'still': return stillQuestion(what.one, Infinity, whose(what.one))
    case 'note': return /^(turn|taken):/.test(what.one.id) ? what.one.words : '' // The other parent waits for it.
    default: return ''
  }
})
export const troubled = computed(() => troubleWith(clover.storage.value === 'kept' ? 0 : clover.waiting.value)?.words)

// As the app opens, it takes a moment until it's known what there is to say. The picture doesn't fill that place before.
const opening = signal(true)
setTimeout(() => { opening.value = false }, 900)
export const empty = computed(() => !opening.value && !shown.value)

// Away from Today, only what someone just did shows, above the tabs and for a while.
const passing = computed(() => {
  const what = shown.value
  const now = what?.is === 'refusal' || what?.is === 'side' || (what?.is === 'trouble' && what.one.grave) || (what?.is === 'receipt' && stays(receipt.value!))
  return now ? what : undefined
})
// On a sheet, only what came from another one above it: `since` that covered this one.
export function Passing({ since = 0 }: { since?: number }) {
  const what = passing.value
  const made = what?.is === 'receipt' ? receipt.value!.made : what?.is === 'refusal' ? refusal.value!.made : since ? 0 : Infinity
  return what && made > since ? <div class="slot passing"><Row what={what} /></div> : null
}

// These lead to where only a parent can go.
const parents: readonly Remedy[] = ['data', 'settings', 'us']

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

// The buttons stay where they are, so what was just written down can reach up over the words of the picture, and on a
// small phone the words down to it. The lines that it would cut through aren't shown as long as it's there.
const topOf = (one: HTMLElement): number => one.offsetTop + (one.offsetParent ? topOf(one.offsetParent as HTMLElement) : 0)
function keepWhole(slot: HTMLElement) {
  const [what, picture] = [slot.firstElementChild as HTMLElement | null, slot.previousElementSibling as HTMLElement | null]
  const words = picture?.querySelector<HTMLElement>('.words')
  if (!words) return
  // In Bloom it stands 7 px higher, and in the flower the words are centered on its middle.
  const bloom = document.documentElement.dataset.look === 'bloom'
  const up = bloom && !slot.parentElement!.classList.contains('plain') ? words.offsetHeight / 2 : 0
  const over = what && slot.offsetLeft < picture!.offsetLeft + picture!.offsetWidth // On its side, a phone can have it beside the picture.
  const ends = over ? topOf(slot) - Math.max(0, what.offsetHeight - slot.offsetHeight) - (bloom ? 7 : 0) + 2 : Infinity
  const cut = (line: HTMLElement | null) => !!line && topOf(line) - up + line.offsetHeight > ends
  // The words before a time say nothing without it.
  const time = cut(words.querySelector<HTMLElement>('.big'))
  for (const line of words.querySelectorAll<HTMLElement>('.lead, .big, .detail, .more')) line.style.opacity = time || cut(line) ? '0' : ''
}

// `children` is what a look puts here when there's nothing to say. Where each child has a place for their own receipt,
// it's `apart`.
export function Slot({ children, apart = false }: { children?: ComponentChildren; apart?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const pressed = useRef(false)
  const what = apart && shown.value?.is === 'receipt' ? undefined : shown.value
  const mine = receipt.value
  // A button that says more after a tap stays under the finger.
  const key = what?.is === 'receipt' ? `${mine?.id} ${mine?.did}${mine?.removed ? ' removed' : ''}` : what?.is
  // A button that was pressed may leave with its row, so the one that takes its place gets the focus.
  useLayoutEffect(() => {
    if (pressed.current && !box.current!.contains(document.activeElement)) box.current!.querySelector<HTMLElement>('button:last-of-type')?.focus({ preventScroll: true })
    pressed.current = false
  }, [key, mine?.made])
  // In large text the page scrolls, and Safari loses its place there as the words of the picture change. A finger that
  // comes down a moment later would be on the other child's button.
  const at = useRef(0)
  useLayoutEffect(() => {
    const page = box.current!.parentElement!
    const keep = () => {
      at.current = page.scrollTop
      keepWhole(box.current!)
    }
    page.addEventListener('scroll', keep, { passive: true })
    const sized = new ResizeObserver(() => keepWhole(box.current!))
    for (const one of page.querySelectorAll('.words')) sized.observe(one)
    return () => {
      page.removeEventListener('scroll', keep)
      sized.disconnect()
    }
  }, [])
  useLayoutEffect(() => {
    const page = box.current!.parentElement!
    if (page.scrollTop < at.current) page.scrollTop = at.current
    keepWhole(box.current!)
  })
  // The other timers keep their places around the one that ended, or a finger on its way to the next End would meet Resume.
  const ended = receiptEntry.value
  const [above, below] = [true, false].map((first) => (what?.is === 'receipt' && mine?.did === 'stopped' && ended && !isFeed(ended.kind)
    ? timers.value.filter((one) => one.id !== ended.id && (one.at > ended.at || (one.at === ended.at && one.id > ended.id)) === first).map((one) => <Timer key={one.id} one={one} />) : []))
  const besides = above!.length + below!.length > 0
  return (
    <div class="slot" ref={box} onClickCapture={() => { pressed.current = true }}>
      {what ? <>{besides ? <div class="timers">{above}<Receipt key={key} brief />{below}</div> : <Row key={key} what={what} />}{what.is === 'note' && children}</> : children}
    </div>
  )
}

// Behind words that open something
const More = () => <Icon name="later" size={14} width={2.4} />

const isAway = () => clover.state.value.link === 'away'
const waits = (one: Entry) => isAway() && clover.entries.value.get(one.id)?.save === 'waiting'

// This stays for as long as it runs, before the line about Clover. So it has that line's sign when Clover is out of
// reach, and says it when Clover doesn't have this entry yet.
const Going = ({ one, sign, name, long, children }: { one: Entry; sign: IconName; name: string; long: string; children: ComponentChildren }) => (
  <div class="receipt going">
    <Icon name={isAway() ? 'apart' : sign} size={26} />
    <button class="about" aria-haspopup="dialog" onClick={() => open(`entry/${one.id}`)}><b>{name}<More /></b> <small>{long}</small></button>
    {children}
  </div>
)

function Timer({ one }: { one: Entry }) {
  const words = goingOn(one, now.value, items.value.find(({ id }) => one.kind === 'custom' && id === one.d.what)?.name, whose(one), waits(one))
  return <Going one={one} sign={icons[one.kind] ?? 'own'} {...words}><button aria-label={forOne(`${asks.stop} ${lower(words.name)}`, whose(one))} onClick={() => stop(one)}>{asks.stop}</button></Going>
}

// The first of two sentences stands above the other, as in a receipt.
function Told({ words }: { words: string }) {
  const [, first, end, rest = ''] = /^(.+?)([.?]) (.+)$/.exec(words) ?? []
  return first ? <p><b>{first}{end === '?' && end}</b> <small>{/\. /.test(rest) ? rest : rest.replace(/\.$/, '')}</small></p> : <p>{words}</p>
}

function Row({ what }: { what: Shown }) {
  switch (what.is) {
    case 'receipt': return <Receipt />
    case 'refusal': return <div class="receipt"><Icon name={what.fine ? 'check' : 'warning'} size={24} /><Told words={what.words} /></div>
    case 'side': return (
      <div class={shelved.value ? 'receipt fixable asks' : 'receipt asks'} role="group" aria-label={sideQuestion(itsName())}>
        <p><b>{sideQuestion(itsName())}</b></p>
        <button onClick={() => feed('left')}>{asks.left}</button>
        <button onClick={() => feed('right')}>{asks.right}</button>
        {shelved.value && <button onClick={() => feed('bottle')}>{asks.bottle}</button>}
        <button class="round" aria-label={asks.neither} onClick={() => (asking.value = undefined)}><Icon name="close" /></button>
      </div>
    )
    case 'door': return (
      <div class="receipt asks">
        <p>{atTheDoor(what.name)}</p>
        <button onClick={() => open('join')}>{asks.look}</button>
      </div>
    )
    case 'same': return (
      <div class="receipt asks">
        <p>{twice(what.theirs)}</p>
        <button onClick={() => sameOne(what.theirs)}>{asks.same}</button>
        <button onClick={() => answer(receipt.value!.id)}>{asks.both}</button>
      </div>
    )
    case 'still': return (
      <div class="receipt asks">
        <Told words={stillQuestion(what.one, now.value, whose(what.one))} />
        <button onClick={() => answer(what.one.id, now.value + 7200)}>{asks.still}</button>
        <button onClick={() => open(`entry/${what.one.id}`)}>{asks.ended}</button>
      </div>
    )
    case 'going': return (
      <div class="timers">
        {what.fed && (
          <Going one={what.fed.one} sign="switch" {...onSide(what.fed.one, what.fed.side, now.value, itsName(), waits(what.fed.one))}>
            <button onClick={() => switchSide()}>{switchTo(otherSide(what.fed.side))}</button>
          </Going>
        )}
        {what.all.map((one) => <Timer key={one.id} one={one} />)}
      </div>
    )
    case 'trouble': {
      const remedies = what.one.remedies.filter(({ act }) => !may.value || !parents.includes(act))
      return (
        <div class={`receipt ${what.one.grave ? 'trouble' : 'apart'} ${remedies.length > 1 ? 'fixable' : ''}`}>
          <Icon name={what.one.grave ? 'warning' : isAway() ? 'apart' : 'waits'} size={24} />
          <Told words={what.one.words} />
          {remedies.map((one) => <button key={one.act} onClick={() => remedy(one.act, what.one.n)}>{one.name}</button>)}
        </div>
      )
    }
    case 'note': {
      const { words, open: sheet, book, pin } = what.one
      const line = words.length > 52 ? 'line long' : 'line'
      return sheet || book
        ? <button class={line} onClick={() => { opened(what.one); if (sheet) open(sheet); else go('book') }}><span class="most">{pin && <><Icon name="pin" size={17} />{'\u00a0'}</>}{words}{'\u00a0'}<Icon name="later" size={16} width={2.4} /></span></button>
        : <p class={line}><span class="most">{words}</span></p>
    }
  }
}

// The tick is drawn once Clover has it, and until then its place is empty.
const signs = { saved: 'check', waiting: 'waits', notSaved: 'warning' } as const
// Between other timers it's as low as they are, with its last button. Its page has the others.
function Receipt({ brief = false }: { brief?: boolean }) {
  const words = receiptWords.value
  const entry = receiptEntry.value
  if (!words || !entry) return null
  const { title, small, is, full, fixes } = words
  const press = (act: FixAct) => {
    if (act === 'amount') open(entry.kind === 'pump' ? `pump/${entry.id}/left` : `amount/${entry.id}`)
    else if (act === 'change') open(`entry/${entry.id}`)
    else if (act === 'signs') open('signs')
    else void fix(act)
  }
  const [first = '', ...rest] = small.split(' · ')
  // Where it's tight, when it ended is enough.
  const [, from, at = first] = /^(.+ to )(.+)$/.exec(first) ?? []
  const opens = !receipt.value?.removed && canChange(entry)
  const text = <><b>{title}{opens && <More />}</b> <small><span>{from && <span class="began-at">{from}</span>}{at}</span>{rest.map((one) => <span key={one}><i> · </i>{one}</span>)}</small></>
  return (
    <div data-own class={`receipt ${shelved.value && fixes.length > 1 ? 'fixable' : ''} ${full ? 'packed' : ''}`}>
      <Icon name={!receipt.value?.removed && is ? signs[is] : 'none'} size={26} width={2.4} />
      {opens ? <button class="about" aria-haspopup="dialog" onClick={() => open(`entry/${entry.id}`)}>{text}</button> : <p>{text}</p>}
      {(brief ? fixes.slice(-1) : fixes).map((one) => (
        <button key={one.act} data-act={one.act} class={/ /.test(one.name) && (!one.tiny || one.act === 'earlier') ? 'two' : undefined} aria-label={one.label ?? (one.tiny && one.name)} onClick={() => press(one.act)}>
          {one.tiny ? <><span class="full">{one.name}</span><span class="tiny">{one.tiny}</span></> : one.name}
        </button>
      ))}
    </div>
  )
}
