// A phone that isn't in yet. It asks the phones that are, or has a code.
import { useSignal } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import { names } from '../../children.ts'
import { ApiError } from '../../core/index.ts'
import { clover, local, nameOf, people } from '../../state.ts'
import { Flower, Icon } from '../../ui/icons.tsx'
import { dial } from '../../ui/kit.tsx'
import { unbroken } from '../../words/clover.ts'
import * as words from '../../words/join.ts'
import { clockTime } from '../../words/time.ts'
import { open } from '../../ui/route.ts'
import { signs } from '../../words/care.ts'
import { notesFrom } from '../../words/helper.ts'
import { Steps } from '../data/button.tsx'
import { dropCalls, late } from '../helper/late.ts'
import { Ask, Moment, Phrase, startTyping, TypedName, Way } from './ask.tsx'
import { askAgain, asked, askToJoin, busy, goOn, lookForAnswer, sendCode, stop, stopAsking, stopped, wrong } from './joining.ts'
import { answers, most, Picture, waits } from './picture.tsx'
import type { Stop } from './rules.ts'
import { newPerson } from './save.ts'
import { goBack, goTo, step, useWay } from './way.ts'

const every = 2500 // Milliseconds between two looks for an answer

function Who({ name, onType }: { name: string; onType: (words: string) => void }) {
  const ask = () => (name.trim() ? void askToJoin(name.trim()) : startTyping(words.nameFirst))
  return (
    <Ask title={words.whoIsThere} why={words.joinWhy} answers={<><button class="main" aria-busy={busy.value} onClick={ask}>{words.askToJoin}</button><button class="other" onClick={() => goTo('code')}>{words.haveCode}</button></>}>
      <TypedName name={words.yourName} value={name} onType={onType} onDone={ask} own />
    </Ask>
  )
}

// Eight digits. The last one sends them. After a wrong code the next digit starts a new one.
function Code({ isNew, code, onType }: { isNew: boolean; code: string; onType: (code: string) => void }) {
  const type = (typed: string) => {
    const digits = typed.replace(/\D/g, '').slice(0, 8)
    onType(digits)
    wrong.value = false
    if (digits.length === 8 && digits !== code) void sendCode(digits)
  }
  useEffect(() => { if (wrong.value) document.querySelector<HTMLInputElement>('.naming input')!.select() }, [wrong.value])
  return (
    <Ask
      title={words.typeCode} why={<span role="status">{unbroken(wrong.value ? words.wrongCode(isNew) : isNew ? words.newCode : words.helperCode)}</span>}
      answers={
        <>
          <button class="main" aria-busy={busy.value} onClick={() => (code.length === 8 ? void sendCode(code) : startTyping(words.codeFirst))}>{words.goOn}</button>
          {isNew && <button class="other" onClick={() => goTo('nocode')}>{words.noCode}</button>}
        </>
      }
    >
      <div class="naming">
        <input
          value={code.replace(/^(.{4})(?=.)/, '$1 ')} aria-label={words.code} placeholder={words.eightDigits} inputMode="numeric" autoComplete="one-time-code" enterKeyHint="done"
          onInput={(e) => type(e.currentTarget.value)}
        />
      </div>
    </Ask>
  )
}

// The page that had the code is long closed.
const NoCode = () => (
  <Ask title={words.getCode} why={words.getCodeWhy} answers={<button class="main" onClick={() => goBack('code')}>{words.typeCode}</button>}>
    <div class="body"><Steps last={words.codeThere} /></div>
  </Ask>
)

// Once a helper's time is over: whom they can call, and what they can still read
const ToCall = () => late.value?.calls.length ? (
  <div class="tocall">
    {late.value.calls.map(({ words: name, phone, chief }) => <a key={phone + name} class={chief ? 'main' : 'other'} href={dial(phone)}><Icon name="call" size={22} />{name}</a>)}
  </div>
) : null
const ToRead = () => late.value ? (
  <div class="body tocall">
    <button class="other" onClick={() => open('signs')}>{signs}</button>
    {late.value.cards.length > 0 && <button class="other" onClick={() => open('howto')}>{notesFrom(late.value.parents)}</button>}
  </div>
) : null

function Asked() {
  const { phrase, name, at } = asked.value!
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    let over = false
    const later = () => { timer = setTimeout(async () => { await lookForAnswer(); if (!over) later() }, every) }
    later()
    return () => { over = true; clearTimeout(timer) }
  }, [])
  const away = clover.state.value.link === 'away'
  return (
    <Ask lead={words.sentAt(clockTime(at / 1000, local.value))} title={<Phrase words={phrase} />} answers={<><ToCall /><button class="other" onClick={stopAsking}>{words.stopAsking}</button></>}>
      <p class="aside" role="status">{away ? words.stillTrying : words.letIn(name)}</p>
      <ToRead />
    </Ask>
  )
}

function Stopped({ why, until, again }: { why: Stop; until: number; again: () => void }) {
  const left = useSignal(Math.ceil((until - Date.now()) / 1000))
  useEffect(() => {
    if (why !== 'wait') return
    const timer = setInterval(() => {
      left.value = Math.ceil((until - Date.now()) / 1000)
      if (left.value <= 0) goOn()
    }, 1000)
    return () => clearInterval(timer)
  }, [])
  const [title, more, name] = words.stops[why]
  return (
    <Ask
      title={title}
      answers={why === 'wait' ? undefined : <><button class="main" onClick={again}>{name}</button>{why !== 'away' && <button class="other" onClick={() => { goOn(); goTo('code') }}>{words.haveCode}</button>}</>}
    >
      <p class="aside">{why === 'wait' ? words.waitFor(Math.max(1, left.value)) : more}</p>
    </Ask>
  )
}

