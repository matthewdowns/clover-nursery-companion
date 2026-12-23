// Putting entries back: choose a file, see what it adds, and only then start. Nothing that's on Clover changes. The
// core does the work and goes on after a reload, so what's shown while it's going is only how it stands.
import { signal } from '@preact/signals'
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { readBackup, type Choices, type Ready, type Restoring, type Row, type Unready } from '../../core/index.ts'
import { clover, local, now } from '../../state.ts'
import { takeIn } from '../../ui/photos.tsx'
import { shut } from '../../ui/route.ts'
import {
  addedSay, addingSay, addsSay, cantAsk, matchSay, neverEnded, notAFile, pausedSay, photosSay, planSay, restoreWords, tallySay, unready, whoIs,
} from '../../words/data.ts'
import { percent } from '../../words/clover.ts'
import { title } from '../../words/entries.ts'
import { long, when } from '../../words/time.ts'
import { Unlit } from './box.tsx'
import { isSetting, logged } from './days.ts'
import { Days } from './picture.tsx'
import { backBy, endsOf, nextQuestion } from './questions.ts'
import { Telling, type Told } from './telling.tsx'

const going = signal<Ready | undefined>(undefined) // What's being added, for the picture. A reload forgets it.

export const Restore = ({ id }: { id: string }) => <Telling {...useRestore(id)} />

// `from` is where the entries come from: a file, or `copy` or `back` for the ones on this phone. If it isn't on a sheet
// but on a page, `onStart` says what comes after that.
export function useRestore(from: string, onStart?: () => void): Told {
  const job = clover.restorer.state.value
  const choosing = useChoosing(from, !job, onStart)
  return useProgress(job) ?? choosing
}

const isPhotos = async (files: readonly File[]) =>
  files.every((one) => one.type.startsWith('image/')) || (await files[0]!.slice(0, 2).text()) === 'PK'

// Names and settings are entries too, but nobody would call them that.
const namesIn = ({ items }: Ready) => items.filter(({ kind, was }) => !was && kind && isSetting(kind)).length

// What's on Clover, what's added to it, and how many of the file stay as they are
function sort(ready: Ready) {
  const { source, here, summary } = ready
  const all = logged(source.versions)
  const fresh = all.filter((one) => !here.entries.has(one.id))
  return { here: logged(here.entries.values()), fresh, same: Math.max(0, all.length - fresh.length - summary.updates) }
}
const useSorted = (ready: Ready | undefined) => useMemo(() => (ready ? sort(ready) : { here: [], fresh: [], same: undefined }), [ready])

type Planned = { ok: true; ready: Ready } | Unready | undefined

