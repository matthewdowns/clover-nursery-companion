// The sheet `join`, on a parent's phone: someone asks to join, or needs a way in
import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { ApiError, type Person } from '../../core/index.ts'
import { clover, flowers, line, me, people } from '../../state.ts'
import { Lamp } from '../../ui/flowers.tsx'
import { Flower } from '../../ui/icons.tsx'
import { Choice, Field, Group, Row } from '../../ui/kit.tsx'
import { drawn } from '../../ui/qr.ts'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import * as words from '../../words/join.ts'
import { Phrase } from './ask.tsx'
import { access, followAsking } from './asking.ts'
import { endOf, likely, mays, sameName, type Length, type May } from './rules.ts'
import { newPerson } from './save.ts'

interface Wish {
  name: string
  may: May[]
  length: Length
}
const { lengths } = words
const lengthNames = Object.keys(lengths) as Length[]

const Rights = ({ wish, onChange, named }: { wish: Wish; onChange: (wish: Wish) => void; named: boolean }) => (
  <>
    {!named && <Field name={words.theirName} value={wish.name} most={40} onType={(name) => onChange({ ...wish, name })} onSave={(name) => onChange({ ...wish, name })} first />}
    <fieldset class="choice">
      <legend>{words.canLog}</legend>
      <div class="chips">
        {(Object.keys(mays) as May[]).filter((one) => one !== 'lights' || flowers.value.length).map((one) => (
          <label key={one}>
            <input type="checkbox" checked={wish.may.includes(one)} onChange={(e) => onChange({ ...wish, may: e.currentTarget.checked ? [...wish.may, one] : wish.may.filter((is) => is !== one) })} />
            {words.mayWords[one]}
          </label>
        ))}
      </div>
    </fieldset>
    <Choice title={words.howLong} options={lengthNames.map((value) => ({ value, name: lengths[value] }))} value={wish.length} onChange={(length) => onChange({ ...wish, length })} />
  </>
)

const address = 'clover.local'

// Always dark on light, or phones can't read it. `name` says where it leads.
function QR({ text, name }: { text: string; name: string }) {
  const { size, d } = drawn(text)
  return <svg class="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={name} shape-rendering="crispEdges"><path d={d} /></svg>
}

