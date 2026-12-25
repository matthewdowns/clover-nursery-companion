// A health text, large, with whoever there is to call, and whose words they are
import type { ComponentChildren } from 'preact'
import { onlyName } from '../../children.ts'
import { contactsOf } from '../../core/index.ts'
import { clover, family, local, me, nameOf, now } from '../../state.ts'
import { Call, Unreviewed } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { addDoctor, callDoctor, callName, callOutOfHours, inUk, inUs, numbers, whereAreYou } from '../../words/care.ts'
import { checkedOn, gettingOld, saidBy, type Line, type Source, type Told } from '../../words/health.ts'

// `alone` leaves out the number for the night, where there's only room for one.
export function CallDoctor({ alone = false }: { alone?: boolean }) {
  const { doctor, outOfHours } = contactsOf(clover.single('contacts'))
  return (
    <>
      {doctor?.phone ? <Call name={callDoctor(onlyName.value)} number={doctor.phone} note={[doctor.name, doctor.phone].filter(Boolean).join(', ')} /> : clover.state.value.you?.role === 'parent' && <button class="wide" onClick={() => open('settings/contacts')}>{addDoctor}</button>}
      {outOfHours?.phone && !alone && <Call name={callOutOfHours(outOfHours.name)} number={outOfHours.phone} note={outOfHours.phone} />}
    </>
  )
}

// The other parents, if the family gave their numbers
export function otherParents() {
  const mine = nameOf(me.value)
  return contactsOf(clover.single('contacts')).parents.filter((one) => one.phone && one.name !== mine)
}
export const CallOthers = () => <>{otherParents().map((one) => <Call key={one.phone} name={callName(one.name)} number={one.phone} />)}</>

// A number of three digits is in the name already.
export const CallLine = ({ name, number, url, note }: Line) =>
  number ? <Call name={name} number={number} note={[number.length > 3 && number, note].filter(Boolean).join('\n')} />
  : <a class="wide call" href={url} target="_blank" rel="noreferrer"><span>{name}{note && <small>{note}</small>}</span></a>

// The pages it's from. A tap shows them, and after a year the day they were read shows by itself.
export function From({ from }: { from: readonly Source[] }) {
  if (!from.length) return null
  const old = gettingOld(from, now.value, local.value)
  return (
    <details class="from">
      <summary>{saidBy(from)}{old && `. ${old}`}<span class="unseen">: {from.map((one) => one.page).join(', ')}</span></summary>
      <ul>
        {from.map((one) => <li key={one.url}><a href={one.url} target="_blank" rel="noreferrer">{one.page}<small>{checkedOn(one.checked, local.value)}</small></a></li>)}
      </ul>
    </details>
  )
}

interface Props {
  told: Told
  title?: string
  doctor?: boolean // With the family's own number
  list?: boolean // Of signs, where one is enough
  marked?: boolean // The top of its page says that no doctor has reviewed it.
  children?: ComponentChildren
}
const Signs = ({ of = [] }: { of: readonly string[] | undefined }) => (of.length ? <ul class="warns">{of.map((one) => <li key={one}>{one}</li>)}</ul> : null)

export const Calls = ({ lines, doctor = true }: { lines: readonly Line[]; doctor?: boolean }) => <div class="calls">{lines.map((one) => <CallLine key={one.name} {...one} />)}{doctor && <CallDoctor />}</div>

// Where the first sentence stands somewhere else already, whoever there is to call comes first.
export function HealthCard({ told: { lead, then, signs, lines, calls, from }, title, doctor = false, list = false, marked = false, children }: Props) {
  const all = (doctor || calls.length > 0) && <Calls lines={calls} doctor={doctor} />
  return (
    <section class="health">
      {title && <h3>{title}</h3>}
      {lead ? <p class="lead">{lead}</p> : all}
      {then && <p>{then}</p>}
      <Signs of={list ? lines : signs} />
      {!list && lines.map((one) => <p key={one}>{one}</p>)}
      {children}
      {lead && all}
      {!marked && <Unreviewed small />}
      <From from={from} />
    </section>
  )
}

// Until somebody has said where they live, one tap says it for the whole family.
export function Country() {
  if (family.value.country || clover.state.value.you?.role !== 'parent') return null
  const live = (country: string) => void clover.share('family', { country })
  return (
    <>
      <p>{whereAreYou}</p>
      <div class="chips"><button onClick={() => live('US')}>{inUs}</button><button onClick={() => live('GB')}>{inUk}</button></div>
    </>
  )
}

// It's always there, whatever was logged. The numbers to call are behind it.
export const HealthLine = ({ told: { lead, then, signs, lines, calls, from }, open = false }: { told: Told; open?: boolean }) => (
  <details class="worth" open={open}>
    <summary><b>{lead}</b>{then}<Signs of={signs} /><u>{numbers}</u></summary>
    {lines.map((one) => <p key={one}>{one}</p>)}
    <Calls lines={calls} />
    <Unreviewed small />
    <From from={from} />
  </details>
)
