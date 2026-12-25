// Medicine. It opens on what has been given, because knowing that is what keeps anybody from giving it twice.
import { Fragment } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { childOf, nameOfChild, nameWith, several } from '../../children.ts'
import { childrenOf, type Entry } from '../../core/index.ts'
import { childIn, children, clover, entries, family, local, me, nameOf, now, people } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { ItsChild } from '../../ui/its.tsx'
import { Choice, Field, Group, Main, Row } from '../../ui/kit.tsx'
import { open, shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import * as words from '../../words/care.ts'
import { forOne } from '../../words/children.ts'
import { saveWords } from '../../words/days.ts'
import { amountOf, lower } from '../../words/entries.ts'
import { recent } from '../../words/log.ts'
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
    <ol class="given" aria-label={words.givenDay}>
      {doses.map((one) => {
        const minutes = sure && sureOf(one) ? since(one.at, now.value) : undefined
        const save = clover.entries.value.get(one.id)?.save
        const Its = clover.entries.value.has(one.id) ? 'button' : 'div' // A helper's phone hears of a parent's dose, and has no page for it.
        const small = [clockTime(one.at, local.value), whoOf(one), saveWords(save)]
        return (
          <li key={one.id} class="card">
            <Its onClick={Its === 'button' ? () => open(`medicine/${one.id}`) : undefined}>
              <span class="what">{[one.d.name?.trim() || words.unnamed, amountOf(one)].filter(Boolean).join(', ')}</span>
              <span class={minutes === undefined ? 'unsure' : 'since'}>
                {minutes === undefined ? words.notSure : minutes ? <>{lengthPieces(minutes).map(({ n, unit }) => <Fragment key={unit}><span>{n} <small>{unit}</small></span> </Fragment>)}<small>ago</small></> : 'Just now'}
              </span>
              <span class="small">{small.filter(Boolean).join(', ')}{Its === 'button' && <em>{recent.edit}</em>}</span>
            </Its>
          </li>
        )
      })}
    </ol>
  )
}

interface Filled {
  name: string
  amount: string
  reason: string
  givenBy: string // A person's number. Empty is whoever logged it.
  at: number | undefined // Without one it's now.
  other?: boolean // It isn't one of those that were given before, so its name is typed.
  second?: boolean // It isn't the dose that's there already.
}
const formOf = ({ at, d }: Dose, amount: string): Filled => ({ name: d.name ?? '', amount, reason: d.reason ?? '', givenBy: d.givenBy ? String(d.givenBy) : '', at })
const blank: Filled = { name: '', amount: '', reason: '', givenBy: '', at: undefined }
const what = ({ name, amount }: Pick<Filled, 'name' | 'amount'>) => [name.trim(), amount.trim()].filter(Boolean).join(', ')

export function Medicine({ id }: { id: string }) {
  const entry = clover.entries.value.get(id)?.entry
  const old = entry?.kind === 'medicine' ? entry : undefined
  return old ? <Form key={id} old={old} /> : id === 'new' ? <Form /> : <Page />
}

function useDoses() {
  const answer = useAnswer()
  useEffect(() => void clover.loadKinds('medicine'), [])

  // What was here while this sheet was open, and isn't anymore, has been removed.
  const seen = useRef(new Set<string>())
  for (const one of entries.value) if (one.kind === 'medicine') seen.current.add(one.id)
  const gone = new Set([...seen.current].filter((one) => !clover.entries.value.has(one)))
  const heard = typeof answer === 'object' ? answer.doses : []
  const dosesOf = (number: number) => givenLately(entries.value, heard, gone, number, now.value)
  const state = clover.state.value
  return {
    answer, dosesOf, all: [...entries.value, ...heard],
    sure: state.timeQuality !== 'unknown' && !(typeof answer === 'object' && answer.utc === null),
    miss: answer === 'none' && <p class="aside miss"><Icon name="apart" size={20} />{words.mayMiss(state.heardAt, now.value, local.value)}</p>,
  }
}

// What was given lately, and one button
function Page() {
  const number = childOf()?.number || 1
  const { answer, dosesOf, all, sure, miss } = useDoses()
  const doses = dosesOf(number)
  const name = several.value ? nameWith() : ''
  const older = all.filter((one, i): one is Dose => one.kind === 'medicine' && childrenOf(one).includes(number) && clover.entries.value.has(one.id) && !doses.some(({ id }) => id === one.id) && all.findIndex(({ id }) => id === one.id) === i).slice(0, 10)
  return (
    <Sheet page title={words.medicine} kind="care medicine">
      <InView />
      {doses.length > 0 && <h3 class="over-list">{words.givenDay}</h3>}
      <Given doses={doses} sure={sure} answer={answer} name={name} />
      {doses.length > 0 && <p class="aside">{words.nextDose}</p>}
      {miss}
      <button class="wide chief" onClick={() => open('medicine/new')}>{words.logDose}</button>
      <Cautions />
      {older.length > 0 && <Group title={words.olderDoses}>{older.map((one) => <Row key={one.id} name={[one.d.name?.trim() || words.unnamed, amountOf(one)].filter(Boolean).join(', ')} note={[words.dayAndTime(one.at, local.value), whoOf(one)].filter(Boolean).join(', ')} act={recent.edit} onClick={() => open(`medicine/${one.id}`)} />)}</Group>}
    </Sheet>
  )
}

function Cautions({ old }: { old?: Dose | undefined }) {
  const young = feverMedicine(family.value.country, cardMonths(childOf(old), now.value, local.value), nameWith(old))
  return (
    <>
      {young && <HealthCard title={feverTitle} told={young} />}
      <HealthCard title={medicineTrouble} told={medicineFoot(family.value.country, nameWith(old))} doctor={!family.value.country} />
    </>
  )
}

