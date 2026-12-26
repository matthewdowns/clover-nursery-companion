// The two small questions about a feed: how it went, the first time, and how much it was
import { Main } from '../ui/kit.tsx'
import { useState } from 'preact/hooks'
import { nameInView, several, whose } from '../children.ts'
import { readVolume } from '../core/index.ts'
import { child, clover, family, local, log, now } from '../state.ts'
import { Lately, Pad, useTyped } from '../ui/pad.tsx'
import { shut } from '../ui/route.ts'
import { Sheet } from '../ui/sheet.tsx'
import { forOne } from '../words/children.ts'
import { amount, kindWords, lower } from '../words/entries.ts'
import { amountAsk, feedAsk } from '../words/feed.ts'
import { when } from '../words/time.ts'
import { setTyped } from './log.tsx'
import { feed, setAmount } from './today/acts.ts'

const ways = ['left', 'right', 'bottle', 'tube'] as const
let typedBefore = ''
export const typedFrom = (is: string) => { typedBefore = is } // What the form says so far
export const mostIn = { oz: 12, ml: 360 } // One bottle. More than that is a point that was left out.

export const FirstFeed = () => (
  <Sheet title={feedAsk.how(nameInView.value)}>
    <div class="ways">
      {ways.map((how) => <button class="wide" key={how} onClick={() => { void feed(how); shut() }}>{feedAsk[how]}</button>)}
    </div>
  </Sheet>
)

// The amounts used lately, the latest first
function lately(): { ml: number; words: string }[] {
  const all = new Map<string, number>()
  for (const one of [...log.value.feeds].reverse()) {
    if (one.kind === 'breast' || one.d.ml === undefined) continue
    const words = amount(one.d.ml, local.value)
    if (!all.has(words)) all.set(words, one.d.ml)
    if (all.size === 3) break
  }
  return [...all].map(([words, ml]) => ({ ml, words })).sort((a, b) => a.ml - b.ml)
}

// `id` is the feed it's for. Without one, it makes a new feed.
export function Amount({ id }: { id: string }) {
  const units = clover.units.value
  const forForm = id === 'new' // It goes back to the form that asked.
  const entry = id && !forForm ? clover.entries.value.get(id)?.entry : undefined
  const [was] = useState(entry)
  const kind = entry?.kind === 'bottle' || entry?.kind === 'tube' ? entry.kind : family.value.feeds === 'tube' ? 'tube' : 'bottle'
  const ounces = units.volume === 'oz'
  const [typed, press] = useTyped(ounces ? /^\d{0,3}(\.\d{0,2})?$/ : /^\d{0,3}(\.\d?)?$/)
  const read = typed ? readVolume(typed, units) : undefined
  const over = kind === 'bottle' && Number(typed) > mostIn[units.volume]
  const ml = read && 'value' in read && !over ? read.value : undefined
  const before = lately()

  const save = (much: number) => {
    if (forForm) setTyped(much)
    else void (id ? setAmount(id, much, was) : feed(kind, false, much))
    shut()
  }

  const what = lower(kindWords(kind))
  const why = read && 'why' in read && read.why
  const wrong = over ? amountAsk.most[units.volume] : why === 'too big' ? amountAsk.tooHigh(what) : why === 'too fine' ? amountAsk.tooFine : ''
  const is = entry?.kind === 'bottle' || entry?.kind === 'tube' ? amount(entry.d.ml, local.value).split(' ')[0] : forForm ? typedBefore : ''
  return (
    <Sheet
      title={entry ? forOne(amountAsk.fix(when(entry.at, now.value, local.value), what), whose(entry)) : amountAsk[kind](nameInView.value || child.value?.name, several.value)}
      foot={wrong ? <p class="wide" role="alert">{wrong}</p>
        : <Main lacks={ml === undefined && amountAsk.first} onClick={() => save(ml!)}>{(forForm ? amountAsk.set : amountAsk.save)(ml === undefined ? '' : amount(ml, local.value))}</Main>}
    >
      <p class="typed" aria-live="polite">{typed || <span class="none">{is || '0'}</span>} <small>{units.volume}</small></p>
      <Lately typed={typed} title={amountAsk.lately}>
        {before.map((one) => <button key={one.words} onClick={() => save(one.ml)}>{(forForm ? amountAsk.set : entry ? amountAsk.save : amountAsk.log)(one.words)}</button>)}
      </Lately>
      <Pad press={press} point />
    </Sheet>
  )
}
