// Today: how long ago the last feed was, in a flower with a petal for each feed, the buttons to log something, and the last
// three entries. What was logged and how Clover keeps it is the same as everywhere. A Log button opens a form.
import type { ComponentChildren } from 'preact'
import { batch } from '@preact/signals'
import { markOf, nameOfChild, numberInView, onLines, several, shelves, turnTo } from '../../children.ts'
import { childrenOf, type Child, type Entry, type Kind } from '../../core/index.ts'
import { isFamilys, joined, otherSide, sideOf } from '../../day/log.ts'
import { asleep, baby, canChange, clover, due, expecting, family, feeding, flowers, here, hereOf, items, lit, local, log, logFor, lookAt, may, nameOf, noFeeds, night, now, off, said, tiles } from '../../state.ts'
import { Icon, type IconName } from '../../ui/icons.tsx'
import { go, open } from '../../ui/route.ts'
import { nameFor, together } from '../../words/children.ts'
import { places } from '../../words/frame.ts'
import { buttons, childInView, diaperTold, feedTold, fedShort, notThere, otherTold, recent, rowSay, sleepTold, startOrEnd, type Told } from '../../words/log.ts'
import { openNames } from '../../words/more.ts'
import { lower } from '../../words/entries.ts'
import { onLine } from '../../words/shelf.ts'
import { keys, lightsOn, room } from '../../words/today.ts'
import { things } from '../things.ts'
import { other, running, stop, stopFeed, switchSide, wakeUp } from './acts.ts'
import { Petals } from './flower.tsx'
import { Asked, Messages } from './told.tsx'

const day = 86400

// Numbers large, and their units small
export const Time = ({ words }: { words: string }) => (
  <p class={/\d( |:\d)/.test(words) ? 'time' : 'time plain'}>{/\d( |:\d)/.test(words) ? words.split(/(\d+(?::\d+)?)/).filter(Boolean).map((one) => (/\d/.test(one) ? <b key={one}>{one}</b> : one)) : <b>{words}</b>}</p>
)

// ---- Who, and the room ----

const known = said(() => {
  const air = room(clover.state.value.now, now.value, local.value, night.value)
  if (!air) return undefined
  const unit = clover.units.value.temperature
  return { before: air.before ?? '', bold: air.bold.replace(/°$/, ` °${unit}`), rest: air.rest }
})

// A helper's phone has no pages behind the name and the room, so there both only tell.
function Room({ tells }: { tells: boolean }) {
  const air = known.value
  if (!air) return null
  // There are two lines above the arch. What's wrong with the air matters more than a light that's on.
  const lights = !air.rest && lit.value.length > 0 && lightsOn(lit.value, flowers.value.length)
  const [shape, words] = [`room ${air.before && (air.rest || lights) ? 'full' : ''}`, <>{air.before && <span>{air.before}</span>} {air.bold && <b>{air.bold}</b>} {air.rest && <span>{air.rest}</span>} {lights && <small>{lights}</small>}</>]
  return tells ? <p class={shape}>{words}</p> : <button class={shape} aria-haspopup="dialog" onClick={() => open('room')}>{words}</button>
}

export function Who({ tells = false }: { tells?: boolean }) {
  const { bold, rest: age } = baby.value
  const rest = [age, lower(markOf(numberInView.value) ?? '')].filter(Boolean).join(', ')
  const words = <><h1 tabIndex={-1}>{(several.value ? nameOfChild(numberInView.value) : bold) || rest}</h1> {bold && rest && <span>{rest}</span>}</> // The switch below has the names of twins.
  return (
    <header class="top">
      {tells ? <div class="baby">{words}</div> : <button class="baby" aria-haspopup="dialog" onClick={() => open('us')}>{words}</button>}
      <Room tells={tells} />
    </header>
  )
}

