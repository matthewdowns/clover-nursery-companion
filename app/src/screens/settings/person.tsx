// Someone who's in: their name, what a helper may do and until when, and each of their phones
import { useEffect, useState } from 'preact/hooks'
import type { PhoneInList } from '../../core/index.ts'
import { clover, family, flowers, local, me, now, people, personAt } from '../../state.ts'
import { open as go } from '../../ui/route.ts'
import { Card, Field } from '../../ui/kit.tsx'
import { Opens } from '../../ui/opens.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { lookWord, lower, offSay, people as words, untilSay } from '../../words/settings.ts'
import { changeMay, letInFor } from '../../words/join.ts'
import { sentences } from '../../words/entries.ts'
import { access } from '../join/asking.ts'
import { Bed } from '../join/me.tsx'
import { CareNotes, Ends, endsAt, mayInWords, Mays, Sees } from '../join/rights.tsx'
import { light } from '../join/save.ts'
import { mays, sameName, type Length, type May } from '../join/rules.ts'
import { reached } from '../room/reading.ts'
import { ask, askOnce, edit, useRights } from './keep.ts'
import { Kept, Sure, useLasting } from './line.tsx'
import { askBegan, codes, isLast, isMine, keepCodes, phones, phonesOf, seen } from './who.ts'

// Taking one off is a step of its own. It says what stays, and what goes.
export function TakeOff({ phone, name, button = phone.waiting ? words.back : words.off }: { phone: PhoneInList; name: string; button?: string }) {
  const off = () => ask(`phone${phone.phone}`, async () => { access.value = await clover.api.removePhone(phone.phone) })
  return <Sure class="quiet" name={button} says={offSay(phone, name, isMine(phone))} {...(phone.waiting ? { not: words.keepCode } : {})} onDo={() => void off()} />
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
    go(`join/${made.phone}`)
  })
  return <button class="wide" onClick={() => (has && !phone.ended ? go(`join/${phone.phone}`) : void renew())}>{has && !phone.ended ? words.showCode : words.newCode}</button>
}

export function PersonPage({ of, open }: { of: string; open?: string | undefined }) {
  const person = useLasting(personAt(Number(of)))
  useEffect(askBegan, [])
  if (!person) return null
  const { id, number, name } = person
  const all = phonesOf(number)
  const helps = all.filter((one) => one.role === 'helper')
  const [helper] = helps
  return (
    <Sheet page title={name || words.someone} kind="settings">
      {(helper?.ends || helper?.ended) && <p class="note">{helper.ended ? (helper.waiting ? words.expired : words.over) : `${words.helps} ${lower(untilSay(helper.ends, now.value, local.value))}`}</p>}
      {!reached.value && <p class="note">{words.away}</p>}
      <Card><Field name={words.name} most={60} value={name} onSave={(is) => { if (is) void edit('name', id, { name: is }) }} /><Kept of="name" /></Card>
      <fieldset class="needs" disabled={!reached.value}>
        {helper && <HelperMay them={helper.ended ? [helper] : helps.filter((one) => !one.ended)} name={name} />}
      </fieldset>
      {number === me.value && (
        <Opens name={words.flower} isOpen={open === 'flower'}>
          <Bed title={words.flower} value={person} onPick={({ colour, shape }) => { void edit('flower', id, { colour, shape }); if (family.value.flowers) light(colour) }} />
          <p class="note">{sentences(lookWord.flowerWhy, flowers.value.length > 0 && lookWord.glows, people.value.length > 1 && lookWord.taken)}</p>
          <Kept of="flower" />
        </Opens>
      )}
      <fieldset class="needs" disabled={!reached.value}>
        {all.map((one) => (
          <Card key={one.phone} title={one.waiting ? words.itsCode : (!sameName(one.name, name) && one.name) || words.phone}>
            <p>{isMine(one) ? words.thisPhone : seen(one)}</p>
            {one.waiting && <Code phone={one} name={name} />}
            {isLast(one) ? <p class="note">{words.last}</p> : <TakeOff phone={one} name={name} />}
            <Kept of={`phone${one.phone}`} />
          </Card>
        ))}
        {phones.value.length > 0 && !all.length && (
          <Card>
            <p role="status">{words.noPhoneNow(name || words.someone)}</p>
            <button class="wide chief" onClick={() => go(`join/for${number}`)}>{letInFor(name || words.someone)}</button>
          </Card>
        )}
      </fieldset>
    </Sheet>
  )
}
