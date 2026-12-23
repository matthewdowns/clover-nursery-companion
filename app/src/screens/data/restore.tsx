// Putting entries back: choose a file, see what it adds, and only then start. Nothing that's on Clover changes. The
// core does the work and goes on after a reload, so what's shown while it's going is only how it stands.
import { signal } from '@preact/signals'
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { readBackup, type Choices, type Ready, type Restoring, type Row, type Unready } from '../../core/index.ts'
import { child, clover, keep, local, me, now, recall } from '../../state.ts'
import { takeIn } from '../../ui/photos.tsx'
import { shut } from '../../ui/route.ts'
import {
  addedSay, addingSay, addsSay, cantAsk, lackingSay, matchesSay, neverEnded, notAFile, pausedSay, photosSay, planSay, restoreWords, tallySay, troubleSay, unready, whoIs,
} from '../../words/data.ts'
import { percent } from '../../words/clover.ts'
import { title } from '../../words/entries.ts'
import { long, when } from '../../words/time.ts'
import { Unlit } from './box.tsx'
import { logged } from './days.ts'
import { LetIn } from './emptied.tsx'
import { Days } from './picture.tsx'
import { endsOf, nextQuestion } from './questions.ts'
import { cameOf, sumUp, type Sums } from './sums.ts'
import { Telling, type Told } from './telling.tsx'

const going = signal<Ready | undefined>(undefined) // What's being added, for the picture. A reload forgets it.
const begun = 'clover.restore' // Its sums are kept on the phone, so that it's told the same after a reload and in another tab.

export const Restore = ({ id }: { id: string }) => <Telling {...useRestore(id)} />

// `from` is where the entries come from: a file, or `copy` or `back` for the ones on this phone. If it isn't on a sheet
// but on a page, `onLeave` leads away from it.
export function useRestore(from: string, onLeave?: () => void): Told {
  const job = clover.restorer.state.value
  const choosing = useChoosing(from, !job, !!onLeave)
  const told = useProgress(job, onLeave)
  // Once it has begun, it never goes back to the plan, not even while it slides away.
  const last = useRef(told)
  if (told) last.current = told
  return last.current ?? choosing
}

const isPhotos = async (file: File) => file.type.startsWith('image/') || (await file.slice(0, 2).text()) === 'PK'

function Choose({ name, chief = true, onTake }: { name: string; chief?: boolean; onTake: (files: readonly File[]) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button class={`wide ${chief ? 'chief' : ''}`} onClick={() => input.current!.click()}>{name}</button>
      <input
        ref={input} type="file" multiple hidden
        onChange={(e) => {
          const files = [...(e.currentTarget.files ?? [])]
          e.currentTarget.value = '' // So the same one can be chosen again
          if (files.length) onTake(files)
        }}
      />
    </>
  )
}

// What's on Clover, and what's added to it
const useSorted = (ready: Ready | undefined) => useMemo(() => ready && { here: logged(ready.here.entries.values()), ...sumUp(ready) }, [ready])

type Planned = { ok: true; ready: Ready } | Unready | undefined

