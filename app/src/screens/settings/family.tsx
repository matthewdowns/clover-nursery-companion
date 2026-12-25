// The family's details: each child's, and where home is
import { useState } from 'preact/hooks'
import { canTakeBack, several } from '../../children.ts'
import type { Child, Members } from '../../core/index.ts'
import { alike } from '../../day/children.ts'
import { children, clover, family, local, now } from '../../state.ts'
import { Card, Field, Row } from '../../ui/kit.tsx'
import { rest } from '../../ui/press.ts'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { another, nameFor, tellApart } from '../../words/children.ts'
import { addBirth, country as countryName } from '../../words/join.ts'
import { cardsSay, daySay, family as words, itself, pages, pause } from '../../words/settings.ts'
import { hourSay } from '../../words/time.ts'
import { dayOf } from '../join/day.tsx'
import { countries } from '../join/place.tsx'
import { unitsIn } from '../join/rules.ts'
import { edit, share } from './keep.ts'
import { Blank, Kept, OneOf, Sure } from './line.tsx'
import { Removed } from './list.tsx'
import { clockOf, minutesOf } from './sums.ts'

function OnTheCard({ child, onRemove }: { child: Child; onRemove: () => void }) {
  const { id, name, born, bornAt, due, number } = child
  const line = `child${number}`
  const put = (members: Members) => void edit(line, id, members)
  const say = (day: string) => (day ? daySay(day, now.value, local.value) : words.noCountry)
  const whose = several.value ? nameFor(child) : undefined
  return (
    <Card>
      <Field name={words.name} whose={whose} most={60} value={name} onSave={(is) => put({ name: is })} />
      {born && <Blank name={words.bornOn} whose={whose} type="date" value={born} most={dayOf(now.value)} say={say} onPick={(day) => { if (day) put({ born: day }) }} />}
      {born && (
        <Blank
          name={words.bornAt} whose={whose} type="time" value={bornAt === null ? '' : clockOf(bornAt)} say={(at) => (at ? hourSay(minutesOf(at), local.value) : words.noCountry)}
          onPick={(at) => put({ bornAt: at ? minutesOf(at) : null })}
        />
      )}
      <Blank name={words.dueOn} whose={whose} type="date" value={due ?? ''} least={due ? undefined : born ?? undefined} say={say} onPick={(day) => put({ due: day || null })} />
      {!born && <Row name={addBirth} onClick={() => open(several.value ? `born/${number}` : 'born')} />}
      <Kept of={line} />
      {canTakeBack(child) && <Sure class="quiet" name={words.mistake(name)} says={words.mistakeWhy(name)} not={words.notRemoved(name)} onDo={onRemove} />}
      {born && born > dayOf(now.value - 28 * 86400) && <Sure class="quiet" name={words.notBorn(name)} says={words.notBornWhy} does={words.deleteBirth} onDo={() => put({ born: null, bornAt: null })} />}
    </Card>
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
    <Sheet page title={pages.family} kind="settings">
      {children.value.map((one) => <OnTheCard key={one.id} child={one} onRemove={() => { setGone(one); void clover.remove(one.id) }} />)}
      {gone && !children.value.some((one) => one.id === gone.id) && <Removed name={gone.name} onBack={() => void clover.putBack(gone.id)} />}
      <Card>
        {marks.length > 0 && <Row name={tellApart} note={cardsSay(marks.flatMap(({ mark }) => (mark ? [{ title: mark, text: '' }] : [])))} onClick={() => open('marks')} />}
        <Row name={another} icon="plus" onClick={() => open('sibling')} />
      </Card>
      <Card>
        <OneOf name={countryName} value={country ?? ''} options={options} note={words.countryWhy} onPick={move}>{country ? nameOf(country) : words.noCountry}</OneOf>
        <Kept of="country" />
      </Card>
      <p class="note">{itself}</p>
      <section class="card pause">
        {paused ? <><h3>{pause.is}</h3><button class="wide" onClick={(e) => { rest(e.currentTarget); hide(false) }}>{pause.off}</button></>
          : <Sure class="wide" name={pause.on} says={pause.sure} does={pause.does} onDo={() => hide(true)} />}
        <p>{pause.what}</p>
        <Kept of="pause" />
      </section>
    </Sheet>
  )
}
