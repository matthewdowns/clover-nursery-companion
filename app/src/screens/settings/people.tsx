// Who is in, each with their flower. It's lit while they have Clover open.
import { useEffect } from 'preact/hooks'
import type { Person } from '../../core/index.ts'
import { local, me, now } from '../../state.ts'
import { Lamp } from '../../ui/flowers.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { keyWords, pages, people as words, seenSay, untilSay } from '../../words/settings.ts'
import { lookWhoAsks } from '../join/asking.ts'
import { reached } from '../room/reading.ts'
import { Line } from './line.tsx'
import { helpers, isHere, keys, parents, phonesOf, without } from './who.ts'

const often = 30_000 // Milliseconds

function One({ number, name, colour, shape }: Person) {
  const all = phonesOf(number)
  const latest = [...all].sort((a, b) => (a.seen ?? Infinity) - (b.seen ?? Infinity))[0]
  const helps = latest?.role === 'helper' && !latest.waiting && !latest.ended
  const isMe = number === me.value
  const small = [
    isMe ? words.mine(all.length) : latest && reached.value ? (latest.waiting ? words.unused : seenSay(latest)) : '',
    helps ? untilSay(latest.ends, now.value, local.value) : all.length > 1 && !isMe ? words.many(all.length) : '',
  ].filter(Boolean)
  return (
    <button class={`someone ${isHere(number) ? 'here' : ''}`} data-flower={colour} onClick={() => open(`settings/person/${number}`)}>
      <Lamp shape={shape} />
      <span><b>{name || words.someone}</b> {small.map((one) => <small key={one}>{one}</small>)}</span>
    </button>
  )
}

export function People() {
  useEffect(() => {
    void lookWhoAsks()
    const again = setInterval(lookWhoAsks, often)
    return () => clearInterval(again)
  }, [])
  const rest = without.value
  const foot = (
    <>
      <button class="wide chief" disabled={!reached.value} onClick={() => open('join')}>{words.letIn}</button>
      <button class="quiet" disabled={!reached.value} onClick={() => open('join/helper')}>{words.code}</button>
    </>
  )
  return (
    <Sheet title={pages.people} kind="settings" foot={foot}>
      {!reached.value && <p class="aside">{words.away}</p>}
      <section>{parents.value.map((one) => <One key={one.id} {...one} />)}</section>
      {helpers.value.length > 0 && <section><h3>{words.helpers}</h3>{helpers.value.map((one) => <One key={one.id} {...one} />)}</section>}
      {rest.length > 0 && <section><h3>{words.noPhone}</h3>{rest.map((one) => <One key={one.id} {...one} />)}</section>}
      <section>
        {keys.value.map((one) => <Line key={one.phone} name={seenSay(one)} onClick={() => open(`settings/key/${one.phone}`)}>{one.name}</Line>)}
        {reached.value && <Line name={keyWords.title} note={keyWords.why} onClick={() => open('settings/key')}><i>{keyWords.things.join(', ')}</i></Line>}
      </section>
    </Sheet>
  )
}
