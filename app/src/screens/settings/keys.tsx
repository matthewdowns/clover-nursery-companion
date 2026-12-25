// Keys, so that Siri, stickers or Home Assistant can log and see things too. Each does only what was ticked.
// docs/v2/connect.md uses the same names for the ticks.
import { useEffect, useState } from 'preact/hooks'
import { isFeed, type Kind, type PhoneInList, type WayToFeed } from '../../core/index.ts'
import { several } from '../../children.ts'
import { clover, family, flowers, items, me, off } from '../../state.ts'
import { copyWords } from '../../ui/copy.ts'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { Card, Field, Main, Row } from '../../ui/kit.tsx'
import { kindWords } from '../../words/entries.ts'
import { itself, keyWords as words, needsClover, offline, spelled, together, ways } from '../../words/settings.ts'
import { stepWords } from '../../words/steps.ts'
import { lookWhoAsks } from '../join/asking.ts'
import { reached } from '../room/reading.ts'
import { askOnce, useRights } from './keep.ts'
import { Kept, useLasting } from './line.tsx'
import { TakeOff } from './person.tsx'
import { examples, Steps } from './steps.tsx'
import { askBegan, fresh, home, inSteps, isBegun, keys, seen, stickers, thingOf } from './who.ts'

const feeds: Partial<Record<WayToFeed, Kind[]>> = { bottle: ['bottle'], tube: ['tube', 'bottle'] }
const others: Kind[] = ['diaper', 'sleep', 'solids', 'pump', 'medicine', 'temperature', 'bath', 'tummy', 'note']
// What this family logs, and what its Clover has. Siri and stickers can only log what Clover has a word for.
const logs = (of: string) => [...(feeds[family.value.feeds] ?? ['breast', 'bottle']), ...others, ...(items.value.length ? ['custom' as const] : [])]
  .filter((one) => !off.value.has(one) && (!inSteps(of) || examples(of, [one]).all.length > 0))
const uses = (of: string) => ['care', ...(thingOf(of) === stickers ? [] : ['room']), ...(flowers.value.length && !inSteps(of) ? ['lights'] : [])]
const isUse = (one: string): one is keyof typeof words.uses => one in words.uses

// It logs for whoever made it. Home Assistant can't know who pressed its button.
async function create(name: string, may: string[]) {
  const made = await clover.api.makeKey({ name, may, ...(me.value && thingOf(name) !== home ? { person: me.value } : {}) })
  fresh.value = new Map(fresh.value).set(made.phone, made.key)
  void lookWhoAsks()
  return made
}

function Can({ of, may, onChange }: { of: string; may: readonly string[]; onChange: (may: string[]) => void }) {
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
  return <Card>{chips(words.log, logs(of), may.filter((one) => !isUse(one)))}{chips(words.use, uses(of), may.filter(isUse))}<p class="note">{words.care(several.value)}</p></Card>
}

type Way = keyof typeof ways
export const Key = ({ of }: { of: string }) => (Number(of) ? <Old of={of} /> : of in ways ? <New of={of as Way} /> : <Ways />)

function Ways() {
  useEffect(askBegan, [])
  const old = (one: PhoneInList) => <Row key={one.phone} name={one.name} note={usedSay(one)} onClick={() => open(`settings/key/${one.phone}`)} />
  return (
    <Sheet page title={words.title} kind="settings">
      {!reached.value && <p class="note">{needsClover}</p>}
      {keys.value.some((one) => !isBegun(one)) && <Card title={words.has}>{keys.value.filter((one) => !isBegun(one)).map(old)}</Card>}
      {keys.value.some(isBegun) && <Card>{keys.value.filter(isBegun).map(old)}</Card>}
      <Card title={words.add}>
        {Object.entries(ways).map(([way, { is, name, does }]) => <Row key={way} name={`${is}: ${name}`} note={does} onClick={() => open(`settings/key/${way}`)} />)}
      </Card>
    </Sheet>
  )
}
// Clover only knows of its use since it last started. Of a key that was made a moment ago, more is known here: the steps
// for Siri or a sticker may not even have been begun.
const usedSay = (one: PhoneInList) => (isBegun(one) ? words.begun : one.seen === null && fresh.value.has(one.phone) ? words.unused : seen(one))

function Old({ of }: { of: string }) {
  const one = useLasting(keys.value.find((is) => is.phone === Number(of)))
  const [steps, setSteps] = useState<number>() // Of this key: the page may have made a new one.
  const line = `phone${of}`
  const [may, change] = useRights(line, one ? [one] : [])
  if (!one) return null
  const renew = () => void askOnce('key', async () => setSteps((await create(one.name, one.may ?? [])).phone))
  if (steps) {
    return (
      <Sheet page title={one.name} kind="settings">
        <Card><Steps of={one.name} sent={fresh.value.get(steps) ?? ''} may={one.may ?? []} onRenew={renew} /></Card>
      </Sheet>
    )
  }
  return (
    <Sheet page title={one.name} kind="settings">
      <p>{usedSay(one)}</p>
      {inSteps(one.name) && examples(one.name, may).all.length > 0 && <button class="quiet" onClick={() => setSteps(one.phone)}>{stepWords.again}</button>}
      <p class="note">{reached.value ? itself : needsClover}</p>
      <fieldset class="needs" disabled={!reached.value}>
        <Can of={one.name} may={may} onChange={(may) => change({ may })} />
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
    ...logs(thing).filter((one) => isFeed(one) || one === 'diaper' || one === 'sleep' || (one === 'note' && of === 'siri')), ...(of === 'home' ? uses(thing) : ['care']),
  ]))
  const [made, setMade] = useState('')
  const [note, setNote] = useState<string>(words.once)
  const called = name.trim() || words.other
  if (made && inSteps(called)) return <Sheet page title={called} kind="settings"><p class="note">{stepWords.stay}</p><Card><Steps of={called} sent={made} may={may} /></Card></Sheet>
  if (made) {
    return (
      <Sheet page title={called} kind="settings" foot={<button class="wide chief" onClick={() => setNote(copyWords(made) ? words.copied : words.cantCopy)}>{words.copy}</button>}>
        <Card><p class="secret">{spelled(made)}</p><p class="note" role="status">{note}</p></Card>
        {thingOf(called) === home ? <p class="note">{words.home}</p> : <Card><Steps of={called} sent={made} may={may} /></Card>}
      </Sheet>
    )
  }
  const can = (inSteps(thing) ? examples(thing, may).all : may).length > 0
  const make = () => void askOnce('key', async () => setMade((await create(called, may)).key))
  const foot = <><Kept of="key" /><Main lacks={!reached.value ? offline : !can && first} onClick={make}>{inSteps(thing) ? words.set(thing) : words.make}</Main></>
  return (
    <Sheet page title={thing} kind="settings" foot={foot}>
      <p class="note">{reached.value ? takes : needsClover}</p>
      {reached.value && can && <p class="note">{first}</p>}
      {isOther && <Card><Field name={words.name} most={60} hint={words.hint} value={name} onType={setName} /></Card>}
      <Can of={thing} may={may} onChange={setMay} />
      {inSteps(thing) && <p class="note">{words.here}</p>}
    </Sheet>
  )
}
