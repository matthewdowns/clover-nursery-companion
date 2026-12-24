// Medicine. It opens on what has been given, because knowing that is what keeps anybody from giving it twice.
import { Fragment } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { childOf, nameOfChild, nameWith, several } from '../../children.ts'
import type { Entry } from '../../core/index.ts'
import { still } from '../../look/canvas.ts'
import { childIn, children, clover, entries, family, local, me, nameOf, now, people } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { ItsChild } from '../../ui/its.tsx'
import { Choice, Field, Main } from '../../ui/kit.tsx'
import { open, shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import * as words from '../../words/care.ts'
import { forOne } from '../../words/children.ts'
import { saveWords } from '../../words/days.ts'
import { amountOf, lower } from '../../words/entries.ts'
import { cardMonths, feverMedicine, feverTitle, medicineFoot, medicineTrouble } from '../../words/health.ts'
import { clockTime, lengthPieces, since } from '../../words/time.ts'
import { whoOf } from '../days/day.ts'
import { other } from '../today/acts.ts'
import { rewrite, takeAway } from './acts.ts'
import { SaveEach, useEach } from './each.tsx'
import { givenBefore, givenLately, maybeSame, sameName, type Before as Previous, type Dose } from './given.ts'
import { HealthCard } from './told.tsx'
import { At } from './when.tsx'

type Answer = { utc: number | null; doses: Entry[] } | 'none'

// Clover's own answer comes first. This phone's copy may be a few hours old when the app opens.
function useAnswer(): Answer | undefined {
  const [answer, setAnswer] = useState<Answer>()
  const { link } = clover.state.value
  useEffect(() => {
    let here = true
    const slow = setTimeout(() => { if (here) setAnswer((was) => was ?? 'none') }, 2500)
    clover.api.doses().then((one) => { if (here) setAnswer(one) }, () => { if (here) setAnswer('none') })
    return () => {
      here = false
      clearTimeout(slow)
    }
  }, [link])
  return link === 'away' ? 'none' : answer
}

const sureOf = (one: Dose) => one.timeQuality !== 'unknown'

// It never says that nothing was given before Clover has answered, or when it can't.
function Given({ doses, sure, answer, name }: { doses: readonly Dose[]; sure: boolean; answer: Answer | undefined; name: string }) {
  if (!doses.length) return <p class="nothing">{!answer ? words.asking : answer === 'none' ? words.nothingHereFor(name) : words.nothingFor(name)}</p>
  return (
    <ol class="given" aria-labelledby="past-day">
      {doses.map((one) => {
        const minutes = sure && sureOf(one) ? since(one.at, now.value) : undefined
        const save = clover.entries.value.get(one.id)?.save
        const Row = clover.entries.value.has(one.id) ? 'button' : 'div' // A helper's phone hears of a parent's dose, and has no page for it.
        const small = [clockTime(one.at, local.value), whoOf(one), saveWords(save)]
        return (
          <li key={one.id}>
            <Row onClick={Row === 'button' ? () => open(`medicine/${one.id}`) : undefined}>
              <span class="what">{[one.d.name?.trim() || words.unnamed, amountOf(one)].filter(Boolean).join(', ')}</span>
              <span class={minutes === undefined ? 'unsure' : 'since'}>
                {minutes === undefined ? words.notSure : minutes ? <>{lengthPieces(minutes).map(({ n, unit }) => <Fragment key={unit}><span>{n} <small>{unit}</small></span> </Fragment>)}<small>ago</small></> : 'Just now'}
              </span>
              <span class="small">{small.filter(Boolean).join(', ')}</span>
            </Row>
          </li>
        )
      })}
    </ol>
  )
}

interface Form {
  name: string
  amount: string
  reason: string
  givenBy: string // A person's number. Empty is whoever logged it.
  at: number | undefined // Without one it's now.
  more?: boolean // The reason and who gave it have their fields.
  second?: boolean // It isn't the dose that's there already.
}
const formOf = ({ at, d }: Dose, amount: string): Form => ({ name: d.name ?? '', amount, reason: d.reason ?? '', givenBy: d.givenBy ? String(d.givenBy) : '', at })
const blank: Form = { name: '', amount: '', reason: '', givenBy: '', at: undefined }
const what = ({ name, amount }: Pick<Form, 'name' | 'amount'>) => [name.trim(), amount.trim()].filter(Boolean).join(', ')

export function Medicine({ id }: { id: string }) {
  const entry = clover.entries.value.get(id)?.entry
  const old = entry?.kind === 'medicine' ? entry : undefined
  const [was] = useState(old)
  const number = childOf(old)?.number || 1
  // Another child begins without any of it, so that no amount is left standing there from the first one's.
  const { mine: filled, set: setForm, all } = useEach<Form | undefined>(old && { ...formOf(old, amountOf(old)), more: !!old.d.reason || !!old.d.givenBy }, () => undefined, !!old)
  const box = useRef<HTMLDivElement>(null)
  const answer = useAnswer()
  useEffect(() => void clover.loadKinds('medicine'), [])

  // What was here while this sheet was open, and isn't anymore, has been removed.
  const seen = useRef(new Set<string>())
  for (const one of entries.value) if (one.kind === 'medicine') seen.current.add(one.id)
  const gone = new Set([...seen.current].filter((one) => !clover.entries.value.has(one)))
  const heard = typeof answer === 'object' ? answer.doses : []
  const dosesOf = (number: number) => givenLately(entries.value, heard, gone, number, now.value)
  const doses = dosesOf(number)
  const before = givenBefore([...entries.value, ...heard], number)
  const name = several.value ? nameWith(old) : ''
  const besides = children.value.flatMap((one) => (one.number === number ? [] : dosesOf(one.number)
    .filter((dose) => now.value - dose.at < 3600 && !doses.includes(dose)).slice(0, 1).map((dose) => ({ ...one, dose }))))
  const form = filled ?? (before.length ? undefined : blank)

  const state = clover.state.value
  const sure = state.timeQuality !== 'unknown' && !(typeof answer === 'object' && answer.utc === null)
  const twinOf = (form: Form | undefined, number: number) =>
    (form && !form.second ? maybeSame(dosesOf(number), { ...(old ? { id: old.id } : {}), name: form.name, at: form.at ?? now.value }, now.value, me.value) : undefined)
  const twin = twinOf(form, number)
  const set = (some: Partial<Form>) => setForm((was) => ({ ...(was ?? blank), second: false, ...some }))
  const start = (some: Partial<Form>) => {
    set({ ...blank, ...some })
    requestAnimationFrame(() => box.current?.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' }))
  }

  // One without a name or a time, or one that may be there already, has to be looked at first.
  const lacking = (form: Form | undefined) => (form?.name.trim() ? words.timeFirst : words.medicineFirst)
  const ready = (form: Form | undefined) => !!form?.name.trim() && (sure || form.at !== undefined)
  const drafts = all.map(([of, form]) => ({ number: of, words: !form || !(what(form) || form.reason) ? '' : ready(form) && !(of && of !== number && twinOf(form, of)) ? what(form) : undefined }))
  const others = drafts.some((one) => one.number && one.number !== number && one.words !== '')

  const young = feverMedicine(family.value.country, cardMonths(childOf(old), now.value, local.value), nameWith(old))

  const logger = String(old?.by ?? me.value ?? '')

  const save = () => {
    for (const [number, form] of all) if (form && ready(form)) keep(number, form)
    shut()
  }
  const keep = (number: number, form: Form) => {
    const name = form.name.trim()
    const givenBy = form.givenBy ? Number(form.givenBy) : undefined
    if (was) {
      void rewrite(was, { ...(form.at === undefined ? {} : { at: form.at }), d: { name, ...(form.amount.trim() === amountOf(was) ? {} : { amount: form.amount.trim() || null, unit: null }), reason: form.reason.trim() || null, givenBy: givenBy ?? null } })
    } else {
      void other({
        kind: 'medicine', ...childIn(number), ...(form.at === undefined ? {} : { at: form.at }),
        d: { name, ...(form.amount.trim() ? { amount: form.amount.trim() } : {}), ...(form.reason.trim() ? { reason: form.reason.trim() } : {}), ...(givenBy ? { givenBy } : {}), ...(answer === 'none' ? { unsent: true } : {}) },
      })
    }
  }

  // The one mistake that can't be put right afterwards
  const had = !old && besides.map(({ number, dose }) => (
    <p key={number} class="besides"><Icon name="warning" size={22} /><span><b>{nameOfChild(number)}</b>{words.hadToo([dose.d.name?.trim() || lower(words.unnamed), amountOf(dose)].filter(Boolean).join(', '), sure && sureOf(dose) ? since(dose.at, now.value) : undefined)}</span></p>
  ))
  const miss = answer === 'none' && <p class="aside miss"><Icon name="apart" size={20} />{words.mayMiss(state.heardAt, now.value, local.value)}</p>
  const foot = (form || others) && (
    <>
      {form && miss}
      {form && had}
      {form && twin ? (
        <div class="same" role="group" aria-label={words.same}>
          <p role="alert">{words.sameDose({ name: twin.d.name?.trim() || lower(words.unnamed), at: twin.at, sure: sure && sureOf(twin) }, twin.by === me.value ? 'you' : nameOf(twin.by), local.value, sameName(twin.d.name ?? '', form.name) ? undefined : form.name.trim())}</p>
          <button class="wide" onClick={() => { if (old) shut(); else setForm(() => undefined) }}>{words.same}</button>
          <Main as="wide" lacks={!ready(form) && lacking(form)} onClick={() => (others ? set({ second: true }) : save())}>{words.different(!!old)}</Main>
        </div>
      ) : <SaveEach all={drafts} name={name} empty={words.saveDose} first={lacking(form)} onSave={save} />}
    </>
  )

  return (
    <Sheet title={old && !name ? words.changeDose : forOne(words.medicine, name)} kind="care medicine" foot={foot}>
      {old ? <ItsChild entry={old} /> : <InView />}
      {!form && had}
      {!old && doses.length > 0 && <h3 id="past-day">{words.givenDay}</h3>}
      {!old && <Given doses={doses} sure={sure} answer={answer} name={name} />}
      {!old && doses.length > 0 && <p class="aside">{words.nextDose}</p>}
      {!old && !form && miss}
      {!old && before.length > 0 && <Before all={before} form={form} start={start} />}
      {form && (
        <div class="form" key={number} ref={box}>
          <div class="pair-fields">
            <Field name={words.whatItWas} value={form.name} most={80} onType={(name) => set({ name })} />
            <Field name={words.howMuch} hint={words.muchHint} value={form.amount} most={40} onType={(amount) => set({ amount })} />
          </div>
          <At at={form.at} onChange={(at) => set({ at })} sure={sure} />
          {form.more ? (
            <>
              <Field name={words.reason} value={form.reason} most={120} onType={(reason) => set({ reason })} />
              {people.value.length > 1 && (
                <Choice title={words.whoGave} value={form.givenBy || logger} options={people.value.map((one) => ({ value: String(one.number), name: one.name }))} onChange={(who) => set({ givenBy: who === logger ? '' : who })} />
              )}
            </>
          ) : <button class="quiet" onClick={() => set({ more: true })}>{words.moreAboutIt(people.value.length > 1)}</button>}
          {old && <button class="quiet" onClick={() => { void takeAway(old); shut() }}>{words.remove}</button>}
        </div>
      )}
      {young && <HealthCard title={feverTitle} told={young} />}
      <HealthCard title={medicineTrouble} told={medicineFoot(family.value.country, nameWith(old))} doctor={!family.value.country} />
    </Sheet>
  )
}

// One tap fills in the form with what was given the last time. Nothing is logged until Save.
function Before({ all, form, start }: { all: readonly Previous[]; form: Form | undefined; start: (form: Partial<Form>) => void }) {
  const is = (one: Previous) => form?.name === one.name && form.amount === one.amount
  return (
    <fieldset class="choice before">
      <legend>{words.logDose}</legend>
      <div class="chips">
        {all.map((one) => <button key={one.name + one.amount} aria-pressed={is(one)} onClick={() => start(one)}>{one.name}{one.amount && <small>{one.amount}</small>}</button>)}
        <button aria-pressed={!!form && !all.some(is)} onClick={() => start({})}>{words.another}</button>
      </div>
    </fieldset>
  )
}
