// A page of the Book: a picture, its name, and what the family put on it. Its name leads to it, and so does the button at
// the end. A tap anywhere on the page does the same, only a photo opens by itself.
import type { ComponentChildren } from 'preact'
import { useLayoutEffect, useMemo } from 'preact/hooks'
import type { Entry } from '../../core/index.ts'
import { turnOf } from '../../look/bouquet.ts'
import { skyBehind } from '../../look/range.ts'
import { clover, local, look, nameOf, now, people } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Means } from '../../ui/means.tsx'
import { holder, Photo } from '../../ui/photos.tsx'
import { open } from '../../ui/route.ts'
import * as words from '../../words/book.ts'
import { monthDay, tied, type Local } from '../../words/time.ts'
import { letterRow } from '../../words/us.ts'
import { dateOf } from '../days/calendar.ts'
import { dayNumber } from '../days/model.ts'
import { Asks } from './closing.tsx'
import { chosenPhotos, gladOf, insideOf, isHere, whose } from './months.ts'
import { isEmpty, type Inside, type Month } from './pages.ts'
import { Plate, useNear } from './plate.tsx'
import { useStretches } from './read.ts'
import { useShown, type Shown } from './shown.ts'

const onDay = (utc: number, at: Local = local.value) => monthDay(utc, at)

const Title = ({ shown, month, near, comes = false, onClick }: { shown: Shown; month: number; near: boolean; comes?: boolean; onClick: () => void }) => (
  <div class="plate" style={{ '--behind': skyBehind(month), '--turn': turnOf(month) }}>
    {shown.plated?.days.length !== 0 && <Plate of={shown.plated} near={near} comes={comes} />}
    <header>
      <h2><button onClick={onClick}>{words.ofWhom(whose.value, shown.title)}<Icon name="later" size={24} /></button></h2>
      <p>{shown.dates}</p>
      {shown.plated?.days.length !== 0 && <Means each={words.each[look.value]} />}
    </header>
  </div>
)

function KeptDay({ day, near }: { day: Entry<'pressed'>; near: boolean }) {
  const shown = useShown(dateOf(dayNumber(day.at)), near)
  const plated = useMemo(() => shown?.plated && { ...shown.plated, number: '' }, [shown?.plated]) // Until it has been read, its picture's place is kept.
  return (
    <figure>
      {plated?.days.length !== 0 && <Plate of={plated} near={near} />}
      <figcaption>{day.d.text && <b>{day.d.text}</b>} <span>{words.drawingOf(tied(onDay(day.at)))}{shown?.hours && !!plated?.days.length && `, ${tied(shown.hours)}`}</span></figcaption>
    </figure>
  )
}

const Line = ({ name, when }: { name: ComponentChildren; when: string }) => <li><b>{name}</b> <span>{when}</span></li>
// One that waits is there too, with the day it opens.
function LetterLine({ letter, waits }: Inside['letters'][number]) {
  const { big, small = '' } = letterRow(letter, true, nameOf(letter.by), now.value, local.value)
  return waits ? <Line name={big} when={small} /> : <Line name={words.book.letter(nameOf(letter.by))} when={onDay(letter.at)} />
}

// What a parent wrote at the end of a month
export const Verse = ({ note: { d, by } }: { note: Entry<'month'> }) => (
  <div>
    <p class={`verse ${d.text!.length > 140 ? 'long' : ''}`}>{d.text}</p>
    {people.value.length > 1 && <small>{words.writtenBy(nameOf(by))}</small>}
  </div>
)

interface KeepsProps {
  month: Month
  near?: boolean
  glad?: string
  away?: boolean // Some of it is only on Clover.
  bare?: boolean // Without a picture
  ruled?: boolean // With a line to write on, if there's none yet
}
function Keeps({ month, near = false, glad, away, bare, ruled }: KeepsProps) {
  const inside = insideOf(month)
  const { lines, firsts, letters, days, photos } = inside
  const shots = chosenPhotos(inside)
  const told = firsts.filter((one) => !shots.some(({ first }) => first === one)).toReversed()
  const elsewhere = clover.photos.names.value ? photos.filter((one) => !isHere(one)) : []
  const empty = isEmpty(inside)
  const nothing = empty && bare && !glad && !away
  const touch = (e: Event) => {
    const on = e.target as Element
    const photo = on.closest<HTMLElement>('[data-photo]')
    open(photo ? `photo/${photo.dataset.photo}` : `month/${month.n}${on.matches('.ruled') ? '/line' : ''}`)
  }
  return (
    <div class="keeps" onClick={touch}>
      {away && <p>{words.book.away}</p>}
      {lines.map((one) => <Verse key={one.id} note={one} />)}
      {nothing ? <p>{words.book.nothingYet}</p> : ruled && !lines.length && <p class="ruled">{words.closingLine(month.n)}</p>}
      {told.length + letters.length > 0 && (
        <ul class="chronicle">
          {told.map((one) => <Line key={one.id} name={one.d.title} when={onDay(one.at)} />)}
          {letters.map((one) => <LetterLine key={one.letter.id} {...one} />)}
        </ul>
      )}
      {days.length > 0 && <div class="specimens">{days.map((one) => <KeptDay key={one.id} day={one} near={near} />)}</div>}
      {shots.length > 0 && <div class="shots">{shots.map(({ photo, words: under, first }, i) => <figure key={photo.id} data-photo={photo.id}><Photo large={near && !i && shots.length % 2 > 0} name={photo.d.file!} by={photo.by} text={photo.d.text} /><figcaption>{under && <b>{under}</b>} <span>{onDay((first ?? photo).at)}</span></figcaption></figure>)}</div>}
      {elsewhere.length > 0 && <p>{words.photosElsewhere(elsewhere.length, holder(elsewhere[0]!.by))}</p>}
      {glad && <p>{glad}</p>}
      <div class="chips"><button>{empty ? words.addThings(!month.over) : words.edit(month.n)}</button></div>
    </div>
  )
}

export function MonthSpread({ month, closing }: { month: Month; closing: boolean }) {
  const [box, near] = useNear<HTMLElement>()
  const shown = useShown(String(month.n), near)!
  const [stretch] = useStretches([month], near)
  // The Book opens at the page that's new.
  useLayoutEffect(() => { if (closing) box.current!.scrollIntoView() }, [])
  return (
    <section class="spread" ref={box}>
      <Title shown={shown} month={month.n} near={near} comes={closing} onClick={() => open(`month/${month.n}`)} />
      {closing && <Asks month={month} />}
      <Keeps month={month} near={near} glad={gladOf(month, stretch)} away={!shown.all} bare={shown.plated?.days.length === 0} ruled={month.over && !closing} />
    </section>
  )
}

export function YearSpread() {
  const [box, near] = useNear<HTMLElement>()
  const shown = useShown('year', near)!
  const go = () => open('poster/year')
  return (
    <section class="spread" ref={box}>
      <Title shown={shown} month={0} near={near} onClick={go} />
      <div class="keeps" onClick={go}><div class="chips"><button>{words.book.takeOut}</button></div></div>
    </section>
  )
}

// What was kept from the time before they came
export function EarlySpread({ month }: { month: Month }) {
  if (isEmpty(insideOf(month))) return null
  return (
    <section class="spread">
      <div class="plate"><header><h2><button onClick={() => open('month/0')}>{words.ofWhom(whose.value, words.monthTitle(0))}<Icon name="later" size={24} /></button></h2></header></div>
      <Keeps month={month} />
    </section>
  )
}
