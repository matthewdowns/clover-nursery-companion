// Everything there is besides feeds, diapers and sleep: a row for each, and what it opens. An older child has those here too.
import { useEffect } from 'preact/hooks'
import { nameInView, names, several, unshelved } from '../children.ts'
import { bare, child, clover, expecting, local, may, me, night, now, off, people, roomNow } from '../state.ts'
import { Icon } from '../ui/icons.tsx'
import { Card, Row, TabPage, Toggle } from '../ui/kit.tsx'
import { turnNight } from '../ui/night.ts'
import { go, open } from '../ui/route.ts'
import { of, together } from '../words/children.ts'
import { form } from '../words/log.ts'
import { more, rows } from '../words/more.ts'
import { ageAt } from '../words/time.ts'
import { going, unshelvedOff } from './things.ts'
import { runs, timed } from './timers.tsx'
import { note, opened, seen, type Note } from './today/notes.ts'
import { askWho, helpers, known } from './us/who.ts'

const words = (corner: { bold?: string; rest: string } | undefined) => (corner ? [corner.bold, corner.rest].filter(Boolean).join(' ') : '')

// What the other parent sent, a pinned note, and whatever else there's to say. Opened, most of it goes.
function News({ beside }: { beside: (one: Note) => boolean }) {
  const one = note.value
  useEffect(() => { if (one) seen.value = one.id }, [one?.id])
  if (!one) return null
  if (beside(one)) return null
  const { words, open: sheet, book } = one
  if (!sheet && !book) return <p class="news">{words}</p>
  return <button class="news" onClick={() => { opened(one); if (sheet) open(sheet); else go('book') }}><span>{one.pin && <Icon name="pin" size={18} />}{words}</span><Icon name="later" size={18} /></button>
}

export function More() {
  const born = child.value?.born
  const isNew = !!born && ageAt(born, now.value, local.value).days < 14 // As long as Today says it, too
  useEffect(() => void askWho(), [])
  const waits = expecting.value
  const older = unshelved.value // They have everything here. The first thing that's logged gives them a place on Today.
  const has = (kind: 'medicine' | 'temperature' | 'growth' | 'pump' | 'solids' | 'note' | 'bottle' | 'diaper' | 'sleep') => !off.value.has(kind)
  const lines = timed()
  const running = lines.flatMap(({ name, runs: one }) => (one ? `${name}, ${runs(one)}` : []))
  const air = words(roomNow.value).replace(/°(?=$| )/, ` °${clover.units.value.temperature}`)
  const guests = known.value ? helpers.value.flatMap(({ person }) => people.value.find(({ number }) => number === person)?.name || []) : []
  const family = [...(names.value ? [names.value] : []), ...[...people.value].sort((a, b) => Number(b.number === me.value) - Number(a.number === me.value) || a.number - b.number).flatMap(({ name, helps }) => (helps ? [] : name || []))]
  return (
    <TabPage name="mores" title={more.title}>
      <div class="rows">
        {!waits && <Row icon="call" tone="" name={more.signs} note={rows.signs} onClick={() => open('signs')} />}
        {isNew && <Row icon="book" tone="" name={rows.expect.name} onClick={() => open('expect')} />}
        {waits && <Row icon="call" tone="" name={more.hard} note={rows.hard} onClick={() => open('hard')} />}
      </div>
      <News beside={(one) => isNew && one.open === 'expect'} />
      {older && !waits && (
        <Card top="h2" title={rows.logFor(nameInView.value)}>
          {has('bottle') && <Row icon="bottle" tone="" name={form.feed} onClick={() => open('log/feed')} />}
          {has('diaper') && <Row icon="diaper" tone="diaper" name={form.diaper} onClick={() => open('log/diaper')} />}
          {has('sleep') && <Row icon="moon" tone="sleep" name={form.sleep.start} onClick={() => open('log/sleep')} />}
        </Card>
      )}
      <div class="rows">
        {!waits && has('medicine') && <Row name={rows.medicine.name} note={rows.medicine.small} onClick={() => open('medicine')} />}
        {!waits && has('temperature') && <Row name={rows.temperature.name} note={rows.temperature.small(several.value || !nameInView.value ? '' : of(nameInView.value))} onClick={() => open('temperature')} />}
        {!waits && has('growth') && <Row name={rows.growth.name} note={rows.growth.small} onClick={() => open('growth')} />}
        {!waits && has('pump') && !unshelvedOff('pump') && <Row name={rows.pump.name} note={runs(going('pump')) ?? rows.pump.small} onClick={() => open('pumping')} />}
        {!waits && has('solids') && <Row name={rows.solids.name} note={rows.solids.small} onClick={() => open('solids')} />}
        {!waits && lines.length > 0 && <Row name={rows.timers(lines.map(({ key }) => key))} note={running.length ? running.join('. ') : rows.also(lines.filter(({ key }) => key !== 'tummy' && key !== 'bath').map(({ name }) => name))} onClick={() => open('timers')} />}
        <Row name={rows.doctor.name} note={rows.doctor.small} onClick={() => open('doctor')} />
        {has('note') && <Row name={rows.notes.name} note={rows.notes.small} onClick={() => open('notes')} />}
      </div>
      <div class="rows">
        <Row name={rows.us} note={together(family)} onClick={() => open('us')} />
        {!may.value && <Row name={guests.length > 1 ? rows.helpers : rows.helper.name} note={guests.length ? together(guests) : rows.helper.small} onClick={() => open(guests.length ? 'settings/people' : 'join/helper')} />}
        {!bare.value && <Row name={rows.room.name} note={air ? `Room ${air}` : rows.room.small} onClick={() => open('room')} />}
        {!waits && <Row name={more.hard} note={rows.hard} onClick={() => open('hard')} />}
      </div>
      <div class="rows">
        <Toggle name={rows.night.name} note={rows.night.small} on={night.value} onChange={(on) => turnNight(on)} />
        <Row name={rows.settings.name} note={rows.settings.small} onClick={() => open('settings')} />
      </div>
    </TabPage>
  )
}
