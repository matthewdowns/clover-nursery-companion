// The sheet `join`, on a parent's phone: someone asks to join, or needs a way in
import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { ApiError, type AccessList, type Person } from '../../core/index.ts'
import { lineAt } from '../../day/line.ts'
import { address, clover, flowers, items, local, me, now, people } from '../../state.ts'
import { Lamp } from '../../ui/flowers.tsx'
import { Flower } from '../../ui/icons.tsx'
import { Choice, Field, Group, Row } from '../../ui/kit.tsx'
import { drawn } from '../../ui/qr.ts'
import { rest } from '../../ui/press.ts'
import { open as openSheet, place, shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { unbroken } from '../../words/clover.ts'
import * as words from '../../words/join.ts'
import { pages, people as peopleWords } from '../../words/settings.ts'
import { Phrase } from './ask.tsx'
import { clockTime, when } from '../../words/time.ts'
import { access, asking, followAsking, know } from './asking.ts'
import { endOf, likely, mays, phoneName, sameName, type Length, type May } from './rules.ts'
import { newPerson } from './save.ts'
import { codes, keepCodes, type Code } from '../settings/who.ts'

interface Wish {
  name: string
  may: May[]
  length?: Length // Without one, it ends when it did.
}
const lengthNames = Object.keys(words.lengths) as Length[]
export const endsAt = (length: Length) => endOf(length, lineAt(now.value, clover.zone.value).utc, clover.dayStart.value)

// `name` is whose they are, if that's known. Otherwise it's asked for first. `isIn` when this changes what they have.
export function Rights({ wish, onChange, name, isIn }: { wish: Wish; onChange: (wish: Wish) => void; name?: string | undefined; isIn?: boolean }) {
  const [sees, never] = words.helperSees(name ?? (wish.name.trim() || undefined), wish.may.includes('notes'))
  return (
    <>
      {!name && <Field name={words.theirName} value={wish.name} most={40} onType={(name) => onChange({ ...wish, name })} onSave={(name) => onChange({ ...wish, name })} first />}
      <fieldset class="choice">
        <legend>{words.canLog(name ?? wish.name.trim())}</legend>
        <div class="chips">
          {(Object.keys(mays) as May[]).filter((one) => one === 'lights' ? flowers.value.length : one === 'custom' ? items.value.length : true).map((one) => (
            <label key={one}>
              <input type="checkbox" checked={wish.may.includes(one)} onChange={(e) => onChange({ ...wish, may: e.currentTarget.checked ? [...wish.may, one] : wish.may.filter((is) => is !== one) })} />
              {words.mayWords[one]}
            </label>
          ))}
        </div>
      </fieldset>
      <p class="aside">{sees} <button class="word" onClick={() => openSheet('settings/how')}>{words.careNotes}</button></p>
      <p class="aside">{never}</p>
      <Choice title={isIn ? words.howLongNow(name!) : words.howLong(name ?? wish.name.trim())} options={lengthNames.map((value) => ({ value, name: words.lengths[value](clockTime(endsAt('day')!, local.value)) }))} value={wish.length} onChange={(length) => onChange({ ...wish, length })} />
      <p class="aside">{words.everyDay(wish.length !== 'open')}</p>
    </>
  )
}

// Always dark on light, or phones can't read it. `name` says where it leads.
function QR({ text, name }: { text: string; name: string }) {
  const { size, d } = drawn(text)
  return <svg class="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={name} shape-rendering="crispEdges"><path d={d} /></svg>
}

// A finger that's on its way to a button doesn't hit the one that has just come in its place.
const restFoot = () => {
  const foot = document.querySelector('.letin > .foot')
  if (foot) rest(foot)
}

// Opened for someone who has no phone (`for2`), for the code of a phone (`7`), or for `helper`
export function LetIn({ id }: { id: string }) {
  const whose = people.value.find((one) => `for${one.number}` === id)
  const [wish, setWish] = useState<Wish>({ name: whose?.name ?? '', may: ['feeds', 'diapers', 'sleep', 'notes'], length: 'day' })
  const [helper, setHelper] = useState<'invited' | 'asked' | undefined>(id === 'helper' ? 'invited' : undefined)
  const [who, setWho] = useState<Person>() // The helper, if it's someone that Clover knows
  const [other, setOther] = useState(false) // The name isn't who it seems to be.
  const [made, setMade] = useState<Code | undefined>(() => codes.value.find((one) => String(one.phone) === id))
  const [came, setCame] = useState<{ name: string; is?: Person | undefined; no?: boolean }>() // `no`: it was declined.
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [full, setFull] = useState(false)
  const [also, setAlso] = useState('') // Its address without a name, for phones that can't find names
  useEffect(followAsking, [])
  useEffect(() => void clover.api.hello().then(({ addresses }) => setAlso(addresses[0] ?? ''), () => undefined), [])

  const { phones, requests } = access.value ?? { phones: [], requests: [] }
  // Nobody gets in whose two words weren't on the screen. So this page is about one request and never slides on to another
  // that waits, and while a parent invites a helper it isn't about any. The others are a button that says so.
  const [about, setAbout] = useState<number>()
  const [passed, setPassed] = useState(0) // Up to this one they were waiting when the page's own was gone.
  const first = about ?? (helper || made ? undefined : requests.find((one) => one.request > passed)?.request)
  useEffect(() => setAbout(first), [first])
  // While Clover answers, the page stays what it was: the request may be gone from the list already.
  const open = useRef<AccessList['requests'][number] & { phones: number[] } | undefined>(undefined)
  const request = requests.find((one) => one.request === first) ?? (busy ? open.current : undefined)
  const next = requests.find((one) => one.request !== first)
  // The other parent may answer first, or the phone gives up. A phone that was let in is on the list a moment later.
  useEffect(() => {
    const last = open.current
    if (request) {
      if (request.request !== last?.request) {
        setNote('')
        restFoot()
      }
      open.current = { ...request, phones: phones.map((one) => one.phone) }
    } else if (last && !came) {
      if (phones.some((one) => !last.phones.includes(one.phone) && one.name === last.name)) {
        know(phones)
        setCame({ name: last.name })
      } else if (first !== undefined) {
        begin()
        setAbout(undefined)
        setPassed(Math.max(last.request, ...requests.map((one) => one.request)))
        setNote(words.gaveUp)
      }
    }
  }, [access.value, request])
  const begin = () => {
    setHelper(undefined)
    setWho(undefined)
    setOther(false)
  }
  const act = async (work: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setNote('')
    try {
      await work()
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      if (error.code === 'full') setFull(true)
      else setNote(error.code === 'not_found' ? words.gaveUp : words.noAnswer)
    }
    setBusy(false)
  }
  const rights = () => ({ may: wish.may.flatMap((one) => mays[one]), ends: endsAt(wish.length ?? 'day') })
  // If Clover goes out of reach halfway, a second try doesn't add them twice.
  const added = useRef(new Map<string, number>())
  const someoneNew = async (name: string) => {
    const number = added.current.get(name) ?? (await newPerson(name, !!helper || undefined))
    added.current.set(name, number)
    return number
  }
  const letIn = (name: string, is?: Person, more = {}) => act(async () => {
    // Nobody new comes into the family for a phone that gave up meanwhile.
    if (!is) access.value = await clover.api.access()
    if (!asking.value.some((one) => one.request === request!.request)) throw new ApiError('not_found', 404, '')
    know(phones, Date.now() + 600_000)
    access.value = await clover.api.allow(request!.request, is?.number ?? (await someoneNew(name)), more)
    setCame({ name, is })
  })
  const refuse = (name: string) => act(async () => {
    access.value = await clover.api.refuse(request!.request)
    setCame({ name, no: true })
  })
  // Someone who came as a helper before comes as one again.
  const helps = (one: Person) => one.helps || phones.some((phone) => phone.person === one.number && phone.role === 'helper')
  const pick = (one: Person) => {
    if (!helps(one)) return void letIn(one.name, one)
    setWho(one)
    setHelper('asked')
  }
  const makeCode = () => act(async () => {
    const name = wish.name.trim()
    if (!name) {
      setNote(words.theirsFirst)
      return document.querySelector<HTMLElement>('.letin .field input')!.focus()
    }
    const is = people.value.find((one) => sameName(one.name, name) && helps(one))
    const has = rights()
    const it = { name, at: now.value, ends: has.ends, ...(await clover.invite({ name: phoneName(name), person: is?.number ?? (await someoneNew(name)), ...has })) }
    keepCodes([...codes.value, it])
    setMade(it)
  })

  // Once the phone is in, there's nothing left to do here.
  const used = made && phones.some((one) => one.phone === made.phone && !one.waiting) ? made.name : came?.name
  useEffect(() => {
    if (!used) return
    const timer = setTimeout(shut, came?.no ? 5000 : 2400)
    return () => clearTimeout(timer)
  }, [used])

  // All of it is one sheet, which only changes what it shows.
  const show = (page: string, title: string, children: ComponentChildren, foot?: ComponentChildren) => {
    return <Sheet title={title} kind="letin" foot={foot}><Page key={page}>{children}</Page></Sheet>
  }
  const say = (usual: string) => <p class="aside" role="status">{note || unbroken(usual)}</p>
  const main = (name: string, onClick: () => void) => <button class="wide chief" aria-busy={busy} onClick={onClick}>{name}</button>
  const goBack = <button class="quiet" onClick={() => { restFoot(); begin() }}>{words.back}</button>
  const asksToo = next && (
    <button class="wide" onClick={() => { begin(); setMade(undefined); setAbout(next.request) }}>{words.showAsk(next.name)}</button>
  )

  if (used) {
    if (came?.no) return show('in', words.isOut(used), <p class="aside">{words.afterAll}</p>)
    const is = came?.is ?? people.value.find((one) => sameName(one.name, used))
    return show('in', words.isIn(used), <div class="came" data-flower={is?.colour ?? 'amber'}><Lamp shape={is?.shape ?? 'round'} /></div>)
  }
  if (made) {
    const link = `${address}/#join=${made.code}`
    return show('code', words.codeFor(made.name), <><p class="code">{made.code.replace(/^(.{4})/, '$1 ')}</p><QR text={`http://${link}`} name={words.leadsTo(link)} />{say(words.howToUse(made.name, address))}<p class="aside">{words.codeEnds(when(Math.min(made.at + 7 * 86400, made.ends ?? Infinity), now.value, local.value))}</p><p class="aside">{words.accessEnds(made.name, made.ends ? when(made.ends, now.value, local.value) : '')}</p>{id !== String(made.phone) && <p class="aside">{words.seeAgain(made.name)}</p>}</>, <>{asksToo}{main(words.done, shut)}</>)
  }
  if (full) {
    const phonesOpen = place.value.over.at(-2) === 'settings/people'
    return show('full', words.stops.full[0], <p>{words.noRoom}</p>, main(pages.people, phonesOpen ? shut : () => { setFull(false); openSheet('settings/people') }))
  }
  if (helper === 'invited' || (helper && request)) {
    const name = helper === 'asked' && request ? who?.name ?? request.name : undefined
    return show('helper', name ? words.asHelper(name) : words.invite, <><Rights wish={wish} onChange={setWish} name={name} />{say('')}</>,
      <>{asksToo}{name ? main(words.letThemIn, () => void letIn(name, who, { role: 'helper', ...rights() })) : main(words.makeCode, () => void makeCode())}{id !== 'helper' && goBack}</>)
  }
  if (!request) {
    const title = whose ? words.letInFor(whose.name) : words.letSomeoneIn
    const helping = !whose || helps(whose)
    if (clover.state.value.link === 'away') return show('door', title, <p class="aside">{peopleWords.away}</p>)
    return show('door', title, <><QR text={`http://${address}`} name={words.leadsTo(address)} /><p class="code">{address}{also && <small>{words.orAddress(also)}</small>}</p><ol class="steps">{words.waysIn(!!also, whose?.name).map((one) => <li key={one}>{unbroken(one)}</li>)}</ol>{whose && <p class="aside">{words.staysTheirs(whose.name)}</p>}<p class="aside">{words.sameAddress(!!also)}</p>{helping && <p class="aside">{words.helperWhy}</p>}{say('')}</>,
      (helping || next) && <>{asksToo}{helping && <button class="wide" onClick={() => setHelper('invited')}>{words.helperNeeds}</button>}</>)
  }
  const is = other ? undefined : likely(request.name, people.value, phones)
  const name = is?.name ?? request.name
  // Before anyone has said who they are, it can only be this phone's own app on the Home Screen.
  const own = !people.value.some((one) => one.number > 0)
  const yes = is ? () => pick(is) : own ? () => void letIn(name) : undefined
  const no = <button class="wide" onClick={() => void refuse(name)}>{yes ? words.dont : words.dontLet}</button>
  return show(`asks${request.request}`, words.wantsIn(name), (
    <>
      <p class="same"><Phrase words={request.phrase} /></p>
      {say(words.theseWords)}
      {is ? <button class="quiet" onClick={() => setOther(true)}>{words.notThem}</button> : !own && (
        <Group title={words.whoIsIt}>
          {people.value.filter((one) => one.number > 0).sort((a, b) => a.number - b.number).map((one) => (
            <Row key={one.id} name={one.name} note={one.number === me.value ? words.thatsYou : undefined} sign={<span data-flower={one.colour}><Flower shape={one.shape} /></span>} onClick={() => pick(one)} />
          ))}
          <Row name={words.anotherParent} note={words.parentCan} onClick={() => void letIn(name)} />
          <Row name={words.aHelper} note={words.helperCan} onClick={() => setHelper('asked')} />
        </Group>
      )}
    </>
  ), yes ? <div class="ways">{main(words.letThemIn, yes)}{no}</div> : <>{no}{other && goBack}</>)
}

// Each page starts at its top. What was tapped is gone from it, so the title takes the focus, or the first thing to fill in.
function Page({ children }: { children: ComponentChildren }) {
  const page = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    page.current!.parentElement!.scrollTop = 0
    ;(page.current!.querySelector<HTMLElement>('[autofocus]') ?? document.querySelector<HTMLElement>('.letin h2')!).focus({ preventScroll: true })
  }, [])
  return <div class="page-in" ref={page}>{children}</div>
}
