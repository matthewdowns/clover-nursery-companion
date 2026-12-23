// The days before, as ridges, flowers or bars. The day someone picks is in the sheet under them.
import { computed, signal } from '@preact/signals'
import type { ComponentChildren } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { drawFlower } from '../src/look/bloom.ts'
import { ease, Moves } from '../src/look/canvas.ts'
import { awake, landUntil, writtenLand, type Land } from '../src/look/day.ts'
import { drawWeek } from '../src/look/hills.ts'
import { age, type Diaper, type Feed, type Log, type Other, type Sleep } from './family.ts'
import { Icon, type IconName } from './icons.tsx'
import { usePicture, type Paint } from './picture.tsx'
import { asleep, dayLog, endOf, hourOf, night, now } from './state.ts'
import { Strip } from './strip.tsx'
import { clockTime, diaperWords, feedWords, long } from './words.ts'

// Days count from the 22nd, which is 0. Wren was born on day `first`.
const first = -age
const today = computed(() => Math.floor(now.value / 24))
const chosen = signal<number | undefined>(undefined)
const picked = computed(() => chosen.value ?? today.value)
const turned = signal(0) // how many pages back

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const dateOf = (d: number) => new Date(2026, 11, 22 + d)
const dayOf = (date: Date) => Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(2026, 11, 22)) / 864e5)
const weekday = (d: number) => weekdays[dateOf(d).getDay()]!
const monthOf = (d: number) => months[dateOf(d).getMonth()]!
const fullName = (d: number, short = false) => (d === today.value ? 'Today' : d === today.value - 1 ? 'Yesterday' : `${short ? weekday(d).slice(0, 3) : weekday(d)}, ${monthOf(d)} ${dateOf(d).getDate()}`)

const inRow = 8
const page = computed(() => {
  const last = Math.max(today.value - turned.value * inRow, first + inRow - 1)
  return Array.from({ length: inRow }, (_, i) => last - inRow + 1 + i).filter((d) => d >= first)
})
const month = computed(() => {
  const date = dateOf(today.value)
  const from = dayOf(new Date(date.getFullYear(), date.getMonth() - turned.value, 1))
  const to = dayOf(new Date(date.getFullYear(), date.getMonth() - turned.value + 1, 1))
  return { from, to, empty: dateOf(from).getDay() }
})

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const totals = (day: Log) => `${count(day.feeds.length, 'feed')}, ${count(day.diapers.length, 'diaper')}`

function Page({ name, more, children }: { name: string; more: boolean; children: ComponentChildren }) {
  const all = useRef<HTMLElement>(null)
  const turn = (by: number) => { turned.value += by; chosen.value = undefined }
  useLayoutEffect(() => { all.current!.scrollTop = 0 }, [picked.value])
  return (
    <main class="page days" ref={all}>
      <div class="picture">
        <header>
          <h1>{name}</h1>
          <button aria-label="Earlier" disabled={!more} onClick={() => turn(1)}><Icon name="earlier" /></button>
          <button aria-label="Later" disabled={!turned.value} onClick={() => turn(-1)}><Icon name="later" /></button>
        </header>
        {children}
      </div>
      <Sheet d={picked.value} />
    </main>
  )
}

const DayButton = ({ d, children }: { d: number; children?: ComponentChildren }) => (
  <button class="day" aria-pressed={d === picked.value} aria-label={`${fullName(d)}, ${totals(dayLog(d))}`} onClick={() => (chosen.value = d)}>{children}</button>
)

// The start of the movement when the page is turned
function arrivals() {
  const moves = new Moves()
  let shown: number | undefined
  return (time: number, long: number) => {
    if (shown !== turned.value) moves.go('rise', 0, 1, long, ease.out, shown === undefined ? 60 : 0)
    shown = turned.value
    return { rise: moves.at('rise', time, 1), night: moves.follow('night', night.value ? 1 : 0, time, 900), busy: () => moves.busy(time) }
  }
}

const lands = new Map<number, Land>()
function landOn(d: number): Land {
  const had = lands.get(d)
  if (had) return had
  const sleeps = [-1, 0, 1].flatMap((n) => (d + n > today.value ? [] : dayLog(d + n).sleeps.map((one) => [one.from + n * 24, one.to + n * 24] as const)))
  if (d === today.value) return landUntil(sleeps, [], -12, now.value - d * 24, !!asleep.value)
  const land = writtenLand(awake(sleeps, -12, 26), -12, 26)
  if (d < -2) lands.set(d, land)
  return land
}

function ridges(canvas: HTMLCanvasElement): Paint {
  const rows = canvas.parentElement!.querySelector<HTMLElement>('.rows')!
  const arrive = arrivals()
  return (ctx, w, h, time) => {
    const { rise, night, busy } = arrive(time, 1200)
    const all = page.value
    const gap = rows.offsetHeight / all.length
    drawWeek(ctx, {
      w, h, gap, words: rows.offsetTop - gap, ground: rows.offsetTop + gap * (all.length - 0.6), letters: 15, rise, night, red: false, sky: hourOf(now.value),
      count: all.length, away: 0, hours: [[0, '12 am'], [6, '6 am'], [12, 'Noon'], [18, '6 pm']],
      ridge: (ago) => {
        const d = all[all.length - 1 - ago]
        return d === undefined ? undefined : { name: d === today.value ? 'Today' : `${weekday(d).slice(0, 3)} ${dateOf(d).getDate()}`, land: landOn(d), lights: dayLog(d).feeds.map((one) => one.t), until: until(d), on: d === picked.value ? 1 : 0 }
      },
    })
    return busy()
  }
}

