// For the doctor: one screen, and one page to print. Questions come first, because a visit is over so soon.
import { Fragment } from 'preact'
import { signal } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import { numberInView, several } from '../../children.ts'
import { isFeed, type Entry } from '../../core/index.ts'
import { isDaily } from '../../day/log.ts'
import { clover, local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Choice, Field, Group, Main, Row } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import * as words from '../../words/care.ts'
import { details, lower, title as titleOf } from '../../words/entries.ts'
import { recent } from '../../words/log.ts'
import { longDate, shortDate } from '../../words/time.ts'
import { bothOf } from '../days/day.ts'
import { other } from '../today/acts.ts'
import { change } from './acts.ts'
import { After } from './after.tsx'
import { columns, dayOfVisit, factsSince, questionsNow, rowsSince, those, visits, type Facts } from './facts.ts'
import { Paper } from './paper.tsx'

const week = 7 * 86400

export function Doctor({ id }: { id: string }) {
  const entry = clover.entries.value.get(id)?.entry
  if (id === 'after' || entry?.kind === 'visit') return <After key={id} {...(entry?.kind === 'visit' ? { old: entry } : {})} />
  if (id === 'report') return <Whole />
  return words.isFootnote(id) || id.includes('-') ? <Those key={id} name={id} /> : <ForDoctor />
}

// Since when the report lists medicines, temperatures and sizes: the same on the screen and on paper
const picked = signal<'visit' | 'week'>()
function useFacts() {
  const last = visits()[0]
  const span = picked.value ?? (last ? 'visit' : 'week')
  const weekAgo = now.value - week
  const from = span === 'visit' && last ? dayOfVisit(last) : weekAgo
  useEffect(() => void clover.loadKinds('note', 'visit', 'growth', 'medicine', 'temperature'), [])
  useEffect(() => void clover.loadFrom(Math.min(from, now.value - week - 2 * 86400)), [from])
  return { last, span, from, weekAgo, facts: factsSince(from) }
}

