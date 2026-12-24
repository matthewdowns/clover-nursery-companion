// Keys, so that Siri, stickers or Home Assistant can log and see things too. Each does only what was ticked.
// docs/v2/connect.md uses the same names for the ticks.
import { useEffect, useState } from 'preact/hooks'
import { isFeed, type Kind, type PhoneInList, type WayToFeed } from '../../core/index.ts'
import { clover, family, flowers, items, me, off } from '../../state.ts'
import { copyWords } from '../../ui/copy.ts'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { kindWords } from '../../words/entries.ts'
import { itself, keyWords as words, needsClover, spelled, together, ways } from '../../words/settings.ts'
import { stepWords } from '../../words/steps.ts'
import { access, lookWhoAsks } from '../join/asking.ts'
import { reached } from '../room/reading.ts'
import { ask } from './keep.ts'
import { Fitted, Kept, Line, useLasting } from './line.tsx'
import { TakeOff } from './person.tsx'
import { fresh, home, inSteps, Steps, thingOf } from './steps.tsx'
import { askBegan, keys, seen } from './who.ts'

const feeds: Partial<Record<WayToFeed, Kind[]>> = { bottle: ['bottle'], tube: ['tube', 'bottle'] }
const others: Kind[] = ['diaper', 'sleep', 'solids', 'pump', 'medicine', 'temperature', 'bath', 'tummy', 'note']
// What this family logs, and what its Clover has
const logs = () => [...(feeds[family.value.feeds] ?? ['breast', 'bottle']), ...others, ...(items.value.length ? ['custom' as const] : [])].filter((one) => !off.value.has(one))
const uses = () => ['care', 'room', ...(flowers.value.length ? ['lights'] : [])]
const isUse = (one: string): one is keyof typeof words.uses => one in words.uses

function Can({ may, onChange }: { may: readonly string[]; onChange: (may: string[]) => void }) {
  const turn = (one: string, on: boolean) => {
    const rest = may.filter((is) => is !== one)
    // To stop a feed or say who's awake, it has to know what's going on.
    const also = isFeed(one as Kind) || one === 'sleep' ? ['care'] : []
    onChange(on ? [...new Set([...rest, one, ...also])] : rest)
  }
  const chips = (title: string, all: string[], ticked: string[]) => (
    <fieldset class="choice">
      <legend>{title}</legend>
      <div class="chips">
        {[...new Set([...all, ...ticked])].map((one) => (
          <label key={one}>
            <input type="checkbox" checked={may.includes(one)} onChange={(e) => turn(one, e.currentTarget.checked)} />
            {isUse(one) ? words.uses[one] : one === 'custom' ? together(items.value.map(({ name }) => name)) || kindWords(one) : kindWords(one as Kind)}
          </label>
        ))}
      </div>
    </fieldset>
  )
  return <>{chips(words.log, logs(), may.filter((one) => !isUse(one)))}{chips(words.use, uses(), may.filter(isUse))}<p class="why">{words.care}</p></>
}

type Way = keyof typeof ways
export const Key = ({ of }: { of: string }) => (Number(of) ? <Old of={of} /> : of in ways ? <New of={of as Way} /> : <Ways />)

function Ways() {
  useEffect(askBegan, [])
  const old = (one: PhoneInList) => <Line key={one.phone} name={usedSay(one)} onClick={() => open(`settings/key/${one.phone}`)}>{one.name}</Line>
  return (
    <Sheet title={words.title} kind="settings">
      {!reached.value && <p class="aside">{needsClover}</p>}
      {keys.value.some((one) => !isBegun(one)) && <section><h3>{words.has}</h3>{keys.value.filter((one) => !isBegun(one)).map(old)}</section>}
      {keys.value.some(isBegun) && <section>{keys.value.filter(isBegun).map(old)}</section>}
      <section>
        {Object.entries(ways).map(([way, { is, name, does }]) => <Line key={way} name={is} note={does} onClick={() => open(`settings/key/${way}`)}>{name}</Line>)}
      </section>
    </Sheet>
  )
}
// Clover only knows of its use since it last started. Of a key that was made a moment ago, more is known here: the steps
// for Siri or a sticker may not even have been begun.
export const isBegun = (one: PhoneInList) => one.seen === null && fresh.value.has(one.phone) && inSteps(one.name)
const usedSay = (one: PhoneInList) => (isBegun(one) ? words.begun : one.seen === null && fresh.value.has(one.phone) ? words.unused : seen(one))

