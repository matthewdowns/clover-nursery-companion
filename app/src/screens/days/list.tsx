// What was written down that day, the newest first. Sleep stands as a band as high as it was long, so the time awake
// between two of them reads as one piece.
import { isFeed, type Entry } from '../../core/index.ts'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { endOf, joined, type Feed } from '../../day/log.ts'
import { clamp } from '../../look/day.ts'
import { clover, local, now, shapeOf } from '../../state.ts'
import { Flower } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { inList, milkWords, sameFeed, saveWords, tied } from '../../words/days.ts'
import { upper } from '../../words/entries.ts'
import { clockTime } from '../../words/time.ts'
import { itemOf, whoOf } from './day.ts'
import { sentencesOf } from './find.ts'
import { isHere, lit, logOn, stuck } from './model.ts'

const groups: Partial<Record<Entry['kind'], string>> = { breast: 'fed', bottle: 'fed', tube: 'fed', sleep: 'slept', diaper: 'changed', note: 'noted', first: 'noted first' }

// `sameMilk` says that all of the day's bottles held the same. Then it isn't worth a word on each.
function Line({ one, sameMilk, part, led }: { one: Entry; sameMilk: boolean; part: boolean; led: boolean }) {
  const [words, more] = inList(one, now.value, local.value, itemOf(one))
  const quiet = [part && sameFeed, sameMilk && isFeed(one.kind) ? '' : more, whoOf(one), saveWords(clover.entries.value.get(one.id)?.save)].flatMap((part) => part || [])
  const said = sentencesOf(one).map((text) => <q key={text} class={text.length > 120 ? 'long' : ''}>{text}</q>)
  const loud = one.kind === 'note' || one.kind === 'first'
  const hours = one.kind === 'sleep' ? (Math.min(endOf(one), now.value) - one.at) / 3600 : 0
  const line = useRef<HTMLLIElement>(null)
  useLayoutEffect(() => {
    if (!led) return
    line.current!.scrollIntoView({ block: 'center' })
    const timer = setTimeout(() => { lit.value = undefined }, 1600)
    return () => clearTimeout(timer)
  }, [led])
  return (
    <li ref={line} class={`${groups[one.kind] ?? 'other'} ${led ? 'lit' : ''}`} style={{ '--long': clamp(hours, 0, 6).toFixed(2) }}>
      <button onClick={() => open(`entry/${one.id}`)}>
        <time>{one.kind === 'first' && one.d.timeUnknown ? '' : clockTime(one.at, local.value)}</time>
        <i>{one.kind === 'first' && <Flower shape={shapeOf(one.by)} size={16} />}</i>
        <span>
          {words && <b>{tied(words)}</b>}
          {loud && said}
          {quiet.map((part, i) => <small key={part}>{loud && !i ? upper(part) : part}</small>)}
          {!loud && said}
        </span>
      </button>
    </li>
  )
}

export function List({ n }: { n: number }) {
  const { feeds, sleeps, diapers, others } = logOn(n).log
  const all: Entry[] = [...feeds, ...sleeps, ...diapers, ...others]
  const sameMilk = new Set(feeds.map(milkWords).filter(Boolean)).size < 2
  const parts = joined(feeds)
  // The search can lead here before the rest of the day has come.
  const led = isHere(n) || stuck.value ? lit.value?.id : undefined
  return <ol class="log">{all.sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1)).map((one) => <Line key={one.id} one={one} sameMilk={sameMilk} part={parts.has(one as Feed)} led={one.id === led} />)}</ol>
}
