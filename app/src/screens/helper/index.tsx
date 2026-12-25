// The page for a helper: Today as the parents have it, with only what this helper may log. Below come the family's notes, whom
// to call and what they logged, in the order someone wonders who is alone with the baby and has never seen this app.
import { useEffect, useState } from 'preact/hooks'
import { onlyName, several, shelves, whose } from '../../children.ts'
import type { Entry } from '../../core/index.ts'
import { during, lastOf } from '../../day/log.ts'
import { asleep, children, clover, entries, family, feeding, flowers, here, items, local, may, me, nameOf, night, noFeeds, now, off } from '../../state.ts'
import { choices, choose, type Choices } from '../../ui/choices.ts'
import type { IconName } from '../../ui/icons.tsx'
import { Call, Card, Choice, Row, Toggle } from '../../ui/kit.tsx'
import { turnNight } from '../../ui/night.ts'
import { Opens } from '../../ui/opens.tsx'
import { open } from '../../ui/route.ts'
import { callDoctor, callOutOfHours, signs } from '../../words/care.ts'
import { sleepCard } from '../../words/health.ts'
import { about, doesTo, callWords, cardsFor, doseWords, helper, inOwn, notesFrom, openUntil, otherName, parentName, saveWords, tellsSleep } from '../../words/helper.ts'
import { feedTold } from '../../words/log.ts'
import { when } from '../../words/time.ts'
import { sentencesOf } from '../days/find.ts'
import { ownTapOf, tapOf, things } from '../things.ts'
import { DiaperCard, FeedButtons, signs as icons, SleepCard, Time, Twins, Who } from '../today/front.tsx'
import { Messages } from '../today/told.tsx'
import { callable, Calls, contacts } from './calls.tsx'
import { cards, parents } from './howto.tsx'
import { keepCalls, type Late } from './late.ts'
import { mine } from './mine.ts'

// Once their time is over, the phone still has whom to call and what to read.
function useKept() {
  const { parents: first, doctor, outOfHours } = contacts.value
  const { you, told } = clover.state.value
  const { country, feeds } = family.value
  const calls = [
    ...callable(first, parentName).map(({ name, phone }) => ({ words: callWords(name), phone, chief: true })),
    ...(doctor?.phone ? [{ words: callDoctor(onlyName.value), phone: doctor.phone }] : []),
    ...(outOfHours?.phone ? [{ words: callOutOfHours(outOfHours.name), phone: outOfHours.phone }] : []),
  ]
  const late: Late = {
    ends: you?.ends ?? null, name: nameOf(me.value), parents: parents(), calls, cards: cards(), country, feeds, scale: clover.units.value.temperature,
    children: children.value.map(({ number, name, born, due }) => ({ number, name, born, due })),
  }
  useEffect(() => keepCalls(late, !!told && children.value.length > 0), [JSON.stringify(late), !told])
}

// The last feed in large letters over the button that logs one. After two hours, somebody forgot to end it: a helper can't put
// that right, and when it began still counts.
function LastFeed() {
  const { log, now, local } = here.value
  const one = during(log.feeds, now)
  const it = one && now - one.at >= 2 * 3600 ? { log: { ...log, feeds: log.feeds.map(({ running, ...is }) => is as Entry<'breast'>) }, now, local } : here.value
  const { lead, time, more } = feedTold(it)
  return <section class="lastfeed">{lead && <h2>{lead}</h2>}<Time words={time} />{more && <p class="what">{more}</p>}</section>
}

// What was given comes first, from everybody. It never says that nothing was before Clover has answered.
function useDose() {
  const [heard, setHeard] = useState<readonly Entry[]>([])
  const [sure, setSure] = useState(false)
  const { link, now: is } = clover.state.value
  const can = !off.value.has('medicine')
  useEffect(() => {
    let here = true
    const end = (known: boolean) => { if (here) setSure(known) }
    if (can) clover.api.doses().then(({ doses }) => { if (here) setHeard(doses); end(true) }, () => end(false))
    return () => { here = false }
  }, [link, is?.seq, can])
  const own = entries.value.filter((one) => one.kind === 'medicine' && now.value - one.at < 86400)
  // One of their own that isn't here anymore was taken back.
  const [last] = [...own, ...heard.filter((one) => one.by !== me.value && now.value - one.at < 86400 && !own.some(({ id }) => id === one.id))].sort((a, b) => b.at - a.at)
  if (!last) return sure ? helper.noDose : helper.mayMiss
  const { what, when: at } = doseWords(last, now.value, local.value)
  return `${helper.lastDose}: ${[whose(last), what].filter(Boolean).join(': ')}, ${at}${sure ? '' : `. ${helper.mayMiss}`}`
}

