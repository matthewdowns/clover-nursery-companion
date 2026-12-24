// What was written down that day, the newest first. Sleep stands as a band as high as it was long, so the time awake
// between two of them reads as one piece.
import type { Entry } from '../../core/index.ts'
import { Fragment } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { endOf, isTheirs, joined, type Feed } from '../../day/log.ts'
import { clamp } from '../../look/day.ts'
import { clover, local, me, nameOf, now, shapeOf } from '../../state.ts'
import { Flower, Icon } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { together } from '../../words/children.ts'
import { countedWith, halfName, inList, isAfterMidnight, saveWords, sentWords, tied } from '../../words/days.ts'
import { upper } from '../../words/entries.ts'
import { clockTime } from '../../words/time.ts'
import { others } from '../us/who.ts'
import { bothOf, isSent, itemOf, sentOn, whoOf } from './day.ts'
import { sentencesOf } from './find.ts'
import { isHere, lit, logOn, stuck } from './model.ts'

const groups: Partial<Record<Entry['kind'], string>> = { breast: 'fed', bottle: 'fed', tube: 'fed', sleep: 'slept', diaper: 'changed', note: 'noted', first: 'noted first' }

const namesOfOthers = () => together(others.value.map(({ name }) => name))

// `whole` are the feeds that this one is counted with, if it isn't the first of them.
function Line({ one, whole, led }: { one: Entry; whole: readonly Feed[] | undefined; led: boolean }) {
  const wasSent = isSent(one)
  const [words, more] = wasSent ? sentWords(one, isTheirs(one, me.value) ? nameOf(one.by) : '', namesOfOthers(), local.value) : inList(one, now.value, local.value, itemOf(one))
  const quiet = [
    more, bothOf(one), whole && countedWith(one as Feed, whole, local.value), !wasSent && whoOf(one), saveWords(clover.entries.value.get(one.id)?.save),
  ].flatMap((part) => part || [])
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
      <button onClick={() => open(`${wasSent ? one.kind : 'entry'}/${one.id}`)}>
        <time>{one.kind === 'first' && one.d.timeUnknown ? '' : clockTime(one.at, local.value)}</time>
        <i>{one.kind === 'first' && <Flower shape={shapeOf(one.by)} size={16} />}</i>
        <span>
          {words && <b>{tied(words)}</b>}
          {loud && said}
          {quiet.map((part, i) => <small key={part}>{tied(loud && !i ? upper(part) : part)}</small>)}
          {!loud && said}
        </span>
        <Icon name="later" size={16} width={2.4} />
      </button>
    </li>
  )
}

export function List({ n }: { n: number }) {
  const { day, log: { feeds, sleeps, diapers, others: more } } = logOn(n)
  const all: Entry[] = [...feeds, ...sleeps, ...diapers, ...more, ...sentOn(n)].sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1))
  const parts = joined(feeds)
  // From the first of them up to the next one that counts by itself
  const whole = (one: Entry) => {
    if (!parts.has(one as Feed)) return undefined
    const from = feeds.findLastIndex((other, i) => !parts.has(other) && i < feeds.indexOf(one as Feed))
    const to = feeds.findIndex((other, i) => i > from && !parts.has(other))
    return feeds.slice(from, to < 0 ? undefined : to)
  }
  const late = all.findIndex((one) => !isAfterMidnight(one.at, day, local.value)) // From there on, it's before midnight.
  // The search can lead here before the rest of the day has come.
  const led = isHere(n) || stuck.value ? lit.value?.id : undefined
  const lines = (some: Entry[]) => some.length > 0 && <ol class="log">{some.map((one) => <Line key={one.id} one={one} whole={whole(one)} led={one.id === led} />)}</ol>
  if (!late) return lines(all)
  const halves = late < 0 ? [all] : [all.slice(0, late), all.slice(late)]
  return <>{all.length > 0 && halves.map((some, i) => <Fragment key={i}><h3 class="midnight">{halfName(!i, day, local.value)}</h3>{lines(some)}</Fragment>)}</>
}
