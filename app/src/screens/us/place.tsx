// The two of you, or however many you are
import { useEffect, useMemo } from 'preact/hooks'
import type { Entry } from '../../core/index.ts'
import { arrived, isFor, lettersOf } from '../../day/letters.ts'
import { between } from '../../day/us.ts'
import { children, clover, entries, expecting, family, local, look, me, nameOf, night, now, personAt } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { open, place } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { pages } from '../../words/settings.ts'
import { arrivedWords, betweenWords, heart as heartWords, heartFor, letter, livedWith, together, turn, us, whoIsIn } from '../../words/us.ts'
import { Helplines } from '../care/hard.tsx'
import { isGone, leave } from '../today/notes.ts'
import { useHeart, type Sent } from './acts.ts'
import { begun } from './letter.tsx'
import { Letters } from './letters.tsx'
import { OnItsWay, Said } from './said.tsx'
import { longest, Scene, type Act, type Cell } from './scene.tsx'
import { askWho, helpers, isHere, others, writeTo } from './who.ts'

export const Us = ({ id }: { id: string }) => (id === 'letters' ? <Letters /> : id === 'helplines' ? <Helplines /> : <Home />)

// A letter that nobody has opened, what passed between you last, or how long you've been a family
function Latest({ sent, to, letter }: { sent: Sent | undefined; to: string; letter: Entry<'letter'> | undefined }) {
  const one = to ? between(entries.value, me.value, now.value) : undefined
  const { id } = one ? (one.is === 'heart' ? one.heart : one.turn) : { id: '' }
  // A heart is read here as well as on its own page.
  const isNew = useMemo(() => one?.is === 'heart' && !isGone(`heart:${id}`), [id])
  const shown = !sent && !letter
  useEffect(() => { if (isNew && shown) leave(`heart:${id}`) }, [id, shown])
  if (sent) return <OnItsWay sent={sent} to={to} />
  if (letter && one?.is !== 'turn') {
    return <Said lines={arrivedWords(letter, nameOf(letter.by), !children.value.some(({ name }) => name === letter.d.to), now.value, local.value)} sheet={`letter/${letter.id}`} />
  }
  if (one) return <Said lines={betweenWords(one, clover.entries.value.get(id)?.save, nameOf, to, me.value, now.value, local.value, isNew)} sheet={`${one.is === 'heart' ? 'heart' : 'turn'}/${id}`} />
  return <Said lines={family.value.paused ? {} : { big: livedWith(children.value, now.value, local.value) }} />
}

const things = ['letter', 'first', 'photo', 'note'] as const

function Home() {
  useEffect(() => {
    void clover.loadKinds('letter')
    const again = setInterval(askWho, 15_000)
    return () => clearInterval(again)
  }, [])
  const { sent, lit, send } = useHeart(others.value)
  const you = personAt(me.value)
  const { paused = false } = family.value
  const to = together(others.value.map((one) => one.name))
  const names = together(children.value.map((one) => one.name).filter(Boolean)) || us.baby
  // A tap on somebody opens their page.
  const page = (number: number) => () => open(`settings/person/${number}`)
  const details = () => open('settings/family')
  const cells: Cell[] = [
    ...others.value.map((who) => ({ who, to: true, small: isHere(who.number) ? us.here : '', go: page(who.number) })),
    ...children.value.map((one) => ({ child: one.name || us.baby, go: details })),
    ...(you ? [{ who: you, go: page(you.number) }] : []),
  ]

  const door = (name: string, go: () => void) => <button onClick={go}>{name}<Icon name="later" size={22} /></button>

  // A letter comes first for whoever waits for the baby, and for a parent alone.
  const writes = expecting.value || !to
  const readers = [...new Set([...children.value.map((one) => one.name || 'your baby'), ...others.value.map((one) => one.name)])]
  const [name, small] = place.value && begun() ? letter.goOn : us.letter(readers) // Looks again once the letter closes
  const letterFirst: Act = { name, small, icon: 'letter', go: () => open('letter') }
  const heart: Act = { name: heartFor(others.value.map((one) => one.name)), small: heartWords.will(to, night.value), icon: 'heart', go: (button) => void send(button) }
  const acts = !to ? [letterFirst] : expecting.value ? [letterFirst, heart] : [heart, { name: turn.tell(to), small: us.sums(to), icon: 'switch', go: () => open('turn') } as const]

  const { folded, read } = lettersOf(entries.value, you, now.value)
  const unread = folded.find((one) => arrived(one, now.value) && isFor(one, writeTo.value))
  const letters = folded.length + read.length > 0 && <button class="mail" onClick={() => open('us/letters')}><Icon name="letter" size={20} />{letter.all}</button>
  const without = [writes && 'letter', (expecting.value || paused) && 'first']
  const doors = <div class="doors">{things.map((sheet) => !without.includes(sheet) && <button key={sheet} onClick={() => open(sheet)}><b>{sheet === 'letter' ? name : us[sheet][0]}</b><small>{sheet === 'letter' ? small : us[sheet][1]}</small></button>)}</div>
  const calls = <button onClick={() => open('us/helplines')}>{us.help}</button>
  const isIn = whoIsIn(helpers.value.map((one) => ({ name: nameOf(one.person ?? undefined) || one.name, ends: one.ends })), now.value, local.value)
  const helping = isIn && <button onClick={() => open('settings/people')}><span><b>{pages.people}</b><small>{isIn}</small></span></button>
  return (
    <Sheet title={us.title} kind="us">
      <Scene cells={cells} lit={lit} names words={<Latest sent={sent} to={to} letter={unread} />} acts={acts} />
      {look.value === 'blocks' ? (
        <>
          <section class="block kept"><h3 style={{ '--n': longest(names) }}>{door(names, details)}{letters}</h3>{doors}</section>
          <section class="block you" data-flower={you?.colour}><h3 style={{ '--n': longest(you?.name ?? '') }}>{you && door(you.name, page(you.number))}</h3><div class="buttons">{calls}{helping}</div></section>
        </>
      ) : (
        <div class="dock">
          <section class="tile"><h2>{names}{letters}</h2>{doors}</section>
          <div class="pair">{calls}{helping}</div>
        </div>
      )}
    </Sheet>
  )
}
