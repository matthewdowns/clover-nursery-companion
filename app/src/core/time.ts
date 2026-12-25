// Times are UTC seconds. A zone says how far local time is from UTC at any of them.
import type { ZoneSetting } from './types.ts'

const DAY = 86400

export interface Zone {
  offsetAt(utc: number): number // Seconds east of UTC
}

export interface Civil {
  year: number
  month: number // 1–12
  day: number
  hour: number
  minute: number
  second: number
  weekday: number // 0 is Sunday
}

const daysOf = (year: number, month: number, day: number) => Date.UTC(year, month - 1, day) / 1000 / DAY

export function civil(utc: number, zone: Zone): Civil {
  const date = new Date((utc + zone.offsetAt(utc)) * 1000)
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
    second: date.getUTCSeconds(),
    weekday: date.getUTCDay(),
  }
}

// The UTC time of a time on the wall. One that comes twice means the first. One that's skipped, when
// summer time starts, means as long after the change as it would have been.
export function utcOf(zone: Zone, year: number, month: number, day: number, seconds = 0): number {
  const wall = daysOf(year, month, day) * DAY + seconds
  const before = zone.offsetAt(wall - DAY)
  const after = zone.offsetAt(wall + DAY)
  const first = wall - Math.max(before, after)
  const second = wall - Math.min(before, after)
  if (first + zone.offsetAt(first) === wall) return first
  if (second + zone.offsetAt(second) === wall) return second
  return wall - before
}

// The same, but of a time that comes twice, the one nearer to `near`
export function utcNear(zone: Zone, near: number, year: number, month: number, day: number, seconds = 0): number {
  const first = utcOf(zone, year, month, day, seconds)
  const back = zone.offsetAt(first) - zone.offsetAt(first + DAY)
  const again = first + back
  return back > 0 && zone.offsetAt(again) === zone.offsetAt(first) - back && Math.abs(again - near) < Math.abs(first - near) ? again : first
}

// What an entry's `zone` holds: minutes from UTC, to the nearest quarter of an hour.
export const zoneMinutes = (zone: Zone, utc: number) => Math.round(zone.offsetAt(utc) / 900) * 15

// An entry's own zone, for showing it at the hour it happened.
export const fixedZone = (minutes: number): Zone => ({ offsetAt: () => minutes * 60 })

export const phoneZone: Zone = {
  offsetAt: (utc) => -new Date(utc * 1000).getTimezoneOffset() * 60,
}

// The rule of Clover's zone. A new one runs on UTC until a phone has told it where it is, and that counts as none.
export const ruleOf = (zone: ZoneSetting | null) => (zone && (zone.name || zone.rule !== 'UTC0') ? zone.rule : '')

interface Rule {
  kind: 'M' | 'J' | 'D'
  day: number
  month: number
  week: number
  weekday: number
  time: number
}

// A POSIX rule such as CST6CDT,M3.2.0,M11.1.0, read as firmware/Clover/src/time/TimeZone.cpp reads it.
// Null if it isn't one.
export function posixZone(rule: string): Zone | null {
  const name = '(?:<[A-Za-z0-9+-]{3,}>|[A-Za-z]{3,})'
  const time = '[+-]?\\d{1,3}(?::\\d{1,2}(?::\\d{1,2})?)?'
  const when = `(?:M\\d{1,2}\\.\\d\\.\\d|J?\\d{1,3})(?:/${time})?`
  const parts = new RegExp(`^${name}(${time})(?:(${name})(${time})?(?:,(${when}),(${when}))?)?$`).exec(rule)
  if (!parts) return null
  const seconds = (words: string) => {
    const [h = 0, m = 0, s = 0] = words.replace(/^[+-]/, '').split(':').map(Number)
    return (words.startsWith('-') ? -1 : 1) * (h * 3600 + m * 60 + s)
  }
  const standard = 0 - seconds(parts[1]!)
  if (!parts[2]) return { offsetAt: () => standard }
  const summer = parts[3] ? 0 - seconds(parts[3]) : standard + 3600
  const readRule = (words: string): Rule => {
    const [day = '', at] = words.split('/')
    const [month = 0, week = 0, weekday = 0] = day.startsWith('M') ? day.slice(1).split('.').map(Number) : []
    return {
      kind: day.startsWith('M') ? 'M' : day.startsWith('J') ? 'J' : 'D',
      day: day.startsWith('M') ? 0 : Number(day.replace('J', '')),
      month, week, weekday,
      time: at ? seconds(at) : 7200,
    }
  }
  const start = readRule(parts[4] ?? 'M3.2.0')
  const end = readRule(parts[5] ?? 'M11.1.0')
  for (const one of [start, end]) {
    if (one.kind === 'M' && (one.month < 1 || one.month > 12 || one.week < 1 || one.week > 5 || one.weekday > 6)) return null
    if (one.day > 365 || (one.kind === 'J' && one.day < 1)) return null
  }
  return {
    offsetAt(utc) {
      const year = new Date((utc + standard) * 1000).getUTCFullYear()
      const from = change(start, year) - standard
      const to = change(end, year) - summer
      return (from < to ? utc >= from && utc < to : !(utc >= to && utc < from)) ? summer : standard
    },
  }
}

