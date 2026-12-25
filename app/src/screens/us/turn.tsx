// "Your turn": passing the watch with one tap, and taking it
import { computed } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import type { Entry } from '../../core/index.ts'
import { isTheirs, logOf } from '../../day/log.ts'
import { readyOf } from '../../day/us.ts'
import { shelves, whose } from '../../children.ts'
import { children, clover, entries, local, me, nameOf, night, now, personAt } from '../../state.ts'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { nameFor } from '../../words/children.ts'
import { inWords, when } from '../../words/time.ts'
import { refused } from '../../words/trouble.ts'
import { factsOf, factsReady, heartFor, quoted, sentSmall, together, turn as say, us, type Fact } from '../../words/us.ts'
import { takeAway } from '../care/acts.ts'
import { glow, passOn, useGlow, useHeart, useOnce } from './acts.ts'
import { Blossom } from './flowers.tsx'
import { Missing, useEntry } from './kept.tsx'
import { Us } from './place.tsx'
import { OnItsWay, Said, Write } from './said.tsx'
import { Scene } from './scene.tsx'
import { askWho, isHere, others } from './who.ts'

const most = 240

// ---- What there is to know ----

const facts = computed(() => {
  const here = { now: now.value, local: local.value, me: me.value, nameOf }
  const all = shelves.value.length ? shelves.value : children.value // Of an older one there's nothing to hand over but the medicine.
  const babies = all
    .map((one) => ({ name: nameFor(one), facts: factsOf({ ...here, log: logOf(entries.value, one.number) }, night.value, all.length === 2) }))
    .filter((one) => one.facts.length)
  return { babies, ready: factsReady(readyOf(entries.value, now.value), now.value, local.value, night.value, whose) }
})

const List = ({ all, more = false }: { all: readonly Fact[]; more?: boolean }) => (
  <ul class={`facts ${more ? 'more' : ''}`}>
    {all.map(({ about, name, big, small }, i) => (
      <li key={i} class={about}>
        <span>{name}</span>{' '}
        <b style={{ '--n': inWords([...big]).length }}>{big.map(({ n, unit }) => <>{n}{unit && <i> {unit} </i>}</>)}</b>{' '}
        {small && <small>{small}</small>}
      </li>
    ))}
  </ul>
)
// The page can be longer than the phone, so a keyboard can stand on it to move it.
function Facts() {
  const { babies, ready } = facts.value
  return (
    <div class="known" role="group" aria-labelledby="known" tabIndex={0}>
      <h3 id="known">{say.known}</h3>
      <div class={babies.length === 2 ? 'twins' : ''}>
        {babies.map((one, i) => <section key={i}>{babies.length > 1 && <h3>{one.name}</h3>}<List all={one.facts} /></section>)}
      </div>
      {ready.length > 0 && <List all={ready} more />}
    </div>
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
  const glows = useGlow(!!takenAt)
  const { sent, lit, send } = useHeart(others.value)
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
  return (
    <Sheet title={one ? say.told(to) : us.turn} kind="us heart">
      <Scene
        cells={others.value.map((who) => ({ who, to: true }))} lit={glows || lit}
        words={sent ? <OnItsWay sent={sent} to={to} />
          : takenAt ? <Said lines={{ big: say.taken(by), small: when(takenAt, now.value, local.value) }} />
          : <Write name={say.words} hint={say.hint} value={text} most={most} small={small} onType={type} />}
        acts={!one ? [{ name: say.tell(to), icon: 'switch', go: () => once(pass) }]
          : takenAt ? [{ name: heartFor(others.value.map((each) => each.name)), icon: 'heart', go: (button) => void send(button) }]
          : [more ? { name: say.more, icon: 'letter', go: () => void clover.edit(id, { d: { text: text.trim() || null } }) } : { name: say.passed, icon: 'check', go: shut }, { name: say.back, icon: 'close', go: () => { cancel(one); void takeAway(one); shut() } }]}
      />
    </Sheet>
  )
}

function Taking({ turn, gone, act }: { turn: Entry<'turn'>; gone: boolean; act: string | undefined }) {
  const who = personAt(turn.by)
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
    <Sheet title={live && !taken ? say.asks(nameOf(turn.by)) : say.from(nameOf(turn.by))} kind="turn" foot={live && (taken ? <button class="wide chief call" onClick={shut}><span>{say.passed}<small>{taken}</small></span></button> : <button class="wide chief" onClick={gotIt}>{say.gotIt}</button>)}>
      {live && <Facts />}
      <figure class="theirs" data-flower={who?.colour}>
        {who && <Blossom of={who} />}
        <blockquote>
          <small>{text ? say.wrote(nameOf(turn.by), at) : say.at(at)}</small>
          {text && quoted(text)}
        </blockquote>
      </figure>
      <p class="aside" role="status">{gone && say.over(nameOf(turn.by))}</p>
      {taken && !live && <p class="aside">{taken}</p>}
    </Sheet>
  )
}
