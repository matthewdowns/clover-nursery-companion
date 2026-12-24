// For the doctor: one screen, and one page to print. Questions come first, because a visit is over so soon.
import { useEffect, useState } from 'preact/hooks'
import { several } from '../../children.ts'
import type { Entry } from '../../core/index.ts'
import { clover, local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Choice, Field, Group, Row } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import * as words from '../../words/care.ts'
import { lower } from '../../words/entries.ts'
import { shortDate } from '../../words/time.ts'
import { other } from '../today/acts.ts'
import { change } from './acts.ts'
import { After } from './after.tsx'
import { columns, factsSince, questionsNow, visits, type Facts } from './facts.ts'
import { Paper } from './paper.tsx'

const week = 7 * 86400

export function Doctor({ id }: { id: string }) {
  const entry = clover.entries.value.get(id)?.entry
  return id === 'after' ? <After /> : entry?.kind === 'visit' ? <After key={id} old={entry} /> : <ForDoctor />
}

function ForDoctor() {
  const last = visits()[0]
  const next = last?.d.next && last.d.next > now.value - 43200 ? last.d.next : undefined
  const [picked, setPicked] = useState<'visit' | 'week'>()
  const span = picked ?? (last ? 'visit' : 'week')
  const from = span === 'visit' && last ? last.at : now.value - week
  useEffect(() => void clover.loadKinds('note', 'visit', 'growth', 'medicine', 'temperature'), [])
  useEffect(() => void clover.loadFrom(Math.min(from, now.value - week - 2 * 86400)), [from])

  const facts = factsSince(from)
  const name = !several.value && facts.name
  const born = facts.born !== undefined && words.bornOn(facts.born, local.value)
  const lists = ([
    [words.crying, facts.crying, 'entry'], [words.medicines, facts.medicines, 'medicine'],
    [words.temperatures, facts.temperatures, 'temperature'], [words.sizes, facts.sizes, 'growth'],
  ] as const).filter(([, all, sheet]) => all.length || sheet === 'growth') // There's always a way to add those.
  const unasked = questionsNow()
  const [asked, setAsked] = useState<readonly Entry<'note'>[]>([])
  const isAsked = (one: Entry) => !unasked.some((each) => each.id === one.id)
  const tickOff = (one: Entry<'note'>) => {
    setAsked([...asked.filter((each) => each.id !== one.id), one]) // It stays in sight until the page is closed.
    void change(one.id, { d: { question: isAsked(one) || null } })
  }
  const questions = [...unasked, ...asked.filter(isAsked)].sort((a, b) => a.at - b.at)

  return (
    <Sheet
      title={words.forDoctor} kind="care visit"
      foot={<div class="two"><button class="wide" onClick={() => window.print()}>{words.print}</button><button class="wide chief" onClick={() => open('doctor/after')}>{words.addVisit}</button></div>}
    >
      <InView />
      <p class="whose">
        {name && <b>{name}</b>}{born && (name ? `, ${lower(born)}` : born)}
        {facts.age && <><br />{facts.age}</>}
        {next && <><br />{words.nextOn(next, local.value)}</>}
      </p>
      <section class="ask">
        <h3>{words.questions}</h3>
        {questions.length > 0 && <p class="note">{words.onceAsked}</p>}
        {questions.length > 0 && (
          <ol>
            {questions.map((one) => (
              <li key={one.id}>
                <button role="checkbox" aria-checked={isAsked(one)} onClick={() => tickOff(one)}>
                  <span class="tick"><Icon name="check" size={18} width={3} /></span>
                  <span><span class="question">{one.note}</span>{isAsked(one) && <small>{words.asked}</small>}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
        <NewQuestion key={questions.length} />
      </section>
      <Numbers {...facts} />
      {(last || lists.length > 1) && (
        <Choice
          title={words.showSince} value={span} onChange={setPicked}
          options={[...(last ? [{ value: 'visit' as const, name: words.lastVisit(last.at, local.value) }] : []), { value: 'week' as const, name: words.oneWeek }]}
        />
      )}
      {last && lists.length < 2 && <p class="note">{words.nothingSince}</p>}
      {lists.map(([title, all, sheet]) => (
        <Group key={sheet} title={title}>
          {all.map((one) => <Row key={one.id} name={one.what} note={one.when} onClick={() => open(`${sheet}/${one.id}`)} />)}
          {sheet === 'growth' && <Row icon="plus" name={words.newSizes} onClick={() => open('growth/new')} />}
        </Group>
      ))}
      {last && <Group><Row name={words.lastVisit(last.at, local.value)} note={last.d.said} onClick={() => open(`doctor/${last.id}`)} /></Group>}
      <Paper facts={facts} questions={questions.filter((one) => !isAsked(one)).map((one) => one.note!)} since={shortDate(from, local.value)} />
    </Sheet>
  )
}

// It's added when somebody leaves the field, and the button is a way to.
function NewQuestion() {
  const [typed, setTyped] = useState('')
  return (
    <>
      <Field name={words.newQuestion} value="" onType={setTyped} onSave={(note) => { if (note) void other({ kind: 'note', note, d: { question: true } }) }} />
      {typed.trim() && <button class="wide" onClick={() => (document.activeElement as HTMLElement | null)?.blur()}>{words.addQuestion}</button>}
    </>
  )
}

export function Numbers({ counted, footnotes }: Pick<Facts, 'counted' | 'footnotes'>) {
  if (!counted.length) return <p class="note">{words.noAverage}</p>
  return (
    <section class="numbers">
      <table>
        <caption>{words.average}</caption>
        <thead><tr><td />{counted.map((one) => <th key={one.of} scope="col">{words.lastDays(one.of)}{one.of > one.days && <small>{words.overDays(one.days)}</small>}</th>)}</tr></thead>
        <tbody>{columns(counted).map(({ name, values }) => <tr key={name}><th scope="row">{name}</th>{values.map((value, i) => <td key={i}>{value}</td>)}</tr>)}</tbody>
      </table>
      {footnotes.length > 0 && <ul class="footnotes">{footnotes.map((one) => <li key={one}>{one}</li>)}</ul>}
    </section>
  )
}

