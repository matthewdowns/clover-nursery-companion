// The Baby book as a list: a card for each month that has something in it, the newest first. What's drawn is a tap away.
import { useLayoutEffect } from 'preact/hooks'
import { childrenOf, type Entry } from '../../core/index.ts'
import { child, clover, entries, local, nameOf, now, people } from '../../state.ts'
import { Row } from '../../ui/kit.tsx'
import { holder, Photo } from '../../ui/photos.tsx'
import { open } from '../../ui/route.ts'
import * as words from '../../words/book.ts'
import { sizesLine } from '../../words/care.ts'
import { age, clockTime, fullDate, monthDay } from '../../words/time.ts'
import { letterRow } from '../../words/us.ts'
import { dateOf } from '../days/calendar.ts'
import { dayNumber, dayOf } from '../days/model.ts'
import { Asks } from './closing.tsx'
import { insideOf, isHere, months } from './months.ts'
import { isEmpty, type Month } from './pages.ts'
import { useNear } from './plate.tsx'
import { middle } from './shown.ts'

// What a parent wrote at the end of a month
export const Verse = ({ note: { d, by } }: { note: Entry<'month'> }) => (
  <div>
    <p class={`verse ${d.text!.length > 140 ? 'long' : ''}`}>{d.text}</p>
    {people.value.length > 1 && <small>{words.writtenBy(nameOf(by))}</small>}
  </div>
)

// "December 19, 10 weeks old"
const dated = (at: number) => {
  const old = child.value?.born ? age(child.value.born, at, local.value) : ''
  return [monthDay(at, local.value), /^\d/.test(old) && `${old} old`].filter(Boolean).join(', ')
}

interface ShotProps {
  photo: Entry<'photo'>
  name?: string // The milestone that it belongs to
  small: string
  to: string
  near: boolean
}
const Shot = ({ photo, name = photo.d.text, small, to, near }: ShotProps) => (
  <button class="row shot" data-photo={photo.id} onClick={() => open(to)}>
    <Photo large={near} name={photo.d.file!} by={photo.by} text={photo.d.text} />
    <span class="name">{name}<small>{small}</small></span>
  </button>
)

// Everything that was put in a month, the newest first
export function Things({ month, near = true }: { month: Month; near?: boolean }) {
  const { lines, firsts, letters, days, photos } = insideOf(month)
  const { value: names } = clover.photos.names
  const here = photos.filter(isHere)
  const elsewhere = names ? photos.filter((one) => !isHere(one)) : []
  const all = [
    ...firsts.map((one) => {
      const photo = here.find((each) => each.d.on === one.id)
      const to = `first/${one.id}`
      return { at: one.at, row: photo ? <Shot key={one.id} photo={photo} name={one.d.title!} small={dated(one.at)} to={to} near={near} /> : <Row key={one.id} name={one.d.title} note={dated(one.at)} onClick={() => open(to)} /> }
    }),
    ...here.filter((one) => !firsts.some(({ id }) => id === one.d.on)).map((one) => ({ at: one.at, row: <Shot key={one.id} photo={one} small={dated(one.at)} to={`photo/${one.id}`} near={near} /> })),
    ...letters.map(({ letter, waits }) => {
      const { big, small } = letterRow(letter, true, nameOf(letter.by), now.value, local.value) // One that waits says the day it opens.
      return { at: letter.at, row: <Row key={letter.id} name={waits ? big : words.book.letter(nameOf(letter.by))} note={waits ? small : dated(letter.at)} onClick={() => open(`letter/${letter.id}`)} /> }
    }),
    ...days.map((one) => {
      const drawing = words.drawingOf(monthDay(one.at, local.value))
      return { at: one.at, row: <Row key={one.id} name={one.d.text || drawing} note={one.d.text && drawing} onClick={() => open(`keep/${dateOf(dayNumber(one.at))}`)} /> }
    }),
  ].sort((a, b) => b.at - a.at)
  return (
    <>
      {lines.map((one) => <Row key={one.id} name={<span class="penned">{one.d.text}</span>} note={[words.lineFor(month.n), people.value.length > 1 && nameOf(one.by)].filter(Boolean).join(', ')} onClick={() => open(`month/${month.n}/line`)} />)}
      {all.map(({ row }) => row)}
      {elsewhere.length > 0 && <p class="soft">{words.photosElsewhere(elsewhere.length, holder(elsewhere[0]!.by))}</p>}
    </>
  )
}

// The day they came, with what they weighed then
function Born({ from }: Month) {
  const { bornAt, number = 1 } = child.value ?? {}
  const born = middle(from)
  const sizes = entries.value.findLast((one): one is Entry<'growth'> => one.kind === 'growth' && childrenOf(one).includes(number) && Math.abs(one.at - born) < 3 * 86400)
  const time = bornAt === null || bornAt === undefined ? '' : clockTime(dayOf(from).from + bornAt * 60, local.value)
  return <Row name={words.book.bornRow} note={<>{[fullDate(born, local.value), time].filter(Boolean).join(', ')}{sizes && <><br />{sizesLine({ ...sizes.d, percentile: undefined }, local.value)}</>}</>} />
}

export const has = (month: Month) => !isEmpty(insideOf(month))

interface CardProps { month: Month; closing?: boolean }
export const MonthCard = (props: CardProps) => (has(props.month) || props.closing || props.month.n === 1 ? <Card {...props} /> : null)
function Card({ month, closing }: CardProps) {
  const [box, near] = useNear<HTMLElement>()
  const { n, from, to, over } = month
  // The Book opens at the month that's new.
  useLayoutEffect(() => { if (closing) box.current!.scrollIntoView({ block: 'center' }) }, [])
  return (
    <section class="card grown-by" ref={box}>
      <h3>{n ? words.monthOf(n, monthDay(middle(from), local.value), over ? monthDay(middle(to - 1), local.value) : '') : words.monthTitle(0)}</h3>
      {closing && <Asks month={month} />}
      <Things month={month} near={near} />
      {n === 1 && <Born {...month} />}
      {n > 0 && <Row name={words.drawingOf(`month ${n}`)} onClick={() => open(`month/${n}`)} />}
    </section>
  )
}

// Those that have a card have their drawing on it.
export const DrawnMonths = () => <div class="rows">{months.value.map(({ n }) => <Row key={n} name={words.drawingOf(`month ${n}`)} onClick={() => open(`month/${n}`)} />)}</div>
