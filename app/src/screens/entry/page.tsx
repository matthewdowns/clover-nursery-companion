// One entry: what happened in large letters, and everything about it to touch and change. Each touch saves by itself.
import { useEffect, useRef, useState } from 'preact/hooks'
import { isFeed, type ApiError, type Entry, type Kind, type Outcome, type Receipt } from '../../core/index.ts'
import { otherSide, sideOf } from '../../day/log.ts'
import { clover, items, local, may, me, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { ItsChild } from '../../ui/its.tsx'
import { rest as pause } from '../../ui/press.ts'
import { rest as everything } from '../../ui/rest.ts'
import { open, shut, swap } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { titleInside } from '../../words/entries.ts'
import { endWords, foot, guessWords, headline, lost, plain, rest, times, type Part } from '../../words/entry.ts'
import { amountAsk } from '../../words/feed.ts'
import { clockTime } from '../../words/time.ts'
import { refused } from '../../words/trouble.ts'
import { Apart } from './apart.tsx'
import { copied, Foot } from './foot.tsx'
import { Details } from './parts.tsx'
import { setOf, spanOf, tidy, type Span } from './spells.ts'
import { Late, Timeline, When } from './times.tsx'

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

const tones: Partial<Record<Kind, string>> = { solids: 'fed', pump: 'fed', milk: 'fed', sleep: 'slept', diaper: 'changed', note: 'written' }
const typed: Record<string, string> = { ml: 'amount', value: 'custom' } // The sheet with digits for a fact in the headline

// A fact that can be typed is a button.
export const Headline = ({ parts, type }: { parts: Part[]; type?: (of: string) => (() => void) | undefined }) => (
  <>
    {parts.map((one) => {
      if (typeof one === 'string') return one
      const onClick = type?.(one.of)
      return onClick ? <button class="told" aria-label={amountAsk.change(one.words)} onClick={onClick}>{one.words}<Icon name="edit" /></button> : one.words
    })}
  </>
)

// These have a sheet of their own, by the first part of its name. One that was removed is shown here, with the way back.
const own: Partial<Record<Kind, string>> = {
  medicine: 'medicine', temperature: 'temperature', growth: 'growth', visit: 'doctor', letter: 'letter', first: 'first', heart: 'heart', turn: 'turn', photo: 'photo',
}

export function EntrySheet({ id }: { id: string }) {
  const known = useEntry(id)
  const Own = known.seen && everything.value?.sheets[own[known.seen.entry.kind] ?? '']
  return Own ? <Own id={id} /> : <General id={id} known={known} />
}

function General({ id, known: { seen, entry: is, why } }: { id: string; known: ReturnType<typeof useEntry> }) {
  const turn = useRef(0)
  const [draft, setDraft] = useState<Entry>()
  const [wrong, setWrong] = useState('')
  const [last, setLast] = useState<Receipt>() // The last change made here, to take back
  const [told, tell] = useState('') // What the last change made of it, for a screen reader
  const [first] = useState(copied.value?.id === id ? copied.value : undefined) // If this one is its copy
  useEffect(() => { copied.value = undefined }, [])
  const was = useRef<number>(undefined) // As the page found it
  if (is) was.current ??= Math.max(1, is.rev)
  if (!is) return <Sheet kind="entry" title={lost.title}>{why && <p class="aside">{why}</p>}</Sheet>

  const time = now.value
  const entry = draft ?? is // With what a finger moves at this moment
  const span = spanOf(entry, time)
  const item = is.kind === 'custom' ? items.value.find((one) => one.id === is.d.what) : undefined
  const removed = !seen
  const parts = headline(removed ? { ...entry, removed } : entry, time, local.value, item)

  const act = async (work: Promise<Outcome>) => {
    const mine = (turn.current += 1)
    const done = await work
    if (mine === turn.current) setDraft(undefined) // Or the next tap is on its way, and what it shows stays.
    setWrong(done.ok ? '' : refused(done))
    if (done.ok) {
      setLast(done.receipt)
      tell(done.receipt.after.removed ? foot.removed : plain(headline(done.receipt.after, time, local.value, item)))
    }
    return done
  }
  const undo = !seen?.held && last?.before && !last.before.removed && !last.after.removed
    ? { does: last.before.running && !last.after.running ? foot.resume(is) : foot.undoChange, act: () => void act(clover.undo(last)).then(() => setLast(undefined)) }
    : undefined
  const edit = (set: Parameters<typeof clover.edit>[1], was?: Entry) => void act(clover.edit(id, set, was))
  // What's below moves up, or the button becomes its opposite. A second quick tap would meet that.
  const once = (e: Event, work: Promise<Outcome>) => {
    pause(e.currentTarget as Element)
    void act(work)
  }
  // A running one that was pulled back has stopped there.
  const keep = (next: Span | undefined) => {
    if (!next) return setDraft(undefined)
    const good = tidy(next)
    setDraft(shown(is, good))
    void act(is.running && !good.running ? clover.stop(id, good.end) : clover.edit(id, setOf(good)))
  }

  const guess = guessWords(is, local.value)
  const flows = is.kind === 'bottle' || is.kind === 'tube' // Its line is for how much, not for how long.
  const side = is.kind === 'breast' && is.running ? sideOf(is) : undefined
  const saved = seen?.save === 'saved' && (last || (is.rev > was.current! && is.editedBy === me.value)) // Also on a page above this one
  return (
    <Sheet
      kind={`entry ${isFeed(is.kind) ? 'fed' : tones[is.kind] ?? ''} ${removed ? 'gone' : ''} ${plain(parts).length > 40 ? 'long' : ''}`}
      title={<Headline parts={parts} type={(of) => (typed[of] && !removed ? () => open(`${typed[of]}/${id}`) : undefined)} />}
      foot={(
        <>
          {wrong && <p class="wrong" role="alert"><Icon name="warning" size={22} />{wrong}</p>}
          {removed ? (
            <>
              <p class="deleted">{foot.removed}</p>
              <div class="both"><button class="wide" onClick={() => void act(clover.putBack(id))}>{foot.putBack}</button><button class="wide chief" onClick={shut}>{foot.done}</button></div>
            </>
          ) : <button class="wide chief call" onClick={shut}><span>{foot.done}{saved && <small>{foot.saved}</small>}</span></button>}
        </>
      )}
    >
      {seen?.held && <Apart seen={seen} />}
      {first && !removed && (
        <div class="sure" role="status">
          <p>{foot.again(titleInside(is, item?.name), clockTime(is.at, local.value))}</p>
          <button onClick={() => void act(clover.undo(first.receipt)).then((done) => done.ok && swap(`entry/${first.of}`))}>{foot.undo}</button>
        </div>
      )}
      {!removed && guess && (
        <div class="sure"><p>{guess.words}</p><button onClick={() => edit({ assumed: null })}><Icon name="check" size={20} width={2.4} />{guess.yes}</button></div>
      )}
      <div class="its" inert={removed}>
        <ItsChild entry={is} />
        <When entry={entry} edit={edit} />
        {is.running && (
          <div class="ends">
            <button class="wide" onClick={(e) => once(e, clover.stop(id))}>{endWords(is, item?.name)}</button>
            {side && <button class="wide" onClick={(e) => once(e, clover.switchSide(id, otherSide(side)))}>{rest.switch(otherSide(side))}</button>}
          </div>
        )}
        {span && !flows && <div><h3>{times.drag}</h3><Timeline base={spanOf(is, time)!} span={span} entry={is} draft={(next) => setDraft(shown(is, next))} keep={keep} /></div>}
        {is.running && <Late entry={is} edit={edit} stop={(e, end) => once(e, clover.stop(id, end))} />}
        <Details entry={entry} edit={edit} draft={setDraft} />
      </div>
      <Foot entry={is} seen={seen} act={act} undo={undo} />
      <p class="unseen" role="status">{told}</p>
    </Sheet>
  )
}

// The entry with what someone is moving at this moment
function shown(is: Entry, { at, end, running, sides }: Span): Entry {
  const { end: _, running: __, ...rest } = is
  return { ...rest, at, ...(running ? { running } : { end }), d: { ...is.d, ...(sides.length ? { sides } : {}) } } as Entry
}
