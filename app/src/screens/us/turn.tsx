// "Your turn": passing the watch with one tap, and taking it
import { computed } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import type { Entry } from '../../core/index.ts'
import { isTheirs, logOf } from '../../day/log.ts'
import { readyOf } from '../../day/us.ts'
import { shelves, whose } from '../../children.ts'
import { children, clover, entries, local, me, nameOf, night, now, personAt } from '../../state.ts'
import { Card, Field, Main, Row } from '../../ui/kit.tsx'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { nameFor } from '../../words/children.ts'
import { when } from '../../words/time.ts'
import { refused } from '../../words/trouble.ts'
import { factsOf, factsReady, heartFor, quoted, sentSmall, sentWords, together, turn as say, us, type Fact } from '../../words/us.ts'
import { takeAway } from '../care/acts.ts'
import { glow, passOn, useHeart, useOnce } from './acts.ts'
import { Missing, useEntry } from './kept.tsx'
import { Us } from './place.tsx'
import { askWho, isHere, others } from './who.ts'

const most = 240

// ---- What there is to know ----

const facts = computed(() => {
  const here = { now: now.value, local: local.value, me: me.value, nameOf }
  const all = shelves.value.length ? shelves.value : children.value // Of an older one there's nothing to hand over but the medicine.
  const babies = all
    .map((one) => ({ name: nameFor(one), facts: factsOf({ ...here, log: logOf(entries.value, one.number) }, night.value) }))
    .filter((one) => one.facts.length)
  return { babies, ready: factsReady(readyOf(entries.value, now.value), now.value, local.value, night.value, whose) }
})

const factRow = ({ name, big, small }: Fact, i: number) => <Row key={i} name={name} note={small} value={big.map(({ n, unit }) => `${n} ${unit}`).join(' ').trim()} />
function Facts() {
  const { babies, ready } = facts.value
  return (
    <>
      {babies.map((one, i) => <Card key={i} title={babies.length > 1 ? one.name : say.known}>{one.facts.map(factRow)}</Card>)}
      {ready.length > 0 && <Card>{ready.map(({ name, big, small }, i) => <Row key={i} name={big.map(({ n }) => n).join(' ')} note={[name, small].filter(Boolean).join(', ')} />)}</Card>}
    </>
  )
}

// ---- The sheet ----

// `turn/ID/take` takes it as it opens.
export function Turn({ id: address }: { id: string }) {
  const [id = '', act] = address.split('/')
  useEffect(() => {
    void clover.loadKinds('milk', 'note')
    const again = setInterval(askWho, 10_000)
    return () => clearInterval(again)
  }, [])
  const { one, gone, looking } = useEntry(id, 'turn')
  if (looking) return null
  if (id && !one) return <Missing title={us.turn} />
  if (!one && !others.value.length) return <Us id="" /> // Nobody to pass it on to
  return one && isTheirs(one, me.value) ? <Taking turn={one} gone={gone} act={act} /> : <Passing id={id || waiting()} />
}

// One that they sent and nobody has answered. A second one beside it would leave open which of them counts.
const waiting = () => entries.value.find((one) => one.kind === 'turn' && !isTheirs(one, me.value) && !one.d.takenAt && now.value - one.at < 86_400)?.id ?? ''

function Passing({ id: known }: { id: string }) {
  const [id, setId] = useState(known)
  const seen = clover.entries.value.get(id)
  const [canceled, cancel] = useState<Entry<'turn'>>() // While the page closes, it doesn't ask again.
  const one = canceled ?? (seen?.entry.kind === 'turn' ? seen.entry : undefined)
  const [words, type] = useState<string>()
  const [wrong, setWrong] = useState('')
  const [late, setLate] = useState(!!known) // Clover had time enough to answer.
  const { once } = useOnce()
  const text = words ?? one?.d.text ?? ''
  const to = together(others.value.map((each) => each.name))
  const { takenAt, takenBy } = one?.d ?? {}
  const { sent, send } = useHeart(others.value)
  const pass = async () => {
    const done = await passOn(text.trim())
    if (!done.ok) return setWrong(refused(done))
    setId(done.id)
    setTimeout(() => setLate(true), 1200)
  }
  const more = one && !takenAt && text.trim() !== (one.d.text ?? '') // Words that haven't left yet
  const here = others.value.some((each) => isHere(each.number))
  const small = wrong || (!one ? say.gets(to, here) : more ? say.unsent : seen?.save !== 'saved' ? sentSmall({ late }, seen?.save, '') : say.waits(to, here))
  const by = nameOf(takenBy) || to
  const { big, small: went } = sent ? sentWords({ ...sent, night: night.value }, clover.entries.value.get(sent.id)?.save, to) : { big: say.taken(by), small: when(takenAt ?? 0, now.value, local.value) }
  return (
    <Sheet
      page title={one ? say.told(to) : say.tell(to)} kind="us"
      foot={!one ? <Main onClick={() => once(pass)}>{say.tell(to)}</Main>
        : takenAt ? (sent ? <Main onClick={shut}>{say.passed}</Main> : <Main onClick={() => void send()}>{heartFor(others.value.map((each) => each.name))}</Main>)
        : <>
          {more ? <Main onClick={() => void clover.edit(id, { d: { text: text.trim() || null } })}>{say.more}</Main> : <Main onClick={shut}>{say.passed}</Main>}
          <button class="quiet" onClick={() => { cancel(one); void takeAway(one); shut() }}>{say.back}</button>
        </>}
    >
      <Card>
        {takenAt || sent ? <div role="status"><p><b>{big}</b></p>{went && <p>{went}</p>}</div>
          : <><Field name={say.words} hint={say.hint} value={text} most={most} long onType={(words) => type(words.replace(/\n/g, ' '))} /><p role="status">{small}</p></>}
      </Card>
    </Sheet>
  )
}

function Taking({ turn, gone, act }: { turn: Entry<'turn'>; gone: boolean; act: string | undefined }) {
  const { text, takenAt, takenBy } = turn.d
  const [took, take] = useState(false)
  const at = when(turn.at, now.value, local.value)
  const gotIt = () => {
    void clover.edit(turn.id, { d: { takenAt: clover.now(), takenBy: me.value } })
    const you = personAt(me.value)
    if (you) void glow([you])
    take(true)
  }
  // On Today the same button leads here.
  useEffect(() => { if (act === 'take' && !takenAt && !gone) gotIt() }, [])
  // What's true now is only worth reading while the watch is being passed on.
  const live = (took || !takenAt) && !gone && now.value - turn.at < 86_400
  const taken = !!takenAt && (takenBy === me.value ? say.took(nameOf(turn.by), when(takenAt, now.value, local.value)) : `${say.taken(nameOf(takenBy))}, ${when(takenAt, now.value, local.value)}`)
  return (
    <Sheet page title={live && !taken ? say.asks(nameOf(turn.by)) : say.from(nameOf(turn.by))} kind="us" foot={live && (taken ? <Main onClick={shut}>{say.passed}</Main> : <Main onClick={gotIt}>{say.gotIt}</Main>)}>
      <Card>
        {text && <p class="lines"><b>{quoted(text)}</b></p>}
        <p>{text ? say.wrote(nameOf(turn.by), at) : say.at(at)}</p>
        <p role="status">{gone ? say.over(nameOf(turn.by)) : taken}</p>
      </Card>
      {live && <Facts />}
    </Sheet>
  )
}
