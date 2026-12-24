// Every entry on a line of its own, for a spreadsheet: CSV as in RFC 4180
import { addVolumes, civil, showVolume, type Entry } from '../../core/index.ts'
import { details, minutesOf, title } from '../../words/entries.ts'
import { columns } from '../../words/data.ts'
import type { Local } from '../../words/time.ts'

export interface Names {
  person: (number: number | undefined) => string
  child: (one: Entry) => string
  item: (id: string | undefined) => { name?: string | undefined; unit?: string | undefined } | undefined
}

const two = (n: number) => String(n).padStart(2, '0')
// Typed words that begin like a formula must not become one. A spreadsheet may pass over spaces before the sign, and some
// take the wide signs of a Japanese keyboard for the same.
const cell = (value: string | number | undefined) => {
  if (typeof value !== 'string') return value === undefined ? '' : String(value)
  const safe = /^[\t\r\n]|^\s*[=+\-@＝＋－＠]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

// What was measured, as a number that can be added up, and its unit
function measured({ kind, d }: Entry, { units }: Local, itemUnit = ''): [string | number | undefined, string] {
  const volume = (ml: number | undefined): [string | undefined, string] => (ml === undefined ? [undefined, ''] : [showVolume(ml, units).text, units.volume])
  switch (kind) {
    case 'bottle': case 'tube': case 'milk': return volume(d.ml)
    case 'pump': return volume(d.leftMl === undefined || d.rightMl === undefined ? d.leftMl ?? d.rightMl : addVolumes(d.leftMl, d.rightMl, units))
    case 'temperature': return [d.value, d.unit ? `°${d.unit}` : '']
    case 'medicine': return [d.amount, d.unit ?? '']
    case 'custom': return [d.value, d.value === undefined ? '' : itemUnit]
    default: return [undefined, '']
  }
}

// `entries` in the order they happened
export function tableOf(entries: readonly Entry[], names: Names, now: number, local: Local): string {
  const clock = (utc: number) => {
    const { year, month, day, hour, minute } = civil(utc, local.zone)
    return [`${year}-${two(month)}-${two(day)}`, `${two(hour)}:${two(minute)}`] as const
  }
  const lines = entries.map((one) => {
    const item = one.kind === 'custom' ? names.item(one.d.what) : undefined
    const [date, start] = clock(one.at)
    const [amount, unit] = measured(one, local, item?.unit)
    return [
      date, start, one.end === undefined ? '' : clock(one.end)[1], one.end === undefined ? '' : minutesOf(one, now),
      title(one, item?.name), details(one, now, local, item?.unit), amount, unit, one.note ?? ('text' in one.d ? one.d.text : ''),
      names.person(one.by), names.child(one),
    ]
  })
  // The mark at the start tells Excel that these are not just English letters.
  return `\ufeff${[columns, ...lines].map((line) => line.map(cell).join(',')).join('\r\n')}\r\n`
}
