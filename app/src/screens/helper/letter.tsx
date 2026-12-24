// Everything to read, on one sheet of paper: the family's own words, the numbers, and what someone wrote down here
import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { onlyName, whose } from '../../children.ts'
import { howToOf, type Entry } from '../../core/index.ts'
import { children, clover, entries, family, flowers, items, local, look, may, me, nameOf, night, now, off } from '../../state.ts'
import { choices, choose, looks, type Choices } from '../../ui/choices.ts'
import { Icon } from '../../ui/icons.tsx'
import { Choice, dial, Toggle } from '../../ui/kit.tsx'
import { pickLook, turnNight } from '../../ui/looks.ts'
import { open } from '../../ui/route.ts'
import { callDoctor, callOutOfHours, signs } from '../../words/care.ts'
import { tied } from '../../words/days.ts'
import { sleepCard } from '../../words/health.ts'
import { about, callWords, cardsFor, doseWords, helper, inOwn, notesFrom, openUntil, otherName, parentName, phoneWords, saveWords, tellsSleep, toldDoctor } from '../../words/helper.ts'
import { lookWords } from '../../words/looks.ts'
import { when } from '../../words/time.ts'
import { From } from '../care/told.tsx'
import { sentencesOf } from '../days/find.ts'
import { callable, contacts } from './calls.tsx'
import { keepCalls } from './late.ts'
import { mine } from './mine.ts'

function HowTo({ until }: { until: ComponentChildren }) {
  const cards = howToOf(clover.single('howTo'))
  const sleep = tellsSleep(cards) ? undefined : sleepCard(family.value.country)
  const parents = contacts.value.parents.flatMap((one) => one.name || []) // Clover tells a helper of nobody else.
  return (
    <>
      {!sleep && !cards.length && until}
      {sleep && <section><h2>{helper.sleep}</h2>{until}<div class="howto short"><p>{sleep.lead}</p></div>{sleep.lines.map((one) => <p key={one}>{one}</p>)}<From from={sleep.from} /></section>}
      {cards.length > 0 && (
        <section>
          <h2>{notesFrom(parents)}</h2>
          {!sleep && until}
          {cardsFor(cards).map(({ title: name, text }, i) => <div key={i} class={text.length < 150 && !i ? 'howto short' : 'howto'}>{name && <h3>{name}</h3>}{text && <p>{text}</p>}</div>)}
        </section>
      )}
    </>
  )
}

function Numbers() {
  const { parents, doctor, outOfHours, others } = contacts.value
  const first = callable(parents, parentName).map(({ name, phone }) => ({ words: callWords(name), who: '', phone }))
  const care = [
    ...(doctor?.phone ? [{ words: callDoctor(onlyName.value), who: doctor.name, phone: doctor.phone }] : []),
    ...(outOfHours?.phone ? [{ words: callOutOfHours(outOfHours.name), who: '', phone: outOfHours.phone }] : []),
  ]
  const rest = [
    ...care,
    ...callable(others.filter((one) => one.name !== nameOf(me.value)), otherName).map(({ name, phone }) => ({ words: callWords(name), who: '', phone })),
  ]
  const { ends } = clover.state.value.you ?? {}
  const calls = [...first.map(({ words, phone }) => ({ words, phone, chief: true })), ...care.map(({ words, phone }) => ({ words, phone }))]
  const told = Boolean(clover.single('contacts'))
  useEffect(() => {
    keepCalls({ ends: ends ?? null, name: nameOf(me.value), parents: parents.flatMap((one) => one.name || []), calls }, told)
  }, [ends, me.value, told, JSON.stringify(calls)])
  return (
    <section class="numbers">
      <h2>{helper.numbers}</h2>
      <p>{toldDoctor(children.value.flatMap((one) => about(one, now.value, local.value) || []))}</p>
      <button class="wide" onClick={() => open('signs')}>{signs}</button>
      {[...first, ...rest].map(({ words, who, phone }, i) => (
        <a key={phone + words} class={i < first.length ? 'chief' : undefined} href={dial(phone)}>
          <span><b>{words}</b> <small>{[who, phoneWords(phone)].filter(Boolean).join(', ')}</small></span><Icon name="call" size={30} />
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
  const doses = [...own, ...heard.filter((one) => one.by !== me.value && now.value - one.at < 86400 && !own.some(({ id }) => id === one.id))].sort((a, b) => b.at - a.at)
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
  return (
    <section class="wrote">
      <h2>{helper.own}</h2>
      <ul>
        {own.slice(0, all ? undefined : 6).map((one) => {
          const [words, more] = inOwn(one, now.value, local.value, one.kind === 'custom' ? items.value.find((two) => two.id === one.d.what) : undefined, whose(one))
          return (
            <li key={one.id}>
              <button onClick={() => open(`entry/${one.id}`)}>
                <time>{when(one.at, now.value, local.value)}</time>
                <span><b>{tied(words)}</b>{more && `, ${tied(more)}`}{saveWords[clover.entries.value.get(one.id)?.save ?? 'saved']}{sentencesOf(one).map((text) => <q key={text}>{text}</q>)}</span>
                <Icon name="later" size={18} width={2.4} />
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

const Foot = () => (
  <section class="options">
    <Choice title={helper.looks} options={looks.map((one) => ({ value: one, name: lookWords[one].name }))} value={look.value} onChange={(one) => pickLook(one)} />
    <p class="until">{helper.looksWhy}</p>
    <Choice title={helper.text} options={sizes} value={choices.value.text} onChange={(text) => choose({ text })} />
    <Toggle name={helper.dark} note={helper.darkWhy} on={night.value} onChange={(on) => turnNight(on)} />
  </section>
)

export const Letter = () => {
  const { ends } = clover.state.value.you ?? {}
  return (
    <div class="leaflet">
      <HowTo until={ends && <p class="until">{openUntil(ends, now.value, local.value)}</p>} />
      <Numbers />
      {!off.value.has('medicine') && <Medicine />}
      <Own />
      <Lamps />
      <Foot />
    </div>
  )
}