function ForDoctor() {
  const { last, from, facts } = useFacts()
  const next = last?.d.next && last.d.next > now.value - 43200 ? last.d.next : undefined
  const [typing, type] = useState(false)
  const unasked = questionsNow()
  const [asked, setAsked] = useState<readonly Entry<'note'>[]>([])
  const isAsked = (one: Entry) => !unasked.some((each) => each.id === one.id)
  const tickOff = (one: Entry<'note'>) => {
    setAsked([...asked.filter((each) => each.id !== one.id), one]) // It stays in sight until the page is closed.
    void change(one.id, isAsked(one) ? { note: words.questionIn(one.note!), d: { question: true } } : { note: words.askedDoctor(one.note!), d: { question: null } })
  }
  const questions = [...unasked, ...asked.filter((one) => isAsked(one) && isDaily(one, numberInView.value))].map((one) => ({ ...one, note: words.questionIn(one.note!) })).sort((a, b) => a.at - b.at)
  const said = (one: Entry) => [bothOf(one) && words.about(bothOf(one)), isAsked(one) && words.asked].filter(Boolean).join('. ')

  // Of what's in the whole report, the last days in a line or two
  const lately = facts.counted.at(-1)
  const short = lately && words.inShort(lately.of, ...(['feeds', 'wet', 'dirty'] as const).map((what) => (lately[what] === undefined ? '' : words.tenths(lately[what]))) as [string, string, string])

  return (
    <Sheet page title={words.forDoctor} kind="care visit">
      <InView />
      <div class="rows"><Row icon="calendar" name={words.nextVisit} value={next ? longDate(next, local.value) : words.addDate} onClick={() => open(last && next ? `doctor/${last.id}` : 'doctor/after')} /></div>
      <section class="card ask">
        <h3>{words.questions}</h3>
        {questions.length > 0 && (
          <ol>
            {questions.map((one) => (
              <li key={one.id}>
                <button role="checkbox" aria-checked={isAsked(one)} onClick={() => tickOff(one)}>
                  <span class="tick"><Icon name="check" size={18} width={3} /></span>
                  <span><span class="question">{one.note}</span>{said(one) && <small>{said(one)}</small>}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
        {typing ? <NewQuestion done={() => type(false)} /> : <button class="wide" onClick={() => type(true)}><Icon name="plus" size={20} />{words.addQuestion}</button>}
      </section>
      <button class="wide chief" onClick={() => open('doctor/after')}>{words.addVisit}</button>
      <section class="card report">
        <h3>{words.report}</h3>
        {short?.lines.length ? <p><b>{short.title}</b>{short.lines.map((line) => <Fragment key={line}><br />{line}</Fragment>)}</p> : <p class="soft">{words.noAverage}</p>}
        <div>
          <Row name={words.showAll} onClick={() => open('doctor/report')} />
          <Row name={words.print} onClick={() => window.print()} />
        </div>
      </section>
      {last && <div class="rows"><Row name={words.lastVisit(last.at, local.value)} note={last.d.said} act={recent.edit} onClick={() => open(`doctor/${last.id}`)} /></div>}
      <Paper facts={facts} questions={questions.filter((one) => !isAsked(one)).map((one) => one.note)} since={shortDate(from, local.value)} />
    </Sheet>
  )
}

// All that stands on the printed page, with the entries behind it a tap away
function Whole() {
  const { last, span, from, weekAgo, facts } = useFacts()
  const name = !several.value && facts.name
  const born = facts.born !== undefined && words.bornOn(facts.born, local.value)
  const listsOf = ({ crying, medicines, temperatures, sizes }: typeof facts) => ([
    [words.crying, crying, 'entry'], [words.medicines, medicines, 'medicine'], [words.temperatures, temperatures, 'temperature'], [words.sizes, sizes, 'growth'],
  ] as const).filter(([, all, sheet]) => all.length || sheet === 'growth') // There's always a way to add those.
  const lists = listsOf(facts)
  const nothing = lists.length < 2 && last && (span === 'week' ? words.noneThisWeek : words.noneSinceVisit(last.at, from > weekAgo && listsOf(factsSince(weekAgo)).length > 1, local.value))
  return (
    <Sheet page title={words.inAll} kind="care visit">
      <InView />
      <p class="whose">
        {name && <b>{name}</b>}{born && (name ? `, ${lower(born)}` : born)}
        {facts.age && <><br />{facts.age}</>}
      </p>
      <div class="card"><Numbers {...facts} onTap={(key) => open(`doctor/${key}`)} /></div>
      {(last || lists.length > 1) && (
        <Choice
          title={words.showSince} value={span} onChange={(to) => (picked.value = to)}
          options={[...(last ? [{ value: 'visit' as const, name: words.visitOn(last.at, local.value) }] : []), { value: 'week' as const, name: words.oneWeek }]}
        />
      )}
      {nothing && <p class="note">{nothing}</p>}
      {lists.map(([title, all, sheet]) => (
        <Group key={sheet} title={title}>
          {all.map(({ ids, what, when }) => <Row key={ids[0]} name={what} note={when} onClick={() => open(ids.length > 1 ? `doctor/${ids[0]}-${from}` : `${sheet}/${ids[0]}`)} />)}
          {sheet === 'growth' && <Row name={words.growth} note={words.allSizes} onClick={() => open('growth')} />}
        </Group>
      ))}
    </Sheet>
  )
}

// It's added when somebody leaves the field, and the button is a way to.
function NewQuestion({ done }: { done: () => void }) {
  const [typed, setTyped] = useState('')
  const save = (note: string) => { if (note) void other({ kind: 'note', note, d: { question: true } }).then((it) => { if (it.ok) done() }) }
  return (
    <>
      <Field name={words.newQuestion} value="" first onType={setTyped} onSave={save} />
      <Main as="wide" lacks={!typed.trim() && words.questionFirst} onClick={() => (document.activeElement as HTMLElement | null)?.blur()}>{words.saveQuestion}</Main>
    </>
  )
}

// "3 h 32 min" breaks only between the two.
const pairs = (value: string) => value.match(/\S+ \S+/g)?.map((pair) => [<span key={pair}>{pair}</span>, ' ']) ?? value

// `onTap` on the screen, where the entries behind a footnote are only a tap away
export function Numbers({ counted, footnotes, onTap }: Pick<Facts, 'counted' | 'footnotes'> & { onTap?: (key: string) => void }) {
  if (!counted.length) return <p class="note">{words.noAverage}</p>
  return (
    <section class="numbers">
      <table>
        <caption>{words.average}</caption>
        <thead><tr><td />{counted.map((one) => <th key={one.of} scope="col">{words.lastDays(one.of).split(' ').map((part) => <Fragment key={part}><span>{part}</span> </Fragment>)}{one.of > one.days && <small>{words.overDays(one.days)}</small>}</th>)}</tr></thead>
        <tbody>{columns(counted).map(({ name, values }) => <tr key={name}><th scope="row">{name}</th>{values.map((value, i) => <td key={i}>{pairs(value)}</td>)}</tr>)}</tbody>
      </table>
      {footnotes.length > 0 && (
        <ul class="footnotes">
          {footnotes.map(({ key, words, ids }) => <li key={key}>{onTap && ids.length ? <button onClick={() => onTap(key)}><span>{words}</span><Icon name="later" size={18} width={2.2} /></button> : words}</li>)}
        </ul>
      )}
    </section>
  )
}

// The entries behind a footnote, where what's put right leaves the list. Or every dose of one medicine since `from`, and
// every time they cried that day: "14 times" can't be one of them.
function Those({ name }: { name: string }) {
  const [id = '', from] = name.split('-')
  const isNote = words.isFootnote(name)
  const rows = isNote ? [] : rowsSince(Number(from))
  const [title] = useState(() => rows.find((one) => one.ids.includes(id))?.title) // Also once that one is deleted
  const all = (isNote ? those(name) : rows.find((one) => one.title === title)?.ids ?? []).flatMap((one) => clover.entries.value.get(one)?.entry ?? []).sort((a, b) => b.at - a.at)
  return (
    <Sheet title={isNote ? words.thoseTitle(name) : title || words.forDoctor} kind="care">
      {all.length ? (
        <>
          <p class="note">{isNote ? words.thoseHint(name) : words.eachHint}</p>
          <div class="rows">
            {all.map((one) => {
              const when = words.dayAndTime(one.at, local.value)
              const [what, value] = isNote ? [titleOf(one), name === 'kind' ? undefined : much(one)] : [when, one.kind === 'medicine' ? undefined : details(one, now.value, local.value)]
              return <Row key={one.id} name={what} value={value} note={isNote && when} onClick={() => open(`entry/${one.id}`)} />
            })}
          </div>
        </>
      ) : <p class="nothing">{words.noneOfThose}</p>}
    </Sheet>
  )
}
const much = (one: Entry) => {
  const said = details(one, now.value, local.value)
  return !isFeed(one.kind) ? said : one.assumed?.includes('ml') ? words.amountBefore(said) : said || words.noAmount
}
