// Who is in, each with their flower, and when they had Clover open
import { useEffect } from 'preact/hooks'
import type { Person } from '../../core/index.ts'
import { local, me, now } from '../../state.ts'
import { Flower } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { Card, Main, Row } from '../../ui/kit.tsx'
import { offline, pages, people as words, untilSay } from '../../words/settings.ts'
import { lookWhoAsks } from '../join/asking.ts'
import { reached } from '../room/reading.ts'
import { askBegan, helpers, parents, phonesOf, seen, without } from './who.ts'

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
  return <Row name={name || words.someone} note={small.join('. ')} sign={<span data-flower={colour}><Flower shape={shape} size={28} /></span>} onClick={() => open(`settings/person/${number}`)} />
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
    <Sheet page title={pages.people} kind="settings" foot={foot}>
      {!reached.value && <p class="note">{words.away}</p>}
      <Card title={words.parents}>{parents.value.map((one) => <One key={one.id} {...one} />)}</Card>
      {helpers.value.length > 0 && <Card title={words.helpers}>{helpers.value.map((one) => <One key={one.id} {...one} />)}</Card>}
      {rest.length > 0 && <Card title={words.noPhone}>{rest.map((one) => <One key={one.id} {...one} />)}</Card>}
    </Sheet>
  )
}
