// What has been given, and the one question that keeps a dose from being logged twice. Nothing here works out an
// amount, or when anything may be given again.
import { childrenOf, type Entry } from '../../core/index.ts'

export type Dose = Entry<'medicine'>

const HOUR = 3600
const isDose = (one: Entry): one is Dose => one.kind === 'medicine'
const loggedAt = (one: Dose) => one.loggedAt ?? one.at

// Every dose of the past 24 hours, newest first: what this phone has, and what Clover answered that hasn't arrived yet.
// `gone` were here and aren't anymore, so somebody has removed them.
export function givenLately(mine: Iterable<Entry>, heard: readonly Entry[], gone: ReadonlySet<string>, child: number, now: number): Dose[] {
  const all = new Map<string, Dose>()
  for (const one of heard) if (isDose(one) && !gone.has(one.id)) all.set(one.id, one)
  for (const one of mine) if (isDose(one)) all.set(one.id, one)
  return [...all.values()]
    .filter((one) => !one.removed && one.at > now - 24 * HOUR && childrenOf(one).includes(child))
    .sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1))
}

export const amountOf = ({ d }: Dose) => [d.amount, d.unit].map((words) => words?.trim()).filter(Boolean).join(' ')

const plain = (words: string) => words.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
// "Tylenol" and "Infant Tylenol" may be the same bottle. Asking once too often does no harm.
function sameName(a: string, b: string) {
  const [one, two] = [plain(a), plain(b)]
  return !!one && !!two && (` ${one} `.includes(` ${two} `) || ` ${two} `.includes(` ${one} `))
}

export interface Giving {
  id?: string // The entry, if it's an old one that's being changed
  name: string
  at: number
}

// A dose on the log that this one may be: the same name within 6 hours, or what somebody else logged in the past
// 15 minutes, whatever it was. It's a question about the log, and never about timing.
export const maybeSame = (doses: readonly Dose[], { id, name, at }: Giving, now: number, me: number | undefined, answered: ReadonlySet<string>): Dose | undefined =>
  doses.find((one) => one.id !== id && !answered.has(one.id) && (
    (sameName(one.d.name ?? '', name) && Math.abs(one.at - at) < 6 * HOUR)
    || (one.by !== me && now - Math.max(one.at, loggedAt(one)) < HOUR / 4)
  ))

export interface Before {
  name: string
  amount: string
}
// What this family has given before, the latest first, each with the amount it had then
export function givenBefore(entries: Iterable<Entry>, child: number, most = 6): Before[] {
  const all = new Map<string, Before>()
  for (const one of entries) {
    if (!isDose(one) || !one.d.name?.trim() || !childrenOf(one).includes(child)) continue
    const before = { name: one.d.name.trim(), amount: amountOf(one) }
    const key = plain(`${before.name} ${before.amount}`)
    if (!all.has(key)) all.set(key, before)
    if (all.size === most) break
  }
  return [...all.values()]
}