function useChoosing(from: string, free: boolean, onStart?: () => void): Told {
  const input = useRef<HTMLInputElement>(null)
  const last = useRef<() => Promise<Planned>>(async () => undefined)
  const [busy, setBusy] = useState(from && free ? restoreWords.comparing : '')
  const [said, setSaid] = useState<{ say: string; more: string }>()
  const [ready, setReady] = useState<Ready>()
  const [choices, setChoices] = useState<Choices>({})
  const { here, fresh, same = 0 } = useSorted(ready)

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
    const read = await readBackup(file)
    if (!read.ok) return void setSaid(notAFile[read.why])
    setBusy(restoreWords.comparing)
    return clover.restorer.plan(read.file)
  }
  const take = (files: readonly File[]) => attempt(restoreWords.reading, async () => {
    if (!(await isPhotos(files))) return plan(files[0]!)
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
  if (ready) {
    const { summary, file, back } = ready
    const phone = back || !!from
    const start = async () => {
      setBusy(restoreWords.comparing)
      const it = await clover.restorer.start(ready, { anyway: true }).catch(() => null)
      if (it?.ok) {
        going.value = ready
        onStart?.()
      } else if (it?.why === 'changed') return attempt(restoreWords.comparing, last.current)
      else {
        setReady(undefined)
        setSaid(it && it.why !== 'trouble' ? unready(it.why) : cantAsk)
      }
      setBusy('')
    }
    const lines = [...planSay({ ...summary, here: fresh.length ? same : 0, names: namesIn(ready) }, file.trouble, file.unreadable, local.value), ...[...ready.children, ...ready.people].map(matchSay).filter(Boolean)]
    return {
      say: addsSay(fresh.length, phone, local.value),
      // A phone that was on another Clover goes on with this one, even if it has nothing to add.
      foot: summary.adds || summary.updates || back
        ? <button class="wide chief" disabled={!!busy} onClick={() => void start()}>{!summary.adds && !summary.updates ? restoreWords.goOn : file.trouble ? restoreWords.addAnyway : restoreWords.add}</button>
        : !onStart && <button class="wide chief" onClick={shut}>{restoreWords.done}</button>,
      children: (
        <>
          <Days here={here} added={fresh} />
          {fresh.length > 0 && <ul class="legend"><li class="added">{phone ? restoreWords.onPhone : restoreWords.inFile}</li><li>{restoreWords.onClover}</li></ul>}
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
      : !from && <button class="wide chief" onClick={() => input.current!.click()}>{said ? restoreWords.other : restoreWords.choose}</button>,
    children: (
      <>
        {onStart && <Unlit />}
        <input
          ref={input} type="file" multiple hidden
          onChange={(e) => {
            const files = [...(e.currentTarget.files ?? [])]
            e.currentTarget.value = '' // So the same one can be chosen again
            if (files.length) void take(files)
          }}
        />
      </>
    ),
  }
}

// ---- Once it has begun ----

function useProgress(job: Restoring | null): Told | undefined {
  const [refused, setRefused] = useState<Row[]>([])
  const ready = going.value
  const { here, fresh, same } = useSorted(ready)
  const over = job?.state === 'over'
  useEffect(() => { if (over && job.tally.refused) void clover.restorer.rows('refused').then(setRefused) }, [over])
  if (!job) return undefined
  const { state, why, part, tally, thinned, asks, waiting, lasting } = job
  const back = backBy(job, ready && { fresh: fresh.length, adds: ready.summary.adds })

  const leave = () => {
    going.value = undefined
    shut()
    void clover.restorer.dismiss()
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
    const lines = tallySay({ ...tally, here: same ?? tally.here }, thinned, local.value)
    return {
      say: addedSay(back, local.value),
      foot: <button class="wide chief" onClick={leave}>{restoreWords.done}</button>,
      children: (
        <>
          {ready && <Days here={here} added={fresh} back={back} />}
          {lines.length > 0 && <ul class="tells">{lines.map((one) => <li key={one}>{one}</li>)}</ul>}
          {refused.length > 0 && <ul class="others">{refused.map(({ id, versions }) => { const one = versions[versions.length - 1]!; return <li key={id}>{title(one)}, {when(one.at, now.value, local.value)}</li> })}</ul>}
        </>
      ),
    }
  }
  const sofar = addingSay(back, ready && fresh.length, local.value)
  const paused = state === 'paused' ? pausedSay(why!, sofar) : undefined
  const stuck = why === 'otherClover' || why === 'notAllowed'
  return {
    quiet: !paused,
    say: paused?.say ?? sofar,
    more: paused?.more ?? (waiting ? restoreWords.waits : back && back === fresh.length ? restoreWords.compares : lasting ? restoreWords.goes : restoreWords.stay),
    foot: paused
      ? <div class="halves"><button class="wide" onClick={leave}>{restoreWords.leave}</button>{!stuck && <button class="wide chief" onClick={() => void clover.restorer.goOn()}>{restoreWords.goOn}</button>}</div>
      : <button class="wide" onClick={() => void clover.restorer.stop()}>{restoreWords.stop}</button>,
    children: (
      <>
        {ready && <Days here={here} added={fresh} back={back} />}
        <label class="of-file"><span>{job.back ? restoreWords.copy : restoreWords.file}</span> <span>{percent(part)}</span><progress max={1} value={part} /></label>
      </>
    ),
  }
}