function Form({ old }: { old?: Dose }) {
  const [was] = useState(old)
  const number = childOf(old)?.number || 1
  const { answer, dosesOf, all: known, sure, miss } = useDoses()
  // Another child begins without any of it, so that no amount is left standing there from the first one's.
  const { mine: form, set: setForm, all } = useEach<Filled>(old ? formOf(old, amountOf(old)) : blank, () => blank, !!old)
  const [adds, setAdds] = useState(!!old && !!(old.d.reason || old.d.givenBy))
  const before = givenBefore(known, number)
  const doses = dosesOf(number)
  const name = several.value ? nameWith(old) : ''
  const besides = children.value.flatMap((one) => (one.number === number ? [] : dosesOf(one.number)
    .filter((dose) => now.value - dose.at < 3600 && !doses.includes(dose)).slice(0, 1).map((dose) => ({ ...one, dose }))))
  const named = !!old || !before.length || form.other

  const twinOf = (form: Filled, number: number) =>
    (!form.second && form.name.trim() ? maybeSame(dosesOf(number), { ...(old ? { id: old.id } : {}), name: form.name, at: form.at ?? now.value }, now.value, me.value) : undefined)
  const twin = twinOf(form, number)
  const set = (some: Partial<Filled>) => setForm((was) => ({ ...was, second: false, ...some }))

  // One without a name or a time, or one that may be there already, has to be looked at first.
  const lacking = (form: Filled) => (form.name.trim() ? words.timeFirst : named ? words.medicineFirst : words.chooseFirst)
  const ready = (form: Filled) => !!form.name.trim() && !Number.isNaN(form.at) && (sure || form.at !== undefined)
  const drafts = all.map(([of, form]) => ({ number: of, words: !(what(form) || form.reason) ? '' : ready(form) && !(of && of !== number && twinOf(form, of)) ? what(form) : undefined }))
  const others = drafts.some((one) => one.number && one.number !== number && one.words !== '')

  const logger = String(old?.by ?? me.value ?? '')

  const save = () => {
    for (const [number, form] of all) if (ready(form)) keep(number, form)
    shut()
  }
  const keep = (number: number, form: Filled) => {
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
  const foot = (
    <>
      {miss}
      {had}
      {twin ? (
        <div class="same" role="group" aria-label={words.same}>
          <p role="alert">{words.sameDose({ name: twin.d.name?.trim() || lower(words.unnamed), at: twin.at, sure: sure && sureOf(twin) }, twin.by === me.value ? 'you' : nameOf(twin.by), local.value, sameName(twin.d.name ?? '', form.name) ? undefined : form.name.trim())}</p>
          <button class="wide" onClick={() => { if (others) setForm(() => blank); else shut() }}>{words.same}</button>
          <Main as="wide" lacks={!ready(form) && lacking(form)} onClick={() => (others ? set({ second: true }) : save())}>{words.different(!!old)}</Main>
        </div>
      ) : <SaveEach all={drafts} name={name} empty={words.saveDose} first={lacking(form)} onSave={save} />}
    </>
  )

  return (
    <Sheet title={old && !name ? words.changeDose : forOne(old ? words.medicine : words.logDose, name)} kind="logs care medicine" foot={foot}>
      {old ? <ItsChild entry={old} /> : <InView />}
      <div class="form" key={number}>
        {!old && before.length > 0 && <Before all={before} form={form} choose={set} />}
        {named && <Field name={words.whatItWas} value={form.name} most={80} first={!!form.other} onType={(name) => set({ name })} />}
        <Field key={named ? 'typed' : form.name} name={words.howMuch} hint={words.muchHint} value={form.amount} most={40} onType={(amount) => set({ amount })} />
        <At at={form.at} onChange={(at) => set({ at })} old={!!old} sure={sure} />
        <div class="extras">
          <button class="opener" aria-expanded={adds} onClick={() => setAdds(!adds)}><Icon name={adds ? 'minus' : 'plus'} size={20} />{words.details}</button>
          {adds && (
            <div class="its">
              <Field name={words.reason} value={form.reason} most={120} onType={(reason) => set({ reason })} />
              {people.value.length > 1 && (
                <Choice title={words.whoGave} value={form.givenBy || logger} options={people.value.map((one) => ({ value: String(one.number), name: one.name }))} onChange={(who) => set({ givenBy: who === logger ? '' : who })} />
              )}
            </div>
          )}
        </div>
        {old && <button class="quiet" onClick={() => { void takeAway(old); shut() }}>{words.remove}</button>}
      </div>
      <Cautions old={old} />
    </Sheet>
  )
}

// What was given before, each with the dose it had then. Nothing is chosen until somebody does, and nothing is logged until Save.
function Before({ all, form, choose }: { all: readonly Previous[]; form: Filled; choose: (form: Partial<Filled>) => void }) {
  const picked = (one: Previous) => !form.other && form.name === one.name && (form.amount === one.amount || all.filter(({ name }) => name === one.name).length < 2)
  return (
    <fieldset class="choice before">
      <legend>{words.medicine}</legend>
      <div class="chips">
        {all.map((one) => <button key={one.name + one.amount} aria-pressed={picked(one)} onClick={() => choose({ ...one, other: false })}>{one.name}{one.amount && <small>{one.amount}</small>}</button>)}
        <button aria-pressed={!!form.other} onClick={() => { if (!form.other) choose({ name: '', amount: '', other: true }) }}>{words.another}</button>
      </div>
    </fieldset>
  )
}