function useChoosing(from: string, free: boolean, onPage: boolean): Told {
  const last = useRef<() => Promise<Planned>>(async () => undefined)
  const [busy, setBusy] = useState(from && free ? restoreWords.comparing : '')
  const [said, setSaid] = useState<{ say: string; more: string }>()
  const [ready, setReady] = useState<Ready>()
  const [choices, setChoices] = useState<Choices>({})
  const sorted = useSorted(ready)

  const attempt = async (doing: string, work: () => Promise<Planned>) => {
    last.current = work
    setBusy(doing)
    setSaid(undefined)
    setReady(undefined)
    setChoices({})
    try {
      const it = await work()
      if (it?.ok) setReady(it.ready)
      else if (it && it.why !== 'trouble' && it.why !== 'changed') setSaid(unready(it.why))
    } catch {
      setSaid(cantAsk)
    }
    setBusy('')
  }
  const plan = async (file: Blob): Promise<Planned> => {
    const read = await readBackup(file).catch(() => null) // One that's still in the cloud, for example
    if (!read?.ok) return void setSaid(notAFile[read?.why ?? 'unreadable'])
    setBusy(restoreWords.comparing)
    return clover.restorer.plan(read.file)
  }
  const take = (files: readonly File[]) => attempt(restoreWords.reading, async () => {
    for (const one of files) if (!(await isPhotos(one).catch(() => false))) return plan(one)
    return void setSaid(photosSay(await takeIn(files)))
  })
  useEffect(() => {
    if (!free) return
    if (from === 'back') void attempt(restoreWords.comparing, () => clover.restorer.planBack())
    if (from === 'copy') {
      void attempt(restoreWords.comparing, async () => {
        const copy = await clover.copyBackup()
        return copy ? plan(copy.file) : { ok: false, why: 'nothing' }
      })
    }
  }, [])

  const question = ready && nextQuestion(ready, choices)
  if (question) {
    const choose = (number: number | 'none') => {
      const next = question.answer(number)
      setChoices(next)
      setReady(clover.restorer.choose(ready, next))
    }
    const you = question.who === 'you'
    return {
      say: you ? restoreWords.whoAreYou : whoIs(question.name), more: you ? restoreWords.whoMore : from ? restoreWords.onIt : restoreWords.inIt,
      children: (
        <div class="candidates">
          {question.options.map(({ number, name }) => <button key={number} class="wide" onClick={() => choose(number)}>{name}</button>)}
          <button class="wide" onClick={() => choose('none')}>{you ? restoreWords.notMe : restoreWords.nobody}</button>
        </div>
      ),
    }
  }
  if (ready && sorted) {
    const { summary, file, back } = ready
    const { here, fresh, sums } = sorted
    const phone = back || !!from
    const start = async () => {
      setBusy(restoreWords.comparing)
      going.value = ready
      keep(begun, sums)
      const it = await clover.restorer.start(ready, { anyway: true }).catch(() => null)
      if (it && !it.ok && it.why === 'changed') return attempt(restoreWords.comparing, last.current)
      if (!it?.ok) {
        setReady(undefined)
        setSaid(it && it.why !== 'trouble' ? unready(it.why) : cantAsk)
      }
      setBusy('')
    }
    const lines = [...planSay({ ...sums, unknown: summary.unknown, waiting: back ? clover.waiting.value : 0 }, file.unreadable, local.value), ...matchesSay([...ready.children, ...ready.people])]
    const adds = summary.adds + summary.updates > 0
    return {
      ...(file.trouble ? troubleSay(file.trouble, fresh.length, local.value) : { say: addsSay(fresh.length, phone, local.value) }),
      // A phone that was on another Clover goes on with this one, even if it has nothing to add.
      foot: (
        <>
          {adds || back
            ? <button class="wide chief" disabled={!!busy} onClick={() => void start()}>{!adds ? restoreWords.goOn : file.trouble ? restoreWords.addAnyway : restoreWords.add}</button>
            : !file.trouble && !onPage && <button class="wide chief" onClick={shut}>{restoreWords.done}</button>}
          {file.trouble && <Choose name={restoreWords.other} chief={!adds} onTake={(files) => void take(files)} />}
        </>
      ),
      children: (
        <>
          <Days here={here} added={fresh} />
          {fresh.length > 0 && here.length > 0 && <ul class="legend"><li class="added">{phone ? restoreWords.onPhone : restoreWords.inFile}</li><li>{restoreWords.onClover}</li></ul>}
          {lines.length > 0 && <ul class="tells">{lines.map((one) => <li key={one}>{one}</li>)}</ul>}
        </>
      ),
    }
  }
  const { say, more } = busy ? { say: busy, more: '' } : said ?? { say: restoreWords.pick, more: restoreWords.pickMore }
  return {
    say, more,
    foot: busy ? undefined
      : said === cantAsk ? <button class="wide chief" onClick={() => void attempt(restoreWords.comparing, last.current)}>{restoreWords.retry}</button>
      : !from && <><Choose name={said ? restoreWords.other : restoreWords.choose} onTake={(files) => void take(files)} />{!child.value && <LetIn />}</>,
    children: (
      <>
        {!busy && !from && !child.value && <p class="tells">{restoreWords.noFile}</p>}
        {onPage && <Unlit />}
      </>
    ),
  }
}

