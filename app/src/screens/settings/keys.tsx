// Keys, so that Siri, stickers or Home Assistant can log and see things too. Each does only what was ticked.
// docs/v2/connect.md uses the same names for the ticks.
import { useState } from 'preact/hooks'
import { isFeed, type Kind, type WayToFeed } from '../../core/index.ts'
import { clover, family, flowers, items, me, off } from '../../state.ts'
import { copyWords } from '../../ui/copy.ts'
import { Choice } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { kindWords } from '../../words/entries.ts'
import { keyWords as words, needsClover, seenSay, spelled, together } from '../../words/settings.ts'
import { stepWords } from '../../words/steps.ts'
import { access, lookWhoAsks } from '../join/asking.ts'
import { reached } from '../room/reading.ts'
import { ask } from './keep.ts'
import { Fitted, Kept, useLasting } from './line.tsx'
import { TakeOff } from './person.tsx'
import { fresh, home, inSteps, siri, Steps, thingOf } from './steps.tsx'
import { keys } from './who.ts'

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

export const Key = ({ of }: { of: string }) => (of ? <Old of={of} /> : <New />)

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
      <p class="what">{seenSay(one)}</p>
      {inSteps(one.name) && <button class="quiet" onClick={() => setSteps(true)}>{stepWords.again}</button>}
      <fieldset class="needs" disabled={!reached.value}>
        <Can may={one.may ?? []} onChange={(may) => void ask(line, async () => { access.value = await clover.api.changePhone(one.phone, { may }) })} />
        <Kept of={line} />
        <TakeOff phone={one} name={one.name} button={words.off} />
      </fieldset>
    </Sheet>
  )
}

function New() {
  const [name, setName] = useState('')
  const [may, setMay] = useState<string[]>([])
  const [made, setMade] = useState('')
  const [note, setNote] = useState<string>(words.once)
  const called = name.trim() || words.other
  const pick = (thing: string) => {
    setName(thing)
    const most = logs().filter((one) => isFeed(one) || one === 'diaper' || one === 'sleep' || (one === 'note' && thing === siri)) // Siri can take down a sentence.
    setMay([...most, ...(thing === home ? uses() : ['care'])])
  }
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
  const foot = <><Kept of="key" /><button class="wide chief" disabled={!may.length || !reached.value} onClick={() => void make()}>{words.make}</button></>
  return (
    <Sheet title={words.title} kind="settings" foot={foot}>
      <p class="aside">{reached.value ? words.what : needsClover}</p>
      <Choice title={words.thing} options={words.things.map((one) => ({ value: one, name: one }))} value={words.things.find((one) => one === name)} onChange={pick} />
      <Fitted name={words.name} hint={words.hint} value={name} onSave={setName} onType={setName} />
      <Can may={may} onChange={setMay} />
      <p class="aside">{words.here}</p>
    </Sheet>
  )
}
