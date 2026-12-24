// Everything to read, on one sheet of paper: the family's own words, the numbers, and what someone wrote down here
import { useEffect, useState } from 'preact/hooks'
import { whose } from '../../children.ts'
import { howToOf, type Entry } from '../../core/index.ts'
import { children, clover, entries, family, flowers, items, local, look, may, me, nameOf, night, now, off } from '../../state.ts'
import { choices, choose, looks, type Choices } from '../../ui/choices.ts'
import { Icon } from '../../ui/icons.tsx'
import { Choice, dial, Toggle } from '../../ui/kit.tsx'
import { pickLook, turnNight } from '../../ui/looks.ts'
import { open } from '../../ui/route.ts'
import { details, title } from '../../words/entries.ts'
import { about, callWords, cardsFor, doctorName, doseWords, helper, nightName, openUntil, otherName, parentName, phoneWords, saveWords } from '../../words/helper.ts'
import { lookWords } from '../../words/looks.ts'
import { when } from '../../words/time.ts'
import { callable, contacts } from './calls.tsx'
import { mine } from './mine.ts'

function HowTo() {
  const cards = cardsFor(howToOf(clover.single('howTo')), family.value.country)
  return (
    <section>
      <h2>{helper.howTo}</h2>
      {cards.map(({ title: name, text }, i) => <div key={i} class={text.length < 150 && !i ? 'howto short' : 'howto'}>{name && <h3>{name}</h3>}{text && <p>{text}</p>}</div>)}
    </section>
  )
}

function Numbers() {
  const { parents, doctor, outOfHours, others } = contacts.value
  const first = callable(parents, parentName)
  const rest = [...callable([doctor], doctorName), ...callable([outOfHours], nightName), ...callable(others.filter((one) => one.name !== nameOf(me.value)), otherName)]
  return (
    <section class="numbers">
      <h2>{helper.numbers}</h2>
      {children.value.map((one) => <p key={one.id}>{about(one, now.value, local.value)}</p>)}
      <button class="wide" onClick={() => open('signs')}>{helper.signs}</button>
      {[...first, ...rest].map(({ name, phone }, i) => (
        <a key={phone + name} class={i < first.length ? 'chief' : undefined} href={dial(phone)} aria-label={`${callWords(name)}, ${phone}`}>
          <span><b>{name}</b><small>{phoneWords(phone)}</small></span><Icon name="call" size={30} />
        </a>
      ))}
    </section>
  )
}

// What was given comes first, from everybody. It never says that nothing was before Clover has answered.
function Medicine() {
  const [heard, setHeard] = useState<readonly Entry[]>([])
  const [sure, setSure] = useState(false)
  const { link, now: is } = clover.state.value
  useEffect(() => {
    let here = true
    const end = (known: boolean) => { if (here) setSure(known) }
    clover.api.doses().then(({ doses }) => { if (here) setHeard(doses); end(true) }, () => end(false))
    return () => { here = false }
  }, [link, is?.seq])
  const own = entries.value.filter((one) => one.kind === 'medicine' && now.value - one.at < 86400)
  // One of their own that isn't here anymore was taken back.
  const doses = [...own, ...heard.filter((one) => one.by !== me.value && !own.some(({ id }) => id === one.id))].sort((a, b) => b.at - a.at)
  return (
    <section class="doses">
      <h2>{helper.medicine}</h2>
      {doses.map((one) => {
        const { what, when: at } = doseWords(one, now.value, local.value)
        return <div key={one.id} class="howto"><h3>{[whose(one), what].filter(Boolean).join(': ')}</h3><p>{at}</p></div>
      })}
      {(!sure || !doses.length) && <p>{sure ? helper.noDose : helper.mayMiss}</p>}
      <button class="wide" onClick={() => open('medicine')}>{helper.dose}</button>
    </section>
  )
}

function Own() {
  const [all, setAll] = useState(false)
  const own = mine.value
  if (!own.length) return null
  const nameFor = (one: Entry) => (one.kind === 'custom' ? items.value.find((two) => two.id === one.d.what)?.name ?? '' : '')
  return (
    <section class="wrote">
      <h2>{helper.own}</h2>
      <ul>
        {own.slice(0, all ? undefined : 6).map((one) => {
          const more = details(one, now.value, local.value)
          return (
            <li key={one.id}>
              <button onClick={() => open(`entry/${one.id}`)}>
                <time>{when(one.at, now.value, local.value)}</time>
                <span><b>{title(one, nameFor(one))}</b>{more && ` ${more}`}{whose(one) && `, ${whose(one)}`}{saveWords[clover.entries.value.get(one.id)?.save ?? 'saved']}</span>
              </button>
            </li>
          )
        })}
      </ul>
      {!all && own.length > 6 && <button class="wide" onClick={() => setAll(true)}>{helper.rest}</button>}
    </section>
  )
}

// Only where whoever let them in has ticked them
const Lamps = () => (may.value?.has('lights') && flowers.value.length > 0
  ? <section><button class="wide" onClick={() => open('lights')}>{helper.lights}</button></section> : null)

const sizes: { value: Choices['text']; name: string }[] = [
  { value: 'phone', name: helper.usual }, { value: 'larger', name: helper.larger }, { value: 'largest', name: helper.largest },
]

function Foot() {
  const { ends } = clover.state.value.you ?? {}
  return (
    <section class="options">
      <Choice title={helper.looks} options={looks.map((one) => ({ value: one, name: lookWords[one].name }))} value={look.value} onChange={(one) => pickLook(one)} />
      <Choice title={helper.text} options={sizes} value={choices.value.text} onChange={(text) => choose({ text })} />
      <Toggle name={helper.dark} on={night.value} onChange={(on) => turnNight(on)} />
      {ends && <p>{openUntil(ends, now.value, local.value)}</p>}
    </section>
  )
}

export const Letter = () => (
  <div class="leaflet">
    <HowTo />
    <Numbers />
    {!off.value.has('medicine') && <Medicine />}
    <Own />
    <Lamps />
    <Foot />
  </div>
)