// ---- Once it has begun ----

// Photos aren't on Clover, so those that this person took come from a file of their own.
function useLacking(over: boolean): number {
  useEffect(() => { if (over) void Promise.all([clover.photos.open(), clover.loadKinds('photo')]) }, [over])
  const here = clover.photos.names.value
  if (!over || !here) return 0
  return [...clover.entries.value.values()].filter(({ entry }) => entry.kind === 'photo' && entry.by === me.value && entry.d.file && !here.has(entry.d.file)).length
}

function useProgress(job: Restoring | null, onLeave?: () => void): Told | undefined {
  const [refused, setRefused] = useState<Row[]>([])
  const [took, setTook] = useState('')
  const ready = going.value
  const sorted = useSorted(ready)
  const over = job?.state === 'over'
  const lacking = useLacking(over)
  useEffect(() => { if (over && job.tally.refused) void clover.restorer.rows('refused').then(setRefused) }, [over])
  if (!job) return undefined
  const { state, why, part, tally, thinned, asks, waiting, lasting } = job
  const sums = sorted?.sums ?? recall<Sums>(begun)
  const came = cameOf(tally, sums)
  const picture = sorted ? <Days here={sorted.here} added={sorted.fresh} back={came.back} /> : onLeave && <Unlit />

  const leave = async () => {
    shut()
    onLeave?.()
    await clover.restorer.dismiss()
    going.value = undefined
    keep(begun, null)
  }
  const [ask] = asks
  if (state === 'asking' && ask) {
    const last = ask.versions[ask.versions.length - 1]!
    return {
      ...neverEnded(ask, now.value, local.value),
      foot: <button class="wide" onClick={() => void clover.restorer.answer(ask.i, 'leaveOut')}>{restoreWords.leaveOut}</button>,
      children: (
        <div class="chips">
          {endsOf(last, now.value).map(({ minutes, end }) => <button key={minutes} onClick={() => void clover.restorer.answer(ask.i, { end })}>{long(minutes)}</button>)}
        </div>
      ),
    }
  }
  if (over) {
    const lines = tallySay(came, thinned, local.value)
    return {
      say: addedSay(came.back, local.value),
      foot: (
        <>
          <button class="wide chief" onClick={() => void leave()}>{restoreWords.done}</button>
          {lacking > 0 && <Choose name={restoreWords.photos} chief={false} onTake={(files) => void takeIn(files).then((it) => setTook(photosSay(it).say))} />}
        </>
      ),
      children: (
        <>
          {picture}
          {(took || lacking > 0) && <p class="tells" role="status">{took || lackingSay(lacking)}</p>}
          {lines.length > 0 && <ul class="tells">{lines.map((one) => <li key={one}>{one}</li>)}</ul>}
          {refused.length > 0 && <ul class="others">{refused.map(({ id, versions }) => { const one = versions[versions.length - 1]!; return <li key={id}>{title(one)}, {when(one.at, now.value, local.value)}</li> })}</ul>}
        </>
      ),
    }
  }
  const sofar = addingSay(came.back, sums, local.value)
  const paused = state === 'paused' ? pausedSay(why!, sofar) : undefined
  const stuck = why === 'otherClover' || why === 'notAllowed'
  return {
    quiet: !paused,
    say: paused?.say ?? sofar,
    more: paused?.more ?? (waiting ? restoreWords.waits : came.back === sums?.fresh ? restoreWords.compares : lasting ? restoreWords.goes : restoreWords.stay),
    foot: paused
      ? <div class="halves"><button class="wide" onClick={() => void leave()}>{restoreWords.leave}</button>{!stuck && <button class="wide chief" onClick={() => void clover.restorer.goOn()}>{restoreWords.goOn}</button>}</div>
      : <button class="wide" onClick={() => void clover.restorer.stop()}>{restoreWords.stop}</button>,
    children: (
      <>
        {picture}
        <label class="of-file"><span>{job.back ? restoreWords.copy : restoreWords.file}</span> <span>{percent(part)}</span><progress max={1} value={part} /></label>
      </>
    ),
  }
}
