// The printed Book: a title page, the day they came, the months, how they grew, and pages to write on and to sign. It fits
// A4 and US Letter, and it's in the page while the sheet is open, so the browser's own Print prints it too.
import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { childrenOf, type Entry } from '../../core/index.ts'
import type { PlateDay } from '../../look/plate.ts'
import { child, clover, entries, family, local, nameOf } from '../../state.ts'
import { Photo } from '../../ui/photos.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { Main, Row } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import * as words from '../../words/book.ts'
import { book } from '../../words/book.ts'
import { sizesLine } from '../../words/care.ts'
import { clockTime, fullDate, longWeekday, monthDay } from '../../words/time.ts'
import { Graph, GraphKey } from '../care/graph.tsx'
import { pointsOf } from '../care/points.ts'
import { dateOf } from '../days/calendar.ts'
import { dayNumber, dayOf } from '../days/model.ts'
import { longest, stamp } from './cover.tsx'
import { before, chosenPhotos, firstYear, gladOf, insideOf, loadKept, months } from './months.ts'
import { isEmpty, type Inside, type Month } from './pages.ts'
import { paperFor } from './paper.ts'
import { addressOf, OnPaper, picture } from './poster.tsx'
import { read } from './read.ts'
import { Verse } from './cards.tsx'
import { middle, platedOf, showing, useShown } from './shown.ts'
import type { Stretch } from './stretch.ts'

const { standalone } = navigator as { standalone?: boolean }

interface Made { url?: string; stretch?: Stretch | undefined } // Without a picture nothing was logged then.
interface Wanted { what: string; wide: number; ratio: number }
type Pictures = ReadonlyMap<string, Made>

// One or two smaller pictures stand beside the words, under a month's picture that's a little lower. More get a page of their own.
const isFew = (inside: Inside) => [1, 2].includes(inside.days.length + chosenPhotos(inside).length)

const dayName = (one: Entry) => dateOf(dayNumber(one.at))
// Every picture in it, in the order of the pages
function whatsIn(): Wanted[] {
  const all = months.value.toReversed()
  const wide = all.length > 14 ? 1080 : 1440 // 150 or 200 dots to the inch
  const { high } = paperFor(family.value.country)
  const leaving = (room: number) => (high - room) / 182
  return [
    ...all.flatMap((one) => {
      const inside = insideOf(one)
      return [{ what: String(one.n), wide, ratio: leaving(isFew(inside) ? 110 : 80) }, ...inside.days.map((day) => ({ what: dayName(day), wide: 720, ratio: 0.8 }))]
    }),
    ...(all.some((one) => one.n === 12 && one.over) ? [{ what: 'year', wide: 1440, ratio: leaving(0) }] : []),
  ]
}

// One after the other, because a phone hasn't room for all of them at once.
function usePictures(): { made: Pictures; ready: boolean } {
  const [made, setMade] = useState<{ made: Pictures; ready: boolean }>({ made: new Map(), ready: false })
  useEffect(() => {
    let on = true
    const all = new Map<string, Made>()
    const urls: string[] = []
    const make = async () => {
      await Promise.all([loadKept(), clover.loadKinds('growth', 'solids')])
      for (const { what, wide, ratio } of whatsIn()) {
        const shows = showing(what)!
        const found = []
        for (const one of shows.parts) found.push(await read(one))
        const plated = platedOf(shows, found)
        const file = plated.days.length ? await picture({ ...plated, title: shows.title, name: child.value?.name ?? '', dates: shows.printed, span: shows.span }, wide, ratio, () => on) : undefined
        if (file && !all.has('front')) all.set('front', { url: await addressOf(await stampOn(plated.days), urls) })
        all.set(what, { stretch: found[0], ...(file && { url: await addressOf(file, urls) }) })
        if (!on) return urls.forEach(URL.revokeObjectURL)
        setMade({ made: new Map(all), ready: false })
      }
      setMade({ made: all, ready: true })
    }
    void make().catch(() => {})
    return () => {
      on = false
      urls.forEach(URL.revokeObjectURL)
    }
  }, [])
  return made
}

// The photos come out of the phone's storage a little later than everything else. Nobody waits for one that can't be read.
function usePhotosIn(ready: boolean): boolean {
  const [there, setThere] = useState(false)
  useEffect(() => {
    if (!ready) return
    let left = 50
    const timer = setInterval(() => {
      if (left-- && [...document.querySelectorAll('.bound .photo')].some((one) => !one.querySelector('img')?.complete)) return
      clearInterval(timer)
      setThere(true)
    }, 100)
    return () => clearInterval(timer)
  }, [ready])
  return there
}

// The first whole day once more, as on the cover, but in ink
async function stampOn(days: readonly PlateDay[]): Promise<Blob> {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1440, height: 640 })
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 1440, 640)
  ctx.scale(4, 4)
  stamp(ctx, days[1] ?? days[0]!, { spine: 0, w: 360, top: 0, h: 160, foil: '#1f1410', cloth: '#ffffff' })
  return new Promise((then) => canvas.toBlob((blob) => then(blob!), 'image/png'))
}