export function LetIn() {
  const [wish, setWish] = useState<Wish>({ name: '', may: ['feeds', 'diapers', 'sleep'], length: 'day' })
  const [helper, setHelper] = useState(false)
  const [who, setWho] = useState<Person>() // The helper, if it's someone that Clover knows
  const [other, setOther] = useState(false) // The name isn't who it seems to be.
  const [made, setMade] = useState<{ phone: number; code: string; name: string }>()
  const [came, setCame] = useState<{ name: string; is?: Person | undefined }>()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [also, setAlso] = useState('') // Its address without a name, for phones that can't find names
  useEffect(followAsking, [])
  useEffect(() => void clover.api.hello().then(({ addresses }) => setAlso(addresses[0] ?? ''), () => undefined), [])

  const { phones, requests: [request] } = access.value ?? { phones: [], requests: [] }
  const act = async (work: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setNote('')
    try {
      await work()
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      setNote(error.code === 'not_found' ? words.gaveUp : error.code === 'full' ? words.noRoom : words.noAnswer)
    }
    setBusy(false)
  }
  const rights = () => ({ may: wish.may.flatMap((one) => mays[one]), ends: endOf(wish.length, line.value.utc, clover.dayStart.value) })
  const letIn = (name: string, is?: Person, more = {}) => act(async () => {
    access.value = await clover.api.allow(request!.request, is?.number ?? (await newPerson(name)), more)
    setCame({ name, is })
  })
  const refuse = () => act(async () => {
    access.value = await clover.api.refuse(request!.request)
    if (!access.value.requests.length) shut()
  })
  // Someone who came as a helper before comes as one again.
  const helps = (one: Person) => phones.some((phone) => phone.person === one.number && phone.role === 'helper')
  const pick = (one: Person) => {
    if (!helps(one)) return void letIn(one.name, one)
    setWho(one)
    setHelper(true)
  }
  const makeCode = () => act(async () => {
    const name = wish.name.trim()
    if (!name) return document.querySelector<HTMLElement>('.letin .field input')!.focus()
    const is = people.value.find((one) => sameName(one.name, name) && helps(one))
    setMade({ name, ...(await clover.invite({ name, person: is?.number ?? (await newPerson(name)), ...rights() })) })
  })

  // Once the phone is in, there's nothing left to do here.
  const used = made && phones.some((one) => one.phone === made.phone && !one.waiting) ? made.name : came?.name
  useEffect(() => {
    if (!used) return
    const timer = setTimeout(shut, 2400)
    return () => clearTimeout(timer)
  }, [used])

  // All of it is one sheet, which only changes what it shows.
  const show = (page: string, title: string, children: ComponentChildren, foot?: ComponentChildren) => {
    return <Sheet title={title} kind="letin" foot={foot}><Page key={page}>{children}</Page></Sheet>
  }
  const say = (usual: string) => <p class="aside" role="status">{note || usual}</p>
  const main = (name: string, onClick: () => void) => <button class="wide chief" aria-busy={busy} onClick={onClick}>{name}</button>

  if (used) {
    const is = came?.is ?? people.value.find((one) => sameName(one.name, used))
    return show('in', words.isIn(used), <div class="came" data-flower={is?.colour ?? 'amber'}><Lamp shape={is?.shape ?? 'round'} /></div>)
  }
  if (made) {
    const link = `${address}/#join=${made.code}`
    return show('code', words.codeFor(made.name), <><p class="code">{made.code.replace(/^(.{4})/, '$1 ')}</p><QR text={`http://${link}`} name={words.leadsTo(link)} />{say(words.howToUse(made.name))}</>, main(words.done, shut))
  }
  if (helper) {
    const name = request && (who?.name ?? request.name)
    return show('helper', name ?? words.aHelper, <><Rights wish={wish} onChange={setWish} named={!!name} />{say(words.helperSees)}</>,
      name ? main(words.letThemIn(name), () => void letIn(name, who, { role: 'helper', ...rights() })) : main(words.makeCode, () => void makeCode()))
  }
  if (!request) {
    return show('door', words.letSomeoneIn, <><QR text={`http://${address}`} name={words.leadsTo(address)} /><p class="code">{address}{also && <small>{words.orAddress(also)}</small>}</p>{say(words.onTheirPhone)}</>,
      <button class="wide" onClick={() => setHelper(true)}>{words.helperNeeds}</button>)
  }
  const { name, phrase } = request
  const is = other ? undefined : likely(name, people.value, phones)
  const no = <button class="wide" onClick={() => void refuse()}>{is ? words.dont : words.dontLet}</button>
  return show(`asks${request.request}`, words.wantsIn(name), (
    <>
      <p class="same"><Phrase words={phrase} /></p>
      {say(words.theseWords)}
      {is ? <button class="quiet" onClick={() => setOther(true)}>{words.notThem(name)}</button> : (
        <Group title={words.whoIsIt}>
          {people.value.filter((one) => one.number > 0).sort((a, b) => a.number - b.number).map((one) => (
            <Row key={one.id} name={one.name} note={one.number === me.value ? words.thatsYou : undefined} sign={<span data-flower={one.colour}><Flower shape={one.shape} /></span>} onClick={() => pick(one)} />
          ))}
          <Row name={words.anotherParent} note={words.parentCan} onClick={() => void letIn(name)} />
          <Row name={words.aHelper} note={words.helperCan} onClick={() => setHelper(true)} />
        </Group>
      )}
    </>
  ), is ? <div class="ways">{main(words.letThemIn(name), () => pick(is))}{no}</div> : no)
}

// What was tapped is gone on the next page, so the title takes the focus.
function Page({ children }: { children: ComponentChildren }) {
  useEffect(() => { if (document.activeElement === document.body || document.activeElement?.tagName === 'DIALOG') document.querySelector<HTMLElement>('.letin h2')!.focus({ preventScroll: true }) }, [])
  return <div class="page-in">{children}</div>
}
