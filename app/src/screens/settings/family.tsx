// The family: the baby as on a birth card, where home is, and what someone who helps out needs to know
import { canTakeBack, several } from '../../children.ts'
import { contactsOf, howToOf, type Child, type Members } from '../../core/index.ts'
import { alike } from '../../day/children.ts'
import { children, clover, family, local, now } from '../../state.ts'
import { rest } from '../../ui/press.ts'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { another, tellApart } from '../../words/children.ts'
import { addBirth, country as countryName, early } from '../../words/join.ts'
import { cardsSay, contactsSay, daySay, family as words, pages, pause } from '../../words/settings.ts'
import { hourSay } from '../../words/time.ts'
import { dayOf } from '../join/day.tsx'
import { Counting, countries } from '../join/place.tsx'
import { unitsIn } from '../join/rules.ts'
import { edit, share } from './keep.ts'
import { Blank, Fitted, Kept, Line, OneOf } from './line.tsx'
import { clockOf, minutesOf } from './sums.ts'

function OnTheCard(child: Child) {
  const { id, name, born, bornAt, due, number } = child
  const line = `child${number}`
  const put = (members: Members) => void edit(line, id, members)
  const say = (day: string) => daySay(day, now.value, local.value)
  // What isn't known yet is a button that says what it adds. After that it's part of the sentence.
  const time = (
    <Blank
      name={words.bornAt} type="time" value={bornAt === null ? '' : clockOf(bornAt)} say={(at) => (at ? hourSay(minutesOf(at), local.value) : <small>{words.addTime}</small>)}
      onPick={(at) => put({ bornAt: at ? minutesOf(at) : null })}
    />
  )
  const dueOn = (
    <Blank
      name={words.dueOn} type="date" value={due ?? ''} least={due ? undefined : born ?? undefined} say={(day) => (day ? say(day) : <small>{born ? early : words.addDue}</small>)}
      onPick={(day) => put({ due: day || null })}
    />
  )
  return (
    <section class="birth-card">
      <Fitted name={words.name} value={name} onSave={(is) => put({ name: is })} />
      {born && (
        <p>
          <span>{words.born} <Blank name={words.bornOn} type="date" value={born} most={dayOf(now.value)} say={say} onPick={(day) => { if (day) put({ born: day }) }} /></span>{' '}
          {bornAt !== null && <span class="at">{words.at} {time}</span>}
        </p>
      )}
      {due && <p>{words.due} {dueOn}</p>}
      {born && bornAt === null && time}
      {!due && dueOn}
      <Kept of={line} />
      {!born && <button class="wide" onClick={() => open(several.value ? `born/${number}` : 'born')}>{addBirth}</button>}
      {canTakeBack(child) && <button class="quiet" onClick={() => void clover.remove(id)}>{words.mistake}</button>}
    </section>
  )
}

export function Family() {
  const { country, paused } = family.value
  const { nameOf, all } = countries()
  const units = clover.units.value
  const move = (to: string) => {
    // They count as people there do, unless they chose something else before.
    const usual = JSON.stringify(units) === JSON.stringify(unitsIn(country ?? ''))
    void share('country', 'family', { country: to })
    if (usual || !country) void clover.share('units', { ...unitsIn(to) })
  }
  const options = all.map((one) => ({ value: one.code, name: one.name }))
  const marks = children.value.filter((one) => alike(one, children.value)) // Two who look alike
  if (!country) options.unshift({ value: '', name: '' })
  return (
    <Sheet title={pages.family} kind="settings">
      {children.value.map((one) => <OnTheCard key={one.id} {...one} />)}
      <section>
        {marks.length > 0 && <Line name={tellApart} onClick={() => open('marks')}>{cardsSay(marks.flatMap(({ mark }) => (mark ? [{ title: mark, text: '' }] : [])))}</Line>}
        <button class="quiet" onClick={() => open('sibling')}>{another}</button>
      </section>
      <section>
        <OneOf name={countryName} line of="country" value={country ?? ''} options={options} note={words.countryWhy} onPick={move}>{country ? nameOf(country) : words.noCountry}</OneOf>
        <Line name={words.counts} note={words.countsWhy} of="units"><Counting units={units} onChange={(is) => void share('units', 'units', { ...is })} /></Line>
        <Blank
          name={words.starts} line of="starts" note={words.startsWhy} type="time" value={clockOf(clover.dayStart.value)} say={(at) => hourSay(minutesOf(at), local.value)}
          onPick={(at) => { if (at) void share('starts', 'family', { dayStart: minutesOf(at) }) }}
        />
        <Line name={pages.contacts} note={words.contactsWhy} onClick={() => open('settings/contacts')}>{contactsSay(contactsOf(clover.single('contacts')))}</Line>
        <Line name={pages.how} note={words.howWhy} onClick={() => open('settings/how')}>{cardsSay(howToOf(clover.single('howTo')))}</Line>
      </section>
      <section class="pause">
        {paused && <h3>{pause.is}</h3>}
        <button class="wide" onClick={(e) => { rest(e.currentTarget); void share('pause', 'family', { paused: !paused }) }}>{paused ? pause.off : pause.on}</button>
        <p>{pause.what}</p>
        <Kept of="pause" />
      </section>
    </Sheet>
  )
}
