// The family: the baby as on a birth card, where home is, and what someone who helps out needs to know
import { useState } from 'preact/hooks'
import { canTakeBack, several } from '../../children.ts'
import { contactsOf, howToOf, type Child, type Members } from '../../core/index.ts'
import { alike } from '../../day/children.ts'
import { children, clover, family, local, now } from '../../state.ts'
import { rest } from '../../ui/press.ts'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { another, nameFor, tellApart } from '../../words/children.ts'
import { addBirth, country as countryName, early } from '../../words/join.ts'
import { cardsSay, contactsSay, daySay, family as words, pages, pause } from '../../words/settings.ts'
import { hourSay } from '../../words/time.ts'
import { dayOf } from '../join/day.tsx'
import { countries } from '../join/place.tsx'
import { unitsIn } from '../join/rules.ts'
import { edit, share } from './keep.ts'
import { Blank, Fitted, Kept, Line, OneOf, Sure } from './line.tsx'
import { Removed } from './list.tsx'
import { clockOf, minutesOf } from './sums.ts'

function OnTheCard({ child, onRemove }: { child: Child; onRemove: () => void }) {
  const { id, name, born, bornAt, due, number } = child
  const line = `child${number}`
  const put = (members: Members) => void edit(line, id, members)
  const say = (day: string) => daySay(day, now.value, local.value)
  const whose = several.value ? nameFor(child) : undefined
  const called = (what: string) => (whose ? `${whose}: ${what}` : what)
  // What isn't known yet is a button that says what it adds. After that it's part of the sentence.
  const time = (
    <Blank
      name={called(bornAt === null ? words.addTime : words.bornAt)} type="time" value={bornAt === null ? '' : clockOf(bornAt)} say={(at) => (at ? hourSay(minutesOf(at), local.value) : <small>{words.addTime}</small>)}
      onPick={(at) => put({ bornAt: at ? minutesOf(at) : null })}
    />
  )
  const dueOn = (
    <Blank
      name={called(due ? words.dueOn : born ? early : words.addDue)} type="date" value={due ?? ''} least={due ? undefined : born ?? undefined} say={(day) => (day ? say(day) : <small>{born ? early : words.addDue}</small>)}
      onPick={(day) => put({ due: day || null })}
    />
  )
  return (
    <>
      <section class="birth-card">
        <Fitted name={words.name} whose={whose} value={name} onSave={(is) => put({ name: is })} />
        {born && (
          <p>
            <span>{words.born} <Blank name={called(words.bornOn)} type="date" value={born} most={dayOf(now.value)} say={say} onPick={(day) => { if (day) put({ born: day }) }} /></span>{' '}
            {bornAt !== null && <span class="at">{words.at} {time}</span>}
          </p>
        )}
        {due && <p>{words.due} {dueOn}</p>}
        {born && bornAt === null && time}
        {!due && dueOn}
        <Kept of={line} />
        {!born && <button class="wide" aria-label={called(addBirth)} onClick={() => open(several.value ? `born/${number}` : 'born')}>{addBirth}</button>}
      </section>
      {canTakeBack(child) && <Sure class="quiet" name={words.mistake(name)} says={words.mistakeWhy(name)} not={words.notRemoved(name)} onDo={onRemove} />}
      {born && born > dayOf(now.value - 28 * 86400) && <Sure class="quiet" name={words.notBorn(name)} says={words.notBornWhy} does={words.deleteBirth} onDo={() => put({ born: null, bornAt: null })} />}
    </>
  )
}

export function Family() {
  const [gone, setGone] = useState<Child>()
  const { country, paused } = family.value
  const { nameOf, all } = countries()
  const units = clover.units.value
  const move = (to: string) => {
    // They count as people there do, unless they chose something else before.
    const usual = JSON.stringify(units) === JSON.stringify(unitsIn(country ?? ''))
    void share('country', 'family', { country: to })
    if (usual || !country) void clover.share('units', { ...unitsIn(to) })
  }
  const hide = (is: boolean) => void share('pause', 'family', { paused: is })
  const options = all.map((one) => ({ value: one.code, name: one.name }))
  const marks = children.value.filter((one) => alike(one, children.value)) // Two who look alike
  if (!country) options.unshift({ value: '', name: '' })
  return (
    <Sheet title={pages.family} kind="settings">
      <p class="aside">{words.tap}</p>
      {children.value.map((one) => <OnTheCard key={one.id} child={one} onRemove={() => { setGone(one); void clover.remove(one.id) }} />)}
      {gone && !children.value.some((one) => one.id === gone.id) && <Removed name={gone.name} onBack={() => void clover.putBack(gone.id)} />}
      <section>
        {marks.length > 0 && <Line name={tellApart} onClick={() => open('marks')}>{cardsSay(marks.flatMap(({ mark }) => (mark ? [{ title: mark, text: '' }] : [])))}</Line>}
        <button class="quiet" onClick={() => open('sibling')}>{another}</button>
      </section>
      <section>
        <OneOf name={countryName} line of="country" value={country ?? ''} options={options} note={words.countryWhy} onPick={move}>{country ? nameOf(country) : words.noCountry}</OneOf>
        <Blank
          name={words.starts} line of="starts" note={words.startsWhy} type="time" value={clockOf(clover.dayStart.value)} say={(at) => hourSay(minutesOf(at), local.value)}
          onPick={(at) => { if (at) void share('starts', 'family', { dayStart: minutesOf(at) }) }}
        />
        <Line name={pages.contacts} note={words.contactsWhy} onClick={() => open('settings/contacts')}>{contactsSay(contactsOf(clover.single('contacts')))}</Line>
        <Line name={pages.how} note={words.howWhy} onClick={() => open('settings/how')}>{cardsSay(howToOf(clover.single('howTo')))}</Line>
      </section>
      <section class="pause">
        {paused ? <><h3>{pause.is}</h3><button class="wide" onClick={(e) => { rest(e.currentTarget); hide(false) }}>{pause.off}</button></>
          : <Sure class="wide" name={pause.on} says={pause.sure} does={pause.does} onDo={() => hide(true)} />}
        <p>{pause.what}</p>
        <Kept of="pause" />
      </section>
    </Sheet>
  )
}