const Lines = ({ n }: { n: number }) => <div class="lines">{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>
const Blank = ({ name }: { name: string }) => <p class="blank"><span>{name}</span><i /></p>

function MonthPages({ month, pictures }: { month: Month; pictures: Pictures }) {
  const all = insideOf(month)
  const inside = { ...all, letters: all.letters.filter(({ waits }) => !waits) } // Nobody reads the others before their day.
  const { lines, firsts, letters, days } = inside
  const { url, stretch } = pictures.get(String(month.n)) ?? {}
  const glad = gladOf(month, stretch)
  const shows = showing(String(month.n))
  if (!url && isEmpty(inside) && !glad) return null
  const others = [
    ...days.map((one) => { const { url: day } = pictures.get(dayName(one)) ?? {}; return day ? <img key={one.id} src={day} alt={one.d.text ?? ''} /> : <p key={one.id}><b>{one.d.text}</b> {monthDay(one.at, local.value)}</p> }),
    ...chosenPhotos(inside).map(({ photo, words: under }) => <figure key={photo.id}><Photo large name={photo.d.file!} by={photo.by} text={photo.d.text} />{under && <figcaption>{under}</figcaption>}</figure>),
  ]
  const few = isFew(inside)
  return (
    <section>
      {url ? <img src={url} alt={shows!.title} /> : <><h1>{shows?.title ?? words.monthTitle(0)}</h1><p>{shows?.dates}</p></>}
      {few && <div class={`few of-${others.length}`}>{others}</div>}
      {lines.map((one) => <Verse key={one.id} note={one} />)}
      {!lines.length && <Lines n={isEmpty(inside) ? 4 : 2} />}
      {firsts.length > 0 && <ul class="chronicle">{firsts.map((one) => <li key={one.id}><b>{one.d.title}</b> <span>{monthDay(one.at, local.value)}</span>{one.note && <em>{one.note}</em>}</li>)}</ul>}
      {glad && <p>{glad}</p>}
      {letters.map(({ letter }) => <blockquote key={letter.id}><p>{letter.d.text}</p><p>{[nameOf(letter.by), fullDate(letter.at, local.value)].filter(Boolean).join(', ')}</p></blockquote>)}
      {!few && others.length > 0 && <div class="two-up">{others}</div>}
    </section>
  )
}

function Pages({ pictures }: { pictures: Pictures }) {
  const { name = '', number = 1, bornAt = null } = child.value ?? {}
  const oldest = months.value.at(-1)
  if (!oldest) return null
  const born = middle(oldest.from)
  const grown = (['weight', 'length', 'head'] as const).map((measure) => ({ measure, points: pointsOf(entries.value, measure, number) })).filter((one) => one.points.length > 1)
  const atBirth = entries.value.findLast((one): one is Entry<'growth'> => one.kind === 'growth' && childrenOf(one).includes(number) && Math.abs(one.at - born) < 3 * 86400)
  const [front, year] = ['front', 'year'].map((one) => pictures.get(one)?.url)
  const { high } = paperFor(family.value.country)
  const across = Math.round((328 * 182 * 3) / (high - 58)) // So that three of them fill a page
  const rows = (room: number) => Math.round((high - room) / 10)
  const time = bornAt === null ? '' : clockTime(dayOf(oldest.from).from + bornAt * 60, local.value)
  return (
    <>
      <section class="front" style={{ '--long': longest(name || book.baby) }}>
        <h1>{name || book.baby}</h1>
        {front && <img src={front} alt="" />}
        <p>{book.born(fullDate(born, local.value))}</p>
        <p>{family.value.dedication}</p>
      </section>
      <section class="filled">
        <h1>{words.came(name, `${longWeekday(born, local.value)}, ${fullDate(born, local.value)}`, time)}</h1>
        <p>{atBirth && sizesLine({ ...atBirth.d, percentile: undefined }, local.value)}</p>
        {book.blanks.map((one) => <Blank key={one} name={one} />)}
        <Lines n={rows(124)} />
      </section>
      <MonthPages month={before.value} pictures={pictures} />
      {months.value.toReversed().map((one) => <MonthPages key={one.n} month={one} pictures={pictures} />)}
      {year && <section><img src={year} alt={book.year} /></section>}
      {grown.length > 0 && <section><h1>{book.grown}</h1>{grown.map(({ measure, points }) => <figure key={measure} class="grown"><GraphKey points={points} measure={measure} /><Graph points={points} measure={measure} width={across} /></figure>)}</section>}
      <section class="filled"><Lines n={rows(0)} /></section>
      <section class="filled"><h1>{book.signed}</h1><Lines n={rows(20)} /></section>
    </>
  )
}

export function PrintedSheet() {
  const { made, ready } = usePictures()
  const there = usePhotosIn(ready)
  const sheets: ComponentChildren[] = [...made].flatMap(([what, { url }]) => (url && !/-|front/.test(what) ? [<img key={what} src={url} alt="" />] : []))
  const year = useShown('year')
  const all = months.value.length + (firstYear.value.to <= dayNumber(clover.now()) ? 1 : 0)
  return (
    <Sheet title={book.printed} foot={<Main lacks={!there && words.drawing(Math.min(all, sheets.length + 1), all)} onClick={() => window.print()}>{book.printAll}</Main>}>
      <div class="proofs">{sheets}</div>
      {[...made.values()].some((one) => one.stretch?.all === false) && <p class="note">{book.away}</p>}
      <p class="note">{book.printedAbout(paperFor(family.value.country).name)}{standalone && ` ${book.noPrinter}`}</p>
      {!!year?.plated?.days.length && <div class="rows"><Row name={words.drawingOf(book.theYear)} note={book.yearNote} onClick={() => open('poster/year')} /></div>}
      {ready && <OnPaper kind="bound"><Pages pictures={made} /></OnPaper>}
    </Sheet>
  )
}
