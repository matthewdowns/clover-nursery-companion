// One entry to put right: the form it was logged with, filled in. Nothing changes until Save.
import { useEffect, useRef, useState } from 'preact/hooks'
import { several } from '../../children.ts'
import { edited, isFeed, partsBetween, type ApiError, type Entry, type EntrySet, type Kind } from '../../core/index.ts'
import { clover, items, local, may, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { ItsChild } from '../../ui/its.tsx'
import { Main, Row } from '../../ui/kit.tsx'
import { sheetNamed } from '../../ui/rest.ts'
import { open, shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { editing, endWords, foot, guessWords, headline, lost, plain } from '../../words/entry.ts'
import { more } from '../../words/more.ts'
import { refused } from '../../words/trouble.ts'
import { rewrite, takeAway } from '../care/acts.ts'
import { stop } from '../today/acts.ts'
import { endTimer } from '../today/row.tsx'
import { Apart } from './apart.tsx'
import { Foot } from './foot.tsx'
import { Extras, Main as Facts, said } from './parts.tsx'
import { Sides } from './sides.tsx'
import { Times, type Wrong } from './times.tsx'

// The entry as it is now. One that was removed, or is older than what's loaded, comes from Clover itself.
export function useEntry(id: string) {
  const seen = clover.entries.value.get(id)
  const [from, setFrom] = useState<{ entry?: Entry; why?: string }>({})
  const last = useRef<Entry | undefined>(undefined)
  if (seen) last.current = seen.entry
  const missing = !seen && !last.current
  useEffect(() => {
    if (!missing) return
    if (may.value) return setFrom({ why: lost.gone }) // A helper's phone has all that it may see.
    clover.api.history(id).then(async ({ versions }) => {
      const is = versions.at(-1)
      if (is && !is.removed) await clover.loadFrom(is.at)
      setFrom(is ? { entry: is } : { why: lost.gone })
    }, (e: Partial<ApiError>) => setFrom({ why: e.status ? lost.gone : lost.why }))
  }, [id, missing])
  return { seen, entry: seen?.entry ?? last.current ?? from.entry, why: from.why }
}

// These have a sheet of their own, by the first part of its name. One that was removed is shown here, with the way back.
const own: Partial<Record<Kind, string>> = {
  medicine: 'medicine', temperature: 'temperature', growth: 'growth', visit: 'doctor', letter: 'letter', first: 'first', heart: 'heart', turn: 'turn', photo: 'photo',
}

// On a helper's page the box of the child says what it is now, so there it needs no message of its own.
const put = (was: Entry, set: EntrySet) => rewrite(was, set, undefined, !!may.value)

export function EntrySheet({ id: address }: { id: string }) {
  const id = address.split('/')[0]!
  const known = useEntry(id)
  const Own = known.seen && sheetNamed(own[known.seen.entry.kind] ?? '')
  if (Own) return <Own id={id} />
  const { seen, entry, why } = known
  if (!entry) return <Sheet kind="logs" title={lost.title}>{why && <p class="aside">{why}</p>}</Sheet>
  return seen ? <Form key={id} is={entry} /> : <Deleted is={entry} />
}

const itemOf = (one: Entry) => (one.kind === 'custom' ? items.value.find((item) => item.id === one.d.what) : undefined)

// What was deleted, for as long as it can be brought back
function Deleted({ is }: { is: Entry }) {
  const [wrong, setWrong] = useState('')
  const putBack = async () => {
    const done = await clover.putBack(is.id)
    setWrong(done.ok ? '' : refused(done))
  }
  return (
    <Sheet
      kind="logs gone" title={plain(headline({ ...is, removed: true }, now.value, local.value, itemOf(is)))}
      foot={<>{wrong && <p class="amiss" role="alert">{wrong}</p>}<button class="wide chief" onClick={() => void putBack()}>{foot.putBack}</button></>}
    >
      <p class="deleted" role="status">{foot.removed}</p>
      <Foot entry={is} seen={undefined} />
      {!may.value && <p class="aside">{foot.kept}</p>}
    </Sheet>
  )
}

function Form({ is }: { is: Entry }) {
  const { id } = is
  const seen = clover.entries.value.get(id)
  const was = useRef(is).current // As the page found it. What the other parent changes meanwhile isn't written over.
  const wish = useRef<EntrySet>({}) // Only what somebody touched here
  const [, draw] = useState(0)
  const [amiss, setAmiss] = useState<Wrong>()
  const [wrong, setWrong] = useState('')
  const busy = useRef(false)
  const entry = edited(is, wish.current)
  const item = itemOf(is)
  const [adds, setAdds] = useState(() => said(is))
  const edit = ({ d, ...set }: EntrySet) => {
    wish.current = { ...wish.current, ...set, ...(d ? { d: { ...wish.current.d, ...d } } : {}) }
    setWrong('')
    draw((n) => n + 1)
  }
  const save = async () => {
    if (busy.current) return
    const set = wish.current
    if (!partsBetween(was, edited(was, set)).length) return shut()
    busy.current = true
    const done = await put(was, set)
    busy.current = false
    if (done.ok) return shut()
    setWrong(refused(done))
  }
  // Of what still runs, only the end is said here. What else was changed is kept first.
  const end = async () => {
    if (partsBetween(was, edited(was, wish.current)).length && !(await put(was, wish.current)).ok) return
    shut()
    if (isFeed(is.kind) || is.kind === 'sleep') void stop(is)
    else setTimeout(() => void endTimer(is), 350) // What comes next is a sheet of its own.
  }
  const guess = guessWords(is, local.value)
  return (
    <Sheet
      kind="logs" title={editing.title(is, item?.name)}
      foot={<>{wrong && <p class="amiss" role="alert">{wrong}</p>}<Main lacks={amiss} onClick={save}>{editing.save}</Main></>}
    >
      {seen?.held && <Apart seen={seen} />}
      {guess && <div class="sure"><p>{guess.words}</p><button onClick={() => void clover.edit(id, { assumed: null })}><Icon name="check" size={20} width={2.4} />{guess.yes}</button></div>}
      {several.value && <ItsChild entry={is} />}
      <Facts entry={entry} edit={edit} />
      {entry.kind === 'breast' && <Sides entry={entry} edit={edit} />}
      <Times entry={entry} edit={edit} amiss={setAmiss} />
      {is.running && <button class="wide" onClick={() => void end()}>{endWords(is, item?.name)}</button>}
      {is.kind !== 'note' && (
        <div class="extras">
          <button class="opener" aria-expanded={adds} onClick={() => setAdds(!adds)}><Icon name={adds ? 'minus' : 'plus'} size={20} />{editing.details}</button>
          {adds && <>{entry.kind === 'breast' && <Sides entry={entry} edit={edit} minutes />}<Extras entry={entry} edit={edit} /></>}
        </div>
      )}
      {is.kind === 'diaper' && <div class="rows"><Row icon="call" name={more.signs} onClick={() => open('signs')} /></div>}
      <button class="quiet" onClick={() => { void takeAway(is); shut() }}>{foot.remove}</button>
      <Foot entry={is} seen={seen} />
    </Sheet>
  )
}
