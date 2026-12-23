// The two of you, or however many you are
import { useEffect } from 'preact/hooks'
import { lettersOf } from '../../day/letters.ts'
import { between } from '../../day/us.ts'
import { children, clover, entries, expecting, family, local, look, me, nameOf, now, personAt } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { betweenWords, heartFor, letter, livedWith, together, us, whoIsIn } from '../../words/us.ts'
import { useHeart, type Sent } from './acts.ts'
import { ForYou } from './help.tsx'
import { Letters } from './letters.tsx'
import { OnItsWay, Said } from './said.tsx'
import { longest, Scene, type Act, type Cell } from './scene.tsx'
import { askWho, helpers, isHere, others } from './who.ts'

export const Us = ({ id }: { id: string }) => (id === 'letters' ? <Letters /> : id === 'for-you' ? <ForYou /> : <Home />)

// What passed between you last, or how long you've been a family
function Latest({ sent, to }: { sent: Sent | undefined; to: string }) {
  if (sent) return <OnItsWay sent={sent} to={to} />
  const one = to ? between(entries.value, me.value, now.value) : undefined
  if (one) {
    const { id } = one.is === 'heart' ? one.heart : one.turn
    return <Said lines={betweenWords(one, clover.entries.value.get(id)?.save, nameOf, to, now.value, local.value)} sheet={`${one.is === 'heart' ? 'heart' : 'turn'}/${id}`} />
  }
  return <Said lines={family.value.paused ? {} : { big: livedWith(children.value, now.value, local.value) }} />
}

const things = [['letter', us.letter], ['first', us.first], ['photo', us.photo], ['note', us.note]] as const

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
  const cells: Cell[] = [
    ...others.value.map((who) => ({ who, to: true, small: isHere(who.number) ? us.here : '' })),
    ...children.value.map((one) => ({ child: one.name })),
    ...(you ? [{ who: you }] : []),
  ]

  // A letter comes first for whoever waits for the baby, and for a parent alone.
  const writes = expecting.value || !to
  const letterFirst: Act = { name: us.write, icon: 'letter', go: () => open('letter') }
  const heart: Act = { name: heartFor(others.value.map((one) => one.name)), icon: 'heart', go: (button) => void send(button) }
  const acts = !to ? [letterFirst] : expecting.value ? [letterFirst, { ...heart, name: us.heart }] : [heart, { name: us.turn, icon: 'switch', go: () => open('turn') } as const]

  const { folded, read } = lettersOf(entries.value, you, now.value)
  const waiting = paused ? 0 : folded.length
  const letters = folded.length + read.length > 0 && (
    <button class="mail" aria-label={waiting ? letter.waiting(waiting) : letter.all} onClick={() => open('us/letters')}><Icon name="letter" size={20} />{waiting || ''}</button>
  )
  const without = [writes && 'letter', (expecting.value || paused) && 'first']
  const keys = things.map(([sheet, name]) => !without.includes(sheet) && <button key={sheet} onClick={() => open(sheet)}>{name}</button>)
  const forYou = <button onClick={() => open('us/for-you')}>{us.help}</button>
  const isIn = whoIsIn(helpers.value.map((one) => ({ name: nameOf(one.person ?? undefined) || one.name, ends: one.ends })), now.value, local.value)
  const helping = isIn && <button onClick={() => open('settings/people')}>{isIn}</button>
  return (
    <Sheet title={us.title} kind="us">
      <Scene cells={cells} lit={lit} names words={<Latest sent={sent} to={to} />} acts={acts} />
      {look.value === 'blocks' ? (
        <>
          <section class="block kept"><h3 style={{ '--n': longest(names) }}>{names}{letters}</h3><div class="buttons">{keys}</div></section>
          <section class="block you" data-flower={you?.colour}><h3>{you?.name}</h3><div class="buttons">{helping}{forYou}</div></section>
        </>
      ) : (
        <div class="dock">
          <section class="tile"><h2>{names}{letters}</h2><div class="pair">{keys}</div></section>
          <div class="pair">{forYou}{helping}</div>
        </div>
      )}
    </Sheet>
  )
}