// The first lines of the notes stand here already, so nobody misses that there are some.
function ToRead() {
  const all = cards()
  const first = cardsFor(all).map(({ title, text }) => [title, text].filter(Boolean).join(': ')).join('\n')
  return (
    <>
      {all.length > 0 && <Row name={notesFrom(parents())} note={<span class="lines">{first}</span>} icon="book" onClick={() => open('howto')} />}
      {!tellsSleep(all) && <Row name={helper.sleep} note={<span class="lines">{sleepCard(family.value.country).lead}</span>} icon="moon" onClick={() => open('howto')} />}
      <Row name={signs} note={children.value.flatMap((one) => about(one, now.value, local.value) || []).join('. ')} icon="warning" onClick={() => open('signs')} />
    </>
  )
}

function ToDo() {
  const dose = useDose()
  const rows = [
    ...things.filter(({ kind }) => !['note', 'medicine', 'photo', 'heart'].includes(kind) && !off.value.has(kind)).map((one) => ({ id: one.kind as string, icon: one.icon, ...tapOf(one) })),
    ...(off.value.has('custom') ? [] : items.value).map((one) => ({ id: one.id, icon: 'own' as IconName, ...ownTapOf(one) })),
  ]
  const others = callable(contacts.value.others.filter((one) => one.name !== nameOf(me.value)), otherName)
  return (
    <>
      <Card>
        <ToRead />
        {!off.value.has('note') && <Row name={helper.write} icon="edit" onClick={() => open('note')} />}
      </Card>
      {(rows.length > 0 || !off.value.has('medicine') || (may.value?.has('lights') && flowers.value.length > 0)) && (
        <Card>
          {!off.value.has('medicine') && <Row name={helper.dose} note={dose} icon="medicine" onClick={() => open('medicine')} />}
          {rows.map(({ id, icon, name, sheet, act }) => {
            if (sheet) return <Row key={id} name={name} icon={icon} onClick={() => open(sheet)} />
            const [does, what] = doesTo(name)
            return <Row key={id} name={what} icon={icon} act={does} onClick={act} />
          })}
          {may.value?.has('lights') && flowers.value.length > 0 && <Row name={helper.lights} icon="sun" onClick={() => open('lights')} />}
        </Card>
      )}
      {others.length > 0 && <div class="callothers">{others.map(({ name, phone }) => <Call key={phone + name} name={callWords(name)} number={phone} note={phone} />)}</div>}
    </>
  )
}

function Own() {
  const [all, setAll] = useState(false)
  const own = mine.value
  if (!own.length) return null
  return (
    <section class="own">
      <h2>{helper.own}</h2>
      <Card>
        {own.slice(0, all ? undefined : 6).map((one) => {
          const [words, more] = inOwn(one, now.value, local.value, one.kind === 'custom' ? items.value.find((two) => two.id === one.d.what) : undefined, whose(one))
          const small = `${[when(one.at, now.value, local.value), more].filter(Boolean).join(', ')}${saveWords[clover.entries.value.get(one.id)?.save ?? 'saved']}`
          return <Row key={one.id} name={words} note={<>{small}{sentencesOf(one).map((text) => <q key={text}>{text}</q>)}</>} icon={icons[one.kind] ?? 'note'} tone={one.kind} act={helper.edit} dialog onClick={() => open(`entry/${one.id}`)} />
        })}
      </Card>
      {!all && own.length > 6 && <button class="wide" onClick={() => setAll(true)}>{helper.rest}</button>}
    </section>
  )
}

const sizes: { value: Choices['text']; name: string }[] = [
  { value: 'phone', name: helper.usual }, { value: 'larger', name: helper.larger }, { value: 'largest', name: helper.largest },
]
const ThisPhone = () => (
  <Opens name={helper.phone} note={helper.phoneHas}>
    <Choice title={helper.text} options={sizes} value={choices.value.text} onChange={(text) => choose({ text })} />
    <Toggle name={helper.dark} note={helper.darkWhy} on={night.value} onChange={(on) => turnNight(on)} />
  </Opens>
)

export function Helper() {
  useKept()
  const { log, now: at } = here.value
  const { ends } = clover.state.value.you ?? {}
  const [diapers, sleep] = [!off.value.has('diaper'), !off.value.has('sleep')]
  return (
    <main class="pane helper">
      <section class="page front" aria-label={helper.title}>
        <div class="scroll">
          <div class="dome">
            <Who tells />
            {ends && <p class="until">{openUntil(ends, at, local.value, cards().length > 0)}</p>}
            <Twins all={shelves.value.length > 1 || !several.value ? shelves.value : children.value} />
            {(!noFeeds.value || lastOf(log.feeds, at) || feeding.value) && <LastFeed />}
          </div>
          <div class="do">
            {!noFeeds.value && <FeedButtons />}
            {(diapers || lastOf(log.diapers, at)) && <DiaperCard can={diapers} />}
            {(sleep || asleep.value || lastOf(log.sleeps, at)) && <SleepCard can={sleep} />}
            <div class="tabpage"><ToDo /><Own /><ThisPhone /></div>
          </div>
        </div>
        <Messages />
        <Calls />
      </section>
    </main>
  )
}
