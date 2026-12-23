// The two small questions about a feed: how it went, the first time, and how much it was
import { nameInView, several, whose } from '../children.ts'
import { isFeed, readVolume, showVolume, type Units } from '../core/index.ts'
import { lastMilk } from '../day/log.ts'
import { child, clover, family, log, now } from '../state.ts'
import { Pad, useTyped } from '../ui/pad.tsx'
import { shut } from '../ui/route.ts'
import { Sheet } from '../ui/sheet.tsx'
import { amountAsk, feedAsk } from '../words/feed.ts'
import { feed, setAmount } from './today/acts.ts'

const ways = ['left', 'right', 'bottle', 'tube'] as const

export const FirstFeed = () => (
  <Sheet title={feedAsk.how(nameInView.value)}>
    <div class="ways">
      {ways.map((how) => <button class="wide" key={how} onClick={() => { void feed(how); shut() }}>{feedAsk[how]}</button>)}
    </div>
    <p class="aside">{feedAsk.remembers}</p>
  </Sheet>
)

// The amounts used lately, the latest first
function lately(units: Units): { ml: number; words: string }[] {
  const all = new Map<string, number>()
  for (const one of [...log.value.feeds].reverse()) {
    if (one.kind === 'breast' || one.d.ml === undefined) continue
    const { text } = showVolume(one.d.ml, units)
    if (!all.has(text)) all.set(text, one.d.ml)
    if (all.size === 4) break
  }
  return [...all].map(([words, ml]) => ({ ml, words })).sort((a, b) => a.ml - b.ml)
}

// `id` is the feed it's for. Without one, Done makes a new feed.
export function Amount({ id }: { id: string }) {
  const units = clover.units.value
  const entry = id ? clover.entries.value.get(id)?.entry : undefined
  const kind = entry && isFeed(entry.kind) && entry.kind !== 'breast' ? entry.kind : family.value.feeds === 'tube' ? 'tube' : 'bottle'
  const ounces = units.volume === 'oz'
  const [typed, press] = useTyped(ounces ? /^\d{0,3}(\.\d{0,2})?$/ : /^\d{0,3}(\.\d?)?$/)
  const last = lastMilk(log.value, kind, now.value).ml
  const hint = last === undefined ? '0' : showVolume(last, units).text
  const read = typed ? readVolume(typed, units) : undefined
  const ml = read && 'value' in read ? read.value : undefined

  const save = (amount: number) => {
    void (id ? setAmount(id, amount) : feed(kind, false, amount))
    shut()
  }

  return (
    <Sheet
      title={amountAsk[kind]((entry ? whose(entry) : nameInView.value) || child.value?.name, several.value)}
      foot={<button class="wide chief" disabled={ml === undefined} onClick={() => save(ml!)}>{ml === undefined ? amountAsk.done : amountAsk.save(`${showVolume(ml, units).text} ${units.volume}`)}</button>}
    >
      <p class="typed" aria-live="polite">{typed || <span class="none">{hint}</span>} <small>{units.volume}</small></p>
      {!typed && lately(units).length > 0 && (
        <div class="chips" role="group" aria-label={amountAsk.lately}>
          {lately(units).map((one) => <button key={one.words} onClick={() => save(one.ml)}>{one.words} {units.volume}</button>)}
        </div>
      )}
      <Pad press={press} point />
    </Sheet>
  )
}