// Everything on the page is about the one who's chosen here.
export function Twins({ all = shelves.value }: { all?: readonly Child[] }) {
  if (!several.value || expecting.value || all.length < 2) return null
  return (
    <div class="between" role="group" aria-label={childInView}>
      {all.map((one) => (
        <button key={one.id} aria-pressed={one.number === numberInView.value} onClick={() => turnTo(one.number)}>
          <b>{nameFor(one)}</b> {!noFeeds.value && <small>{fedShort(hereOf(one.number))}</small>}
        </button>
      ))}
    </div>
  )
}

function Bloom({ told, feeds, busy }: { told: Told; feeds: Parameters<typeof Petals>[0]['feeds']; busy: boolean }) {
  return (
    <div class="arch">
      <section class="bloom">
        <Petals feeds={feeds} busy={busy} />
        <div class="hub">{told.lead && <h2>{told.lead}</h2>}<Time words={told.time} />{told.more && <p class="what">{told.more}</p>}</div>
      </section>
    </div>
  )
}

// ---- The buttons ----

const theirs = () => (several.value ? nameOfChild(numberInView.value) : '')

let ended = -Infinity // The second of two quick taps on End isn't for the button that takes its place.
function endFeed() {
  ended = running()
  void stopFeed()
}
function logFeed() {
  if (running() - ended > 1200) open('log/feed')
}

export function FeedButtons() {
  const one = feeding.value
  if (!one || (may.value && !may.value.has(one.kind))) return <button class="main" onClick={logFeed}>{buttons.feed(theirs())}</button>
  const side = one.kind === 'breast' && canChange(one) ? sideOf(one) : undefined
  // End stays where the button was. Only it gets narrower, and nothing below it moves.
  return (
    <div class="going">
      {side && <button class="soft" onClick={() => void switchSide()}>{buttons.switchTo(otherSide(side))}</button>}
      <button class="main" onClick={endFeed}>{buttons.endFeed(theirs())}</button>
    </div>
  )
}

const Card = ({ told, children }: { told: Told; children?: ComponentChildren }) => (
  <section class="slip factcard"><div><h2>{told.lead}</h2><Time words={told.time} /><p class="what">{told.more}</p></div>{children}</section>
)

// `can` is whether this phone may log one. A helper's shows the last one all the same.
export const DiaperCard = ({ can = true }) => (
  <Card told={diaperTold(here.value)}>{can && <button class="soft" onClick={() => open('log/diaper')}>{buttons.diaper(theirs())}</button>}</Card>
)
export const SleepCard = ({ can = true }) => (
  <Card told={sleepTold(here.value)}>{can && <button class="soft" onClick={() => (asleep.value ? void wakeUp() : open('log/sleep'))}>{(asleep.value ? buttons.endSleep : buttons.sleep)(theirs())}</button>}</Card>
)

// The two that the family chose, a diaper and sleep unless they said otherwise
function Cards() {
  const it = here.value
  return (
    <>
      {tiles.value.filter((kind) => !off.value.has(kind as Kind)).map((kind) => {
        if (kind === 'diaper') return <DiaperCard key={kind} />
        if (kind === 'sleep') return <SleepCard key={kind} />
        const thing = things.find((one) => one.kind === kind)
        if (!thing) return null
        const going = log.value.others.findLast((one) => one.kind === kind && one.running && canChange(one))
        const words = kind === 'pump' || kind === 'tummy' ? startOrEnd(kind, !!going) : kind === 'bath' ? buttons.log(kind) : openNames[kind as keyof typeof openNames]
        const press = () => (going ? void stop(going) : thing.sheet ? open(thing.sheet) : kind === 'bath' ? open('log/bath') : void other(thing.entry!))
        return <Card key={kind} told={otherTold(thing.kind as 'pump', it)}><button class="soft" onClick={press}>{words}{theirs() && kind !== 'pump' && ` for ${theirs()}`}</button></Card>
      })}
    </>
  )
}

// ---- The last three ----