function Old({ of }: { of: string }) {
  const one = useLasting(keys.value.find((is) => is.phone === Number(of)))
  const [steps, setSteps] = useState(false)
  if (!one) return null
  const line = `phone${one.phone}`
  if (steps) {
    return (
      <Sheet title={one.name} kind="settings">
        <Steps of={one.name} sent={fresh.value.get(one.phone) ?? ''} may={one.may ?? []} />
      </Sheet>
    )
  }
  return (
    <Sheet title={one.name} kind="settings">
      <p class="what">{usedSay(one)}</p>
      {inSteps(one.name) && <button class="quiet" onClick={() => setSteps(true)}>{stepWords.again}</button>}
      <p class="aside">{reached.value ? itself : needsClover}</p>
      <fieldset class="needs" disabled={!reached.value}>
        <Can may={one.may ?? []} onChange={(may) => void ask(line, async () => { access.value = await clover.api.changePhone(one.phone, { may }) })} />
        <Kept of={line} />
        <TakeOff phone={one} name={one.name} button={words.off} />
      </fieldset>
    </Sheet>
  )
}

function New({ of }: { of: Way }) {
  const isOther = of === 'other'
  const { name: thing, takes, first } = ways[of]
  const [name, setName] = useState<string>(isOther ? '' : thing)
  // To begin with, what most families want it for. Siri can take down a sentence.
  const [may, setMay] = useState<string[]>(() => (isOther ? [] : [
    ...logs().filter((one) => isFeed(one) || one === 'diaper' || one === 'sleep' || (one === 'note' && of === 'siri')), ...(of === 'home' ? uses() : ['care']),
  ]))
  const [made, setMade] = useState('')
  const [note, setNote] = useState<string>(words.once)
  const called = name.trim() || words.other
  const make = () => ask('key', async () => {
    // It logs for whoever made it. Home Assistant can't know who pressed its button.
    const { phone, key } = await clover.api.makeKey({ name: called, may, ...(me.value && thingOf(called) !== home ? { person: me.value } : {}) })
    fresh.value = new Map(fresh.value).set(phone, key)
    setMade(key)
    void lookWhoAsks()
  })
  if (made && inSteps(called)) return <Sheet title={called} kind="settings"><p class="aside">{stepWords.stay}</p><Steps of={called} sent={made} may={may} /></Sheet>
  if (made) {
    return (
      <Sheet title={called} kind="settings" foot={<button class="wide chief" onClick={() => setNote(copyWords(made) ? words.copied : words.cantCopy)}>{words.copy}</button>}>
        <p class="secret">{spelled(made)}</p>
        <p class="aside" role="status">{note}</p>
        {thingOf(called) === home ? <p class="aside">{words.home}</p> : <Steps of={called} sent={made} may={may} />}
      </Sheet>
    )
  }
  const foot = <><Kept of="key" /><button class="wide chief" disabled={!may.length || !reached.value} onClick={() => void make()}>{inSteps(thing) ? words.set(thing) : words.make}</button></>
  return (
    <Sheet title={thing} kind="settings" foot={foot}>
      <p class="aside">{reached.value ? takes : needsClover}</p>
      {reached.value && <p class="aside">{first}</p>}
      {isOther && <Fitted name={words.name} hint={words.hint} value={name} onSave={setName} onType={setName} />}
      <Can may={may} onChange={setMay} />
      {inSteps(thing) && <p class="aside">{words.here}</p>}
    </Sheet>
  )
}