// When a rule falls in a year, on the wall, as if it were UTC
function change(rule: Rule, year: number): number {
  const first = daysOf(year, 1, 1)
  const leap = daysOf(year, 3, 1) - first === 60
  if (rule.kind === 'J') return (first + rule.day - 1 + (leap && rule.day >= 60 ? 1 : 0)) * DAY + rule.time
  if (rule.kind === 'D') return (first + rule.day) * DAY + rule.time
  const month = daysOf(year, rule.month, 1)
  const weekday = (((month + 4) % 7) + 7) % 7 // 1970-01-01 was a Thursday.
  let day = 1 + ((rule.weekday - weekday + 7) % 7) + (rule.week - 1) * 7
  while (month + day - 1 >= daysOf(year, rule.month + 1, 1)) day -= 7
  return (month + day - 1) * DAY + rule.time
}

// The phone's own zone as a rule Clover can keep. Null if no rule matches the next years, as where
// summer time follows the moon.
export function ruleFor(zone: Zone, year: number): string | null {
  const posix = (seconds: number) => {
    const sign = seconds < 0 ? '-' : ''
    const [h, m] = [Math.floor(Math.abs(seconds) / 3600), Math.round((Math.abs(seconds) % 3600) / 60)]
    return sign + h + (m ? `:${String(m).padStart(2, '0')}` : '')
  }
  const name = (offset: number) => {
    const [h, m] = [Math.floor(Math.abs(offset) / 3600), Math.round((Math.abs(offset) % 3600) / 60)]
    return `<${offset < 0 ? '-' : '+'}${String(h).padStart(2, '0')}${m ? String(m).padStart(2, '0') : ''}>`
  }
  const changes: number[] = []
  const to = daysOf(year + 1, 1, 1) * DAY
  for (let at = daysOf(year, 1, 1) * DAY; at < to; at += DAY) {
    if (zone.offsetAt(at) === zone.offsetAt(at + DAY)) continue
    let [low, high] = [at, at + DAY]
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2)
      if (zone.offsetAt(middle) === zone.offsetAt(low)) low = middle
      else high = middle
    }
    changes.push(high)
  }
  const same = (rule: string) => {
    const made = posixZone(rule)
    if (!made) return false
    for (let at = daysOf(year, 1, 1) * DAY; at < daysOf(year + 4, 1, 1) * DAY; at += DAY / 2) {
      if (made.offsetAt(at) !== zone.offsetAt(at)) return false
    }
    return true
  }
  if (!changes.length) {
    const offset = zone.offsetAt(to - DAY)
    const rule = name(offset) + posix(-offset)
    return same(rule) ? rule : null
  }
  if (changes.length !== 2) return null
  const offsets = changes.map((at) => zone.offsetAt(at))
  const on = offsets[0]! > offsets[1]! ? 0 : 1 // Which change starts summer time
  const [summer, standard] = [offsets[on]!, offsets[1 - on]!]
  const parts = [changes[on]!, changes[1 - on]!].map((at, i) => {
    const wall = at + (i === 0 ? standard : summer)
    const date = new Date(wall * 1000)
    const [month, day] = [date.getUTCMonth() + 1, date.getUTCDate()]
    const time = ((wall % DAY) + DAY) % DAY
    const suffix = time === 7200 ? '' : `/${posix(time)}`
    const last = day + 7 > daysOf(date.getUTCFullYear(), month + 1, 1) - daysOf(date.getUTCFullYear(), month, 1)
    const weeks = [Math.ceil(day / 7), ...(last ? [5] : [])]
    return weeks.map((week) => `M${month}.${week}.${date.getUTCDay()}${suffix}`)
  })
  const head = name(standard) + posix(-standard) + name(summer) + (summer === standard + 3600 ? '' : posix(-summer))
  for (const start of parts[0]!) {
    for (const end of parts[1]!) {
      if (same(`${head},${start},${end}`)) return `${head},${start},${end}`
    }
  }
  return null
}