export const signs: Partial<Record<Kind, IconName>> = {
  breast: 'drop', bottle: 'bottle', tube: 'drop', diaper: 'diaper', sleep: 'moon', pump: 'pump', solids: 'solids', medicine: 'medicine', temperature: 'temperature', bath: 'bath', tummy: 'tummy', custom: 'own',
}
// Whatever still runs comes first, so its page with End is always one tap away.
const last = said(() => {
  const { feeds, sleeps, diapers, others } = log.value
  const end = (one: Entry) => (one.running ? Infinity : one.end ?? one.at)
  return [...feeds, ...sleeps, ...diapers, ...others].filter((one) => signs[one.kind] && one.at <= now.value + 60)
    .sort((a, b) => end(b) - end(a) || b.at - a.at).slice(0, 3).map((one) => one.id)
})
function Row({ one }: { one: Entry }) {
  const itemName = one.kind === 'custom' ? items.value.find(({ id }) => id === one.d.what)?.name : ''
  const { title, small } = rowSay(one, now.value, local.value, itemName, nameOf(one.by))
  const state = notThere[clover.entries.value.get(one.id)?.save ?? 'saved']
  const both = several.value && !isFamilys(one) && childrenOf(one).length > 1 ? together(childrenOf(one).map(nameOfChild)) : ''
  return (
    <li>
      <button aria-haspopup="dialog" onClick={() => open(`entry/${one.id}`)}>
        <i class={`round-sign ${one.kind}`}><Icon name={signs[one.kind]!} /></i>
        <span><b>{title}</b> <small>{small}{both && `, ${both}`}{state && <> <strong>{state}</strong></>}</small></span> <em>{recent.edit}</em>
      </button>
    </li>
  )
}
function Recent() {
  const all = last.value.flatMap((id) => clover.entries.value.get(id)?.entry ?? [])
  return (
    <section class="recent">
      <h2>{recent.title}</h2>
      {all.length ? <ul class="entries">{all.map((one) => <Row key={one.id} one={one} />)}</ul> : <p class="slip none">{recent.none}</p>}
    </section>
  )
}

// Everything there is to write down about an older one, or about somebody who isn't there yet, is one tap further.
const Line = ({ one }: { one: Child }) => (
  <button
    class="slip sibling" aria-haspopup="dialog"
    onClick={() => {
      if (!one.born) return open(`born/${one.number}`)
      // In one go, because Today goes right back to the baby.
      batch(() => {
        lookAt(one.number, false)
        go('more')
      })
    }}
  >
    <span><b>{nameFor(one)}</b> {onLine(one, logFor(one.number), now.value, local.value, family.value.paused)}</span><Icon name="later" size={20} />
  </button>
)
const Siblings = () => (onLines.value.length ? <div class="siblings">{onLines.value.map((one) => <Line key={one.id} one={one} />)}</div> : null)

// ---- All of it ----

export function Today() {
  if (expecting.value) return (
    <section class="page front" aria-label={places.today}>
      <div class="scroll">
        <div class="dome"><Asked above /><Who /><Bloom told={{ lead: '', time: due.value, more: '' }} feeds={[]} busy={false} /></div>
        <div class="do">
          <button class="main" onClick={() => open('letter')}>{keys.letter(theirs() || baby.value.bold)}</button>
          <button class="soft lone" onClick={() => open('born')}>{keys.born}</button>
          <button class="soft lone" onClick={() => open('room')}>{keys.room}</button>
          <Siblings />
        </div>
      </div>
      <Messages />
    </section>
  )
  const it = here.value
  const again = joined(log.value.feeds) // They went on with the feed before, so they have its petal.
  const feeds = log.value.feeds.filter((one) => one.running || (one.at <= it.now + 60 && it.now - one.at < day && !again.has(one)))
  return (
    <section class="page front" aria-label={places.today}>
      <div class="scroll">
        <div class="dome"><Asked above /><Who /><Twins /><Bloom key={numberInView.value} told={noFeeds.value ? sleepTold(it) : feedTold(it)} feeds={noFeeds.value ? [] : feeds} busy={!!feeding.value} /></div>
        <div class="do">
          {!noFeeds.value && <FeedButtons />}
          <Cards />
          <Siblings />
          <Recent />
        </div>
      </div>
      <Messages />
    </section>
  )
}
