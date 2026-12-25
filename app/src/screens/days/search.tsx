// Flicking through the diary: what was written down by hand, newest first, and one tap from any line to its day.
import { batch, computed, signal } from '@preact/signals'
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks'
import { nameOfChild, numberInView, several, turnTo, whose } from '../../children.ts'
import { ApiError, childrenOf, type Entry, type Kind } from '../../core/index.ts'
import { lettersOf } from '../../day/letters.ts'
import { isDaily, isFamilys, isOfDays, isTheirs } from '../../day/log.ts'
import { clover, items, local, me, now, personAt } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { goBeyond, open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { everything, findAll, findElsewhere, findEmpty, findHint, findNothing, findOffline, found as foundWords, kindChips, letterTo, monthName, moreLike, search, show } from '../../words/days.ts'
import { lower } from '../../words/entries.ts'
import { gone } from '../../words/entry.ts'
import { letterRow } from '../../words/us.ts'
import { dateOf } from './calendar.ts'
import { EntryRow, isSent, saysOf } from '../today/row.tsx'
import { itemOf, whoIn, whoOf } from './day.ts'
import { marked, matches, sentencesOf, wordsIn } from './find.ts'
import { dayNumber, lit } from './model.ts'

const typed = signal('')
const chip = signal<string | undefined>(undefined) // A kind, or the id of one that the family added
const words = computed(() => wordsIn(typed.value))
const found = signal<ReadonlyMap<string, Entry>>(new Map()) // What Clover answered, for what isn't in the phone's own list
const next = signal<string | number | undefined>(undefined)
const offline = signal(false)
const some = 60
const shown = signal(some)
const unfolded = signal<ReadonlySet<string>>(new Set())
let down = 0 // How far the list was scrolled

const fresh = () => {
  shown.value = some
  unfolded.value = new Set()
  down = 0
}
export function startSearch() {
  batch(() => {
    typed.value = ''
    chip.value = undefined
    fresh()
  })
  open('search')
}

const chipOf = (one: Entry) => (one.kind === 'custom' ? one.d.what : one.kind)
// They have a page of their own. The rest leads to its day.
type Paper = Entry<'letter' | 'photo'>
const isPaper = (one: Entry): one is Paper => one.kind === 'letter' || one.kind === 'photo'
const known = computed(() => {
  const all = new Map(found.value)
  for (const { entry } of clover.entries.value.values()) all.set(entry.id, entry)
  const there = [...all.values()].filter((one) => !one.removed)
  // One that waits is folded. What's in somebody else's can't be found before it opens.
  const { folded, read } = lettersOf(there, personAt(me.value), now.peek())
  const letters = [...read, ...folded.map((one) => (isTheirs(one, me.value) ? { ...one, d: { ...one.d, text: undefined } } : one))] as Entry[]
  return [...there.filter((one) => isSent(one) || one.kind === 'photo' || (several.value ? isOfDays(one) : isDaily(one, numberInView.value))), ...letters].sort((a, b) => b.at - a.at)
})
const chips = computed(() => {
  const used = new Set(known.value.map(chipOf))
  return [...Object.entries(kindChips), ...items.value.map(({ id, name }) => [id, name] as const)].filter(([id]) => used.has(id))
})
const say = (one: Entry): { title: string; small: string } => {
  const { title, small } = saysOf(one)
  if (one.kind === 'letter') return { title: letterTo(one.d.to), small: [small, one.d.opens && one.d.opens > now.peek() ? lower(letterRow(one, true, '', now.peek(), local.value).small!) : ''].filter(Boolean).join(', ') }
  return { title, small }
}
// With nothing typed and nothing picked, these are the pages that someone wrote in. What the night needed isn't among them.
const written = new Set<Kind>(['first', 'visit', 'letter'])
const results = computed(() => known.value.filter((one) =>
  (chip.value ? chipOf(one) === chip.value : words.value.length || one.note || written.has(one.kind) || ((one.kind === 'heart' || one.kind === 'photo') && one.d.text))
  && matches(one, words.value, itemOf(one)?.name, [whoOf(one) && whoIn(one), isSent(one) || isPaper(one) ? say(one).title : ''].join(' '), whose(one))))

// A daily vitamin would fill pages. What's written in the same words more than three times stands only once in each month.
const lines = computed(() => {
  const times = new Map<string, number>()
  const all = results.value.map((one) => {
    const month = monthName(one.at, now.peek(), local.value)
    const said = say(one)
    const key = sentencesOf(one).length || isPaper(one) ? one.id : [month, whose(one), said.title].join('\n')
    times.set(key, (times.get(key) ?? 0) + 1)
    return { one, month, said, key }
  })
  const seen = new Set<string>()
  return all.flatMap((line) => {
    const more = unfolded.value.has(line.key) || times.get(line.key)! < 4 ? 0 : times.get(line.key)! - 1
    if (more && seen.has(line.key)) return []
    seen.add(line.key)
    return [{ ...line, more }]
  })
})

// Clover's whole log, a page at a time. It looks for one word, and the rest is sorted out here.
async function ask(before?: string | number) {
  const [text, which] = [words.value.toSorted((a, b) => b.length - a.length)[0], chip.value]
  const kind = which && (which in kindChips ? which as Kind : 'custom')
  if (!text && !kind) return
  try {
    const page = await clover.api.entries({ limit: 60, ...(text && { text }), ...(kind && { kind }), ...(before && { before }) })
    if (which !== chip.value) return
    batch(() => {
      found.value = new Map([...found.value, ...page.entries.map((one) => [one.id, one] as const)])
      next.value = page.next ?? undefined
      offline.value = false
    })
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    offline.value = true
  }
}

const Marked = ({ text }: { text: string }) => <>{marked(text, words.value).map(({ text: part, hit }, i) => (hit ? <mark key={i}>{part}</mark> : part))}</>

type Written = (typeof lines.value)[number]
function Found({ line: { one, said, key, more } }: { line: Written }) {
  const go = () => {
    if (isPaper(one)) return open(`${one.kind}/${one.id}`)
    if (several.value && !isFamilys(one) && !childrenOf(one).includes(numberInView.value)) turnTo(childrenOf(one)[0]!)
    lit.value = { id: one.id, day: dayNumber(one.at) }
    goBeyond(dateOf(dayNumber(one.at)))
  }
  const unfold = (e: MouseEvent) => {
    (e.currentTarget as HTMLElement).closest('li')!.previousElementSibling!.querySelector('button')!.focus({ preventScroll: true })
    unfolded.value = new Set(unfolded.value).add(key)
  }
  // With twins it says whose it is.
  const about = several.value && !isFamilys(one) && childrenOf(one).length === 1 ? nameOfChild(childrenOf(one)[0]!) : ''
  return (
    <>
      <EntryRow one={one} says={{ title: said.title, small: [said.small, about && `for ${about}`].filter(Boolean).join(', ') }} said={sentencesOf(one)} mark={(text) => <Marked text={text} />} onClick={go} />
      {!!more && <li><button class="same" onClick={unfold}>{moreLike(more)}</button></li>}
    </>
  )
}

export function Search() {
  const box = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLElement>(null)
  const all = lines.value
  const months = new Map<string, Written[]>()
  for (const line of all.slice(0, shown.value)) months.set(line.month, [...(months.get(line.month) ?? []), line])
  useEffect(() => void clover.loadKinds(...Object.keys(kindChips) as Kind[], 'custom'), [])
  useEffect(() => {
    next.value = undefined
    const timer = setTimeout(() => void ask(), 220)
    return () => clearTimeout(timer)
  }, [words.value.join(' '), chip.value])
  useLayoutEffect(() => {
    const list = box.current!.parentElement!
    list.scrollTop = down
    const keep = () => { down = list.scrollTop }
    list.addEventListener('scroll', keep, { passive: true })
    return () => list.removeEventListener('scroll', keep)
  }, [])
  useEffect(() => {
    const reached = new IntersectionObserver(([one]) => {
      if (!one!.isIntersecting) return
      if (shown.value < all.length) shown.value += some
      else if (next.value) void ask(next.value)
    }, { root: box.current!.parentElement!, rootMargin: '600px' })
    reached.observe(end.current!)
    return () => reached.disconnect()
  }, [next.value, shown.value, all.length])
  const top = () => { box.current!.parentElement!.scrollTop = 0 }
  return (
    <Sheet
      page title={search} kind="search"
      tools={(
        <>
          <label class="find">
            <Icon name="search" size={22} />
            <input
              type="search" aria-label={search} placeholder={findHint} value={typed.value} autofocus={matchMedia('(hover: hover)').matches} autoComplete="off" enterKeyHint="search" maxLength={60}
              onInput={(e) => { typed.value = e.currentTarget.value; fresh(); top() }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
            />
          </label>
          {chips.value.length > 1 && (
            <label class="which-kind">
              <span>{show}</span>
              <select value={chip.value ?? ''} onChange={(e) => { chip.value = e.currentTarget.value || undefined; fresh(); top() }}>
                <option value="">{everything}</option>
                {chips.value.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
          )}
        </>
      )}
    >
      <div class="diary" ref={box}>
        {[...months].map(([month, some]) => <section key={month}><h3>{month}</h3><ul class="entries">{some.map((line) => <Found key={line.one.id} line={line} />)}</ul></section>)}
        {!all.length && (
          <div class="none">
            <p class="aside">{words.value.length ? findNothing(chips.value.find(([id]) => id === chip.value)?.[1]) : findEmpty}</p>
            {words.value.length > 0 && chip.value && <button class="wide" onClick={() => { chip.value = undefined; fresh() }}>{findAll}</button>}
          </div>
        )}
        {words.value.length > 0 && all.length <= shown.value && <p class="aside">{findElsewhere}</p>}
        {offline.value && <p class="aside">{findOffline}</p>}
        <i ref={end} />
      </div>
      {all.length <= shown.value && <button class="quiet" onClick={() => open('removed')}>{gone.title}</button>}
      <p class="unseen" role="status">{(words.value.length > 0 || chip.value) && foundWords(results.value.length)}</p>
    </Sheet>
  )
}