// It was in before: a parent took it off, its cookie is gone, or a helper's time is up. What it still holds isn't lost.
function Gone({ ended }: { ended: boolean }) {
  const kept = clover.waiting.value + clover.held.value.length
  const [copy, setCopy] = useState<{ url: string; name: string }>()
  useEffect(() => {
    let url: string | undefined
    if (kept) void clover.copyBackup().then((one) => { if (one) setCopy({ url: (url = URL.createObjectURL(one.file)), name: one.name }) })
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [kept > 0])
  const { ends } = clover.state.value.you ?? {}
  const still = late.value
  useEffect(() => { if (!ended) dropCalls() }, [])
  // A parent can add time on their own phone, and then it goes on here.
  useEffect(() => {
    if (!ended) return
    const timer = setInterval(() => document.visibilityState === 'visible' && void clover.sync.poke('hello'), 15_000)
    return () => clearInterval(timer)
  }, [ended])
  const ask = () => (still?.name ? void askToJoin(still.name) : goTo('who'))
  return (
    <Ask
      title={ended ? words.over(ends, clover.now(), local.value) : words.offClover} why={ended ? words.overMore(still?.parents) : words.offMore}
      answers={
        <>
          <ToCall />
          <button class={still?.calls.length ? 'other' : 'main'} aria-busy={busy.value} onClick={ask}>{ended ? words.askForTime : words.askToJoin}</button>
          {copy && <a class="other" href={copy.url} download={copy.name}>{words.saveCopy}</a>}
        </>
      }
    >
      {kept > 0 && <p class="aside">{words.stillHolds(kept, ended, !!copy)}</p>}
      <ToRead />
    </Ask>
  )
}

// Someone held the button on Clover, so it doesn't know who came in. Or they put a backup back, and said they're nobody in it.
export function Which() {
  const [name, setName] = useState('')
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)
  const iAm = async (person: number | Promise<number>) => {
    if (sending) return
    setSending(true)
    try {
      await clover.iAm(await person)
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      setFailed(true)
    }
    setSending(false)
  }
  const add = () => (name.trim() ? void iAm(newPerson(name)) : startTyping(words.nameFirst))
  const note = failed && <p class="aside" role="status">{words.notKept}</p>
  if (step.value === 'else') {
    return (
      <Ask title={words.whoIsThis} why={words.nameWhy} answers={<button class="main" aria-busy={sending} onClick={add}>{words.thatsMe}</button>}>
        <TypedName name={words.yourName} value={name} onType={setName} onDone={add} own />{note}
      </Ask>
    )
  }
  return (
    <Ask
      lead={words.lookingAfter(names.value)} title={words.chooseName} why={words.nameWhy}
      answers={
        <>
          <div class="pick many people">
            {people.value.filter((one) => one.number).sort((a, b) => a.number - b.number).map((one) => <button key={one.id} class="main" data-flower={one.colour} onClick={() => void iAm(one.number)}><Flower shape={one.shape} size={30} />{one.name}</button>)}
          </div>
          <button class="other" onClick={() => goTo('else')}>{words.someoneElse}</button>
        </>
      }
    >{note}</Ask>
  )
}

// `onLeave` leads back to what this phone still has of another Clover.
export function Join({ onLeave }: { onLeave?: () => void }) {
  const { access, claimed, records, you } = clover.state.value
  const link = clover.linkJoin.value
  const [name, setName] = useState(() => nameOf(you?.person))
  const [code, setCode] = useState('')
  const first = records !== 'other' && (access === 'removed' || access === 'ended') ? 'gone' : claimed === false ? 'code' : 'who'
  useWay(first)
  useEffect(() => {
    if (link?.state === 'failed') void stop(link.error).then(() => { if (wrong.value && step.value !== 'code') goTo('code') })
  }, [link])

  const at = ['code', 'nocode', 'who'].includes(step.value) ? step.value : first
  const page = clover.asksWho.value ? 'which' : link?.state === 'going' ? 'going' : asked.value ? 'asked' : stopped.value ? 'stopped' : at
  answers.value = page === 'asked' || page === 'going' ? 1 : 0
  waits.value = answers.value > 0
  most.value = 9
  const back = page === 'stopped' ? goOn : (page === 'which' ? step.value === 'else' : page === at && at !== first) ? () => goBack(first) : page === at ? onLeave : undefined
  const again = () => {
    goOn()
    if (link?.state === 'failed') goTo('code') // A code from a link isn't kept.
    else if (at === 'code') { if (code.length === 8) void sendCode(code) } else askAgain()
  }
  return (
    <main class="asking" data-step={page}>
      <Picture />
      <Way.Provider value={{ back }}>
        {page === 'which' ? <Which /> : page === 'going' ? <Moment />
          : page === 'asked' ? <Asked /> : page === 'stopped' ? <Stopped {...stopped.value!} again={again} /> : page === 'code' ? <Code isNew={claimed === false} code={code} onType={setCode} /> : page === 'nocode' ? <NoCode />
            : page === 'gone' ? <Gone key={access} ended={access === 'ended'} /> : <Who name={name} onType={setName} />}
      </Way.Provider>
    </main>
  )
}
