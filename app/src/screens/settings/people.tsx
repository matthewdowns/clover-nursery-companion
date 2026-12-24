// Who is in, each with their flower. It's lit while they have Clover open.
import { useEffect } from 'preact/hooks'
import type { Person } from '../../core/index.ts'
import { local, me, now } from '../../state.ts'
import { Lamp } from '../../ui/flowers.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { Main } from '../../ui/kit.tsx'
import { keyWords, offline, pages, people as words, together, untilSay } from '../../words/settings.ts'
import { lookWhoAsks } from '../join/asking.ts'
import { reached } from '../room/reading.ts'
import { isBegun } from './keys.tsx'
import { Line } from './line.tsx'
import { askBegan, helpers, isHere, keys, parents, phonesOf, seen, without } from './who.ts'

const often = 30_000 // Milliseconds

function One({ number, name, colour, shape }: Person) {
  const all = phonesOf(number)
  const [latest] = all
  const helps = latest?.role === 'helper' && !latest.ended
  const isMe = number === me.value
  const small = [
    isMe ? words.mine(all.length) : latest && reached.value ? (latest.waiting ? (latest.ended ? words.codeOver : words.unused) : seen(latest)) : '',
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
    askBegan()
    const again = setInterval(lookWhoAsks, often)
    return () => clearInterval(again)
  }, [])
  const rest = without.value
  const foot = (
    <>
      <Main lacks={!reached.value && offline} onClick={() => open('join')}>{words.letIn}</Main>
      <Main as="quiet" lacks={!reached.value && offline} onClick={() => open('join/helper')}>{words.code}</Main>
    </>
  )
  return (
    <Sheet title={pages.people} kind="settings" foot={foot}>
      <p class="aside">{reached.value ? words.tap : words.away}</p>
      <section>{parents.value.map((one) => <One key={one.id} {...one} />)}</section>
      {helpers.value.length > 0 && <section><h3>{words.helpers}</h3>{helpers.value.map((one) => <One key={one.id} {...one} />)}</section>}
      {rest.length > 0 && <section><h3>{words.noPhone}</h3>{rest.map((one) => <One key={one.id} {...one} />)}</section>}
      <section>
        <Line name={keyWords.title} note={keyWords.such} onClick={() => open('settings/key')}>{together(keys.value.filter((one) => !isBegun(one)).map((one) => one.name)) || keyWords.nothing}</Line>
      </section>
    </Sheet>
  )
}