export function phoneZoneSetting(year = new Date().getFullYear()): ZoneSetting | null {
  const rule = ruleFor(phoneZone, year)
  return rule === null ? null : { name: Intl.DateTimeFormat().resolvedOptions().timeZone ?? '', rule }
}

// The family's day, named by the date it starts on, such as 2026-12-22.
export interface Day {
  date: string
  from: number
  to: number // The next day's `from`. A day with a clock change is 23 or 25 hours.
}

export const defaultDayStart = 6 * 60 // Minutes after midnight

export function dayNamed(date: string, zone: Zone, startMinute = defaultDayStart): Day {
  const [year = 1970, month = 1, day = 1] = date.split('-').map(Number)
  return {
    date,
    from: utcOf(zone, year, month, day, startMinute * 60),
    to: utcOf(zone, year, month, day + 1, startMinute * 60),
  }
}

const dateText = (days: number) => new Date(days * DAY * 1000).toISOString().slice(0, 10)

export function dayAt(utc: number, zone: Zone, startMinute = defaultDayStart): Day {
  const now = civil(utc, zone)
  const today = dayNamed(dateText(daysOf(now.year, now.month, now.day)), zone, startMinute)
  if (utc < today.from) return dayBeside(today, -1, zone, startMinute)
  return utc < today.to ? today : dayBeside(today, 1, zone, startMinute)
}

export function dayBeside(day: Day, steps: number, zone: Zone, startMinute = defaultDayStart): Day {
  const [year = 1970, month = 1, date = 1] = day.date.split('-').map(Number)
  return dayNamed(dateText(daysOf(year, month, date) + steps), zone, startMinute)
}

// "215" is 2:15, whichever one was last. Also takes 14:15, 2.15, 2:15 pm and 2p.
export function typedTime(words: string, now: number, zone: Zone): number | null {
  const parts = /^\s*(\d{1,2})(?:\s*[:.h ]\s*(\d{2})|(\d{2}))?\s*(a|p)?\.?m?\.?\s*$/i.exec(words)
  if (!parts) return null
  const hour = Number(parts[1])
  const minute = Number(parts[2] ?? parts[3] ?? 0)
  const half = parts[4]?.toLowerCase()
  if (hour > 23 || minute > 59 || (half && (hour < 1 || hour > 12))) return null
  const exact = hour === 0 || hour > 12 || /^\s*0/.test(words)
  const hours = half ? [(hour % 12) + (half === 'p' ? 12 : 0)] : exact ? [hour] : [hour % 12, (hour % 12) + 12]
  const today = civil(now, zone)
  let best: number | null = null
  for (const back of [0, 1]) {
    for (const one of hours) {
      const at = utcOf(zone, today.year, today.month, today.day - back, (one * 60 + minute) * 60)
      if (at <= now && (best === null || at > best)) best = at
    }
  }
  return best
}

// This phone's idea of Clover's time. Only used if Clover's is the better one, and never kept: a page
// can't be opened without reaching Clover first.
export class Clock {
  #ahead = 0
  #read: () => number // Milliseconds
  constructor(read: () => number = Date.now) {
    this.#read = read
  }
  heard(utc: number | null, quality: string) {
    if (utc === null || (quality !== 'synced' && quality !== 'clock')) return
    const ahead = utc - this.#read() / 1000
    // A second or two is only the time the answer took.
    this.#ahead = Math.abs(ahead) < 3 ? 0 : ahead
  }
  now = () => Math.floor(this.#read() / 1000 + this.#ahead)
  // How wrong the phone's own clock is, in seconds
  get off() {
    return 0 - this.#ahead
  }
}
