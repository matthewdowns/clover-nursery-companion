// Someone who's in: their name, what a helper may do and until when, and each of their phones
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { PhoneInList } from '../../core/index.ts'
import { clover, local, me, now, personAt } from '../../state.ts'
import { Lamp } from '../../ui/flowers.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { lower, offSay, people as words, seenSay, untilSay } from '../../words/settings.ts'
import { access } from '../join/asking.ts'
import { endsAt, Rights } from '../join/letin.tsx'
import { mays, sameName, type Length, type May } from '../join/rules.ts'
import { reached } from '../room/reading.ts'
import { ask, edit } from './keep.ts'
import { Fitted, Kept, useLasting } from './line.tsx'
import { isHere, isLast, isMine, phones, phonesOf } from './who.ts'

// Taking one off is a step of its own. It says what stays, and what goes.
export function TakeOff({ phone, name, button = words.off }: { phone: PhoneInList; name: string; button?: string }) {
  const [sure, setSure] = useState<boolean>()
  const here = useRef<HTMLButtonElement & HTMLParagraphElement>(null)
  // The button and the step take each other's place, so the focus goes along.
  useLayoutEffect(() => {
    if (sure === undefined) return
    here.current!.focus({ preventScroll: true })
    here.current!.parentElement!.scrollIntoView({ block: 'nearest' })
  }, [sure])
  const off = () => ask(`phone${phone.phone}`, async () => { access.value = await clover.api.removePhone(phone.phone) })
  if (!sure) return <button class="takes-off" ref={here} onClick={() => setSure(true)}>{button}</button>
  return (
    <div class="off">
      <p tabIndex={-1} ref={here}>{offSay(phone, name, isMine(phone))}</p>
      <div class="ways"><button class="wide chief" onClick={() => void off()}>{button}</button><button class="wide" onClick={() => setSure(false)}>{words.stay}</button></div>
    </div>
  )
}

function HelperMay({ phone, name }: { phone: PhoneInList; name: string }) {
  const [picked, setPicked] = useState<Length>()
  const length = phone.ends === null ? 'open' : picked === 'open' ? undefined : picked
  const has = phone.may ?? []
  const may = (Object.keys(mays) as May[]).filter((one) => mays[one].some((kind) => has.includes(kind)))
  const change = (some: { may?: string[]; ends?: number | null }) => ask('rights', async () => { access.value = await clover.api.changePhone(phone.phone, some) })
  const wish = (is: { may: May[]; length?: Length }) => {
    if (is.length && is.length !== length) {
      setPicked(is.length)
      return void change({ ends: endsAt(is.length) })
    }
    void change({ may: is.may.flatMap((one) => (may.includes(one) ? mays[one].filter((kind) => has.includes(kind)) : mays[one])) })
  }
  return <section><Rights wish={{ name: '', may, ...(length ? { length } : {}) }} onChange={wish} name={name || words.someone} /><Kept of="rights" /></section>
}

export function PersonPage({ of }: { of: string }) {
  const person = useLasting(personAt(Number(of)))
  if (!person) return null
  const { id, number, name, colour, shape } = person
  const all = phonesOf(number)
  const [helper] = all.filter((one) => one.role === 'helper').sort((a, b) => Number(!!a.waiting) - Number(!!b.waiting))
  return (
    <Sheet title={<Fitted name={words.name} value={name} onSave={(is) => { if (is) void edit('name', id, { name: is }) }} />} kind="settings">
      <Kept of="name" />
      <div class={`portrait ${isHere(number) ? 'here' : ''}`} data-flower={colour}>
        <Lamp shape={shape} />
        {number === me.value && <button class="quiet" onClick={() => open('settings/look')}>{words.flower}</button>}
        {helper?.ends && <p>{helper.ended ? (helper.waiting ? words.expired : words.over) : `${words.helps} ${lower(untilSay(helper.ends, now.value, local.value))}`}</p>}
      </div>
      {!reached.value && <p class="aside">{words.away}</p>}
      <fieldset class="needs" disabled={!reached.value}>
        {helper && <HelperMay phone={helper} name={name} />}
        <section>
          {all.map((one) => (
            <div class="written" key={one.phone}>
              <small>{one.waiting ? words.itsCode : (!sameName(one.name, name) && one.name) || words.phone}</small> <b>{isMine(one) ? words.thisPhone : seenSay(one)}</b>
              {isLast(one) ? <span class="why">{words.last}</span> : <TakeOff phone={one} name={name} {...(one.waiting ? { button: words.back } : {})} />}
              <Kept of={`phone${one.phone}`} />
            </div>
          ))}
        </section>
        {phones.value.length > 0 && !all.length && <button class="wide chief" onClick={() => open('join')}>{words.letIn}</button>}
      </fieldset>
    </Sheet>
  )
}