export function HillsDays() {
  const canvas = usePicture(ridges, () => [picked.value, turned.value])
  const all = page.value
  return (
    <Page name={monthOf(all[all.length - 1]!)} more={all[0]! > first}>
      <canvas ref={canvas} aria-hidden="true" />
      <div class="rows">{all.map((d) => <DayButton key={d} d={d} />)}</div>
    </Page>
  )
}

function flowers(canvas: HTMLCanvasElement): Paint {
  const arrive = arrivals()
  return (ctx, _w, _h, time) => {
    const { rise, night, busy } = arrive(time, 1500)
    const buttons = [...canvas.parentElement!.querySelectorAll<HTMLElement>('.day')]
    const { from } = month.value
    buttons.forEach((button, i) => {
      const size = Math.min(button.offsetWidth * 0.98, button.offsetHeight - 17)
      const petals = dayLog(from + i).feeds.map((one) => ({ t: one.t, shape: one.who === 'robin' ? 'round' as const : 'pointed' as const }))
      const sleeps = dayLog(from + i).sleeps.map((one) => [one.from, Math.min(one.to, 24)] as const)
      const open = Math.min(1, Math.max(0, rise * 2.1 - (i / 31) * 1.1))
      drawFlower(ctx, { x: button.offsetLeft + button.offsetWidth / 2, y: button.offsetTop + size / 2, size, petals, sleeps, open, strong: from + i === picked.value ? 1 : 0 }, { dusk: 0, night, red: false })
    })
    return busy()
  }
}

export function BloomDays() {
  const canvas = usePicture(flowers, () => [picked.value, turned.value])
  const { from, to, empty } = month.value
  const all = Array.from({ length: to - from }, (_, i) => from + i)
  return (
    <Page name={monthOf(from)} more={from > first}>
      <canvas ref={canvas} aria-hidden="true" />
      <div class="month" key={from}>
        {weekdays.map((name) => <span key={name} class="weekday" aria-hidden="true">{name[0]}</span>)}
        {all.map((d, i) => {
          const style = i ? undefined : { gridColumnStart: empty + 1 }
          return d > today.value || d < first
            ? <span key={d} class="none" style={style}>{dateOf(d).getDate()}</span>
            : <span key={d} style={style}><DayButton d={d}>{dateOf(d).getDate()}</DayButton></span>
        })}
      </div>
    </Page>
  )
}

export function BlocksDays() {
  const all = page.value
  return (
    <Page name={monthOf(all[all.length - 1]!)} more={all[0]! > first}>
      <Hours />
      <div class="rows" key={all[0]}>
        {[...all].reverse().map((d) => (
          <DayButton key={d} d={d}><b>{dateOf(d).getDate()}</b><Strip day={dayLog(d)} from={0} to={24} until={until(d)} /></DayButton>
        ))}
      </div>
    </Page>
  )
}

const until = (d: number) => (d === today.value ? now.value - d * 24 : 24)
const Hours = () => <p class="hours" aria-hidden="true"><span>12 am</span><span>6 am</span><span>Noon</span><span>6 pm</span></p>

interface Entry { id: number; t: number; icon: IconName | 'L' | 'R'; kind: string; words: string }
const fed = (one: Feed): Entry => ({ id: one.id, t: one.t, icon: one.how === 'bottle' ? 'bottle' : one.how === 'left' ? 'L' : 'R', kind: 'fed', words: endOf(one) === Infinity ? 'Feeding now' : feedWords(one) })
const slept = (one: Sleep, left: number): Entry => ({ id: one.id, t: one.from, icon: 'moon', kind: 'slept', words: one.to > left ? 'Asleep' : `Slept ${long(Math.round((one.to - one.from) * 60))}` })
const changed = (one: Diaper): Entry => ({ id: one.id, t: one.t, icon: 'diaper', kind: 'changed', words: diaperWords(one) })
const done = (one: Other): Entry => ({ id: one.id, t: one.t, icon: 'plus', kind: 'other', words: one.name })

function Sheet({ d }: { d: number }) {
  const day = dayLog(d)
  const entries = [...day.feeds.map(fed), ...day.sleeps.map((one) => slept(one, now.value - d * 24)), ...day.diapers.map(changed), ...day.others.map(done)].sort((a, b) => b.t - a.t)
  return (
    <section class="sheet" key={d}>
      <h2>{fullName(d, true)}<small>{totals(day)}</small></h2>
      <Strip day={day} from={0} to={24} until={until(d)} mark={d === today.value ? until(d) : undefined} />
      <Hours />
      <ul>
        {entries.map((one) => (
          <li key={one.id} class={one.kind}>
            <i aria-hidden="true">{one.icon.length > 1 ? <Icon name={one.icon as IconName} size={18} width={2.2} /> : one.icon}</i>{one.words}<time>{clockTime(one.t)}</time>
          </li>
        ))}
      </ul>
    </section>
  )
}

// Coming back to the page starts from today.
export const forget = () => { chosen.value = undefined; turned.value = 0 }
