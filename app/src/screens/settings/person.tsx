// Someone who's in: their name, what a helper may do and until when, and each of their phones
import { useEffect, useState } from 'preact/hooks'
import type { PhoneInList } from '../../core/index.ts'
import { clover, local, me, now, personAt } from '../../state.ts'
import { Lamp } from '../../ui/flowers.tsx'
import { open } from '../../ui/route.ts'
import { Card } from '../../ui/kit.tsx'
import { Opens } from '../../ui/opens.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { itself, lower, offSay, people as words, untilSay } from '../../words/settings.ts'
import { changeMay, letInFor } from '../../words/join.ts'
import { access } from '../join/asking.ts'
import { CareNotes, Ends, endsAt, mayInWords, Mays, Sees } from '../join/rights.tsx'
import { mays, sameName, type Length, type May } from '../join/rules.ts'
import { reached } from '../room/reading.ts'
import { ask, askOnce, edit, useRights } from './keep.ts'
import { Fitted, Kept, Sure, useLasting } from './line.tsx'
import { askBegan, codes, isHere, isLast, isMine, keepCodes, phones, phonesOf, seen } from './who.ts'

// Taking one off is a step of its own. It says what stays, and what goes.
export function TakeOff({ phone, name, button = phone.waiting ? words.back : words.off }: { phone: PhoneInList; name: string; button?: string }) {
  const off = () => ask(`phone${phone.phone}`, async () => { access.value = await clover.api.removePhone(phone.phone) })
  return <Sure class="takes-off" name={button} says={offSay(phone, name, isMine(phone))} {...(phone.waiting ? { not: words.keepCode } : {})} onDo={() => void off()} />
}

function HelperMay({ them, name }: { them: PhoneInList[]; name: string }) {
  const [picked, setPicked] = useState<Length>()
  const length = them[0]!.ends === null ? 'open' : picked === 'open' ? undefined : picked
  const [has, change] = useRights('rights', them)
  const may = (Object.keys(mays) as May[]).filter((one) => mays[one].some((kind) => has.includes(kind)))
  const allow = (is: May[]) => void change({ may: is.flatMap((one) => (may.includes(one) ? mays[one].filter((kind) => has.includes(kind)) : mays[one])) })
  const till = (is: Length) => {
    setPicked(is)
    void change({ ends: endsAt(is) })
  }
  const who = name || words.someone
  return (
    <>
      <Card><Ends name={who} length={length} isIn onChange={till} /></Card>
      <Opens name={changeMay(who)} note={mayInWords(may)}><Mays may={may} onChange={allow} /><Sees may={may} name={who} /></Opens>
      <CareNotes />
      <Kept of="rights" />
    </>
  )
}

// The code this phone made. Without it, a new one with the same rights takes its place.
function Code({ phone, name }: { phone: PhoneInList; name: string }) {
  const has = codes.value.some((one) => one.phone === phone.phone)
  const renew = () => askOnce(`phone${phone.phone}`, async () => {
    const ends = phone.ends && phone.ends <= now.value ? endsAt('day') : phone.ends ?? null
    const made = await clover.invite({ name: phone.name, person: phone.person!, may: phone.may ?? [], ends })
    keepCodes([...codes.value, { ...made, name, ends, at: now.value }])
    access.value = await clover.api.removePhone(phone.phone)
    open(`join/${made.phone}`)
  })
  return <button class="quiet" onClick={() => (has && !phone.ended ? open(`join/${phone.phone}`) : void renew())}>{has && !phone.ended ? words.showCode : words.newCode}</button>
}

export function PersonPage({ of }: { of: string }) {
  const person = useLasting(personAt(Number(of)))
  useEffect(askBegan, [])
  if (!person) return null
  const { id, number, name, colour, shape } = person
  const all = phonesOf(number)
  const helps = all.filter((one) => one.role === 'helper')
  const [helper] = helps
  return (
    <Sheet title={<Fitted name={words.name} value={name} onSave={(is) => { if (is) void edit('name', id, { name: is }) }} />} kind="settings">
      <Kept of="name" />
      <div class={`portrait ${isHere(number) ? 'here' : ''}`} data-flower={colour}>
        <Lamp shape={shape} />
        {number === me.value && <button class="quiet" onClick={() => open('settings/look/flower')}>{words.flower}</button>}
        {(helper?.ends || helper?.ended) && <p>{helper.ended ? (helper.waiting ? words.expired : words.over) : `${words.helps} ${lower(untilSay(helper.ends, now.value, local.value))}`}</p>}
      </div>
      <p class="aside">{reached.value ? itself : words.away}</p>
      <fieldset class="needs" disabled={!reached.value}>
        {helper && <HelperMay them={helper.ended ? [helper] : helps.filter((one) => !one.ended)} name={name} />}
        <section>
          {all.map((one) => (
            <div class="written" key={one.phone}>
              <small>{one.waiting ? words.itsCode : (!sameName(one.name, name) && one.name) || words.phone}</small> <b>{isMine(one) ? words.thisPhone : seen(one)}</b>
              {one.waiting ? <div class="codeways"><Code phone={one} name={name} /><TakeOff phone={one} name={name} /></div>
              : isLast(one) ? <span class="why">{words.last}</span> : <TakeOff phone={one} name={name} />}
              <Kept of={`phone${one.phone}`} />
            </div>
          ))}
        </section>
        {phones.value.length > 0 && !all.length && (
          <>
            <p class="aside" role="status">{words.noPhoneNow(name || words.someone)}</p>
            <button class="wide chief" onClick={() => open(`join/for${number}`)}>{letInFor(name || words.someone)}</button>
          </>
        )}
      </fieldset>
    </Sheet>
  )
}
