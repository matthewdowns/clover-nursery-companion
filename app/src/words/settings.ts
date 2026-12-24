// What Settings says. Its first page answers before anyone asks, so most of it is what the family chose, in their own words.
import type { Card, Child, Contacts, ErrorCode, Kind, PhoneInList } from '../core/index.ts'
import type { Choices } from '../ui/choices.ts'
import { nameFor } from './children.ts'
import { lookWords } from './looks.ts'
import { ago, fullDate, hourSay, monthAndDay, when, type Local } from './time.ts'

export const title = 'Settings'
export const pages = {
  family: 'Family', people: 'People and phones', track: 'What we track', lights: 'Lights and quiet hours',
  quiet: 'Quiet hours', look: 'Look', clover: 'Device', data: 'Your data', contacts: 'Contacts', how: 'Care notes',
} as const
export const onlyHere = 'Only on this phone'

// "Robin, Ash and Jo". A long list ends in how many more there are.
export function together(names: readonly string[], most = 4): string {
  const all = names.length > most ? [...names.slice(0, most - 1), `${names.length - most + 1} more`] : names
  return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? ''
}
export const lower = (words: string) => words.charAt(0).toLowerCase() + words.slice(1)

// ---- How a change went ----

export const saved = 'Saved'
export const goesLater = 'Not synced yet'
export const turnedDownSay = (isFull: boolean) => (isFull ? 'Not saved. Clover’s storage is full.' : 'Not saved.')
export const again = 'Try again'
export const removeSay = (name: string) => `Remove ${name || 'this'}`
export const removedSay = (name: string) => `Removed${name && ` ${name}`}`
export const putBack = 'Undo'
export const odd = 'Not saved. Check the value.'
export const needsClover = 'Clover is offline. Connect to change this.'
export function cant(code: ErrorCode): string {
  switch (code) {
    case 'away': case 'late': case 'strange': return 'Not saved. Clover didn’t respond.'
    case 'last_parent': return 'The last parent’s phone can’t be removed.'
    case 'not_found': return 'Already removed'
    case 'full': return 'Clover supports 16 phones and keys. Remove one first.'
    case 'bad_request': return odd
    default: return turnedDownSay(false)
  }
}

// ---- The first page ----

const dayOnly = (day: string) => Date.parse(day) / 1000
const plain = (local: Local): Local => ({ ...local, zone: { offsetAt: () => 0 } })
// "October 5", with its year once that isn't plain
export const daySay = (day: string, now: number, local: Local) =>
  (Math.abs(now - dayOnly(day)) > 300 * 86400 ? fullDate(dayOnly(day), plain(local)) : monthAndDay(day, local))

export function familySay(children: readonly Child[], paused: boolean, now: number, local: Local): string {
  const names = together(children.map((one) => (children.length > 1 ? nameFor(one) : one.name)).filter(Boolean))
  const { born = null, due = null } = children[0] ?? {}
  // Of those born on different days, the names say enough.
  if (children.some((one) => one.born !== born)) return paused ? `${names}, paused` : names
  const day = born ? `born ${daySay(born, now, local)}` : due ? `due ${daySay(due, now, local)}` : 'not born yet'
  return names ? `${names}, ${paused ? 'paused' : day}` : `Baby, ${day}`
}

export const nobody = 'None'

const groups: [words: string, kinds: Kind[]][] = [
  ['Feeds', ['breast', 'bottle', 'tube']], ['Diapers', ['diaper']], ['Sleep', ['sleep']], ['Pumping', ['pump']], ['Solids', ['solids']], ['Medicine', ['medicine']],
  ['Temperature', ['temperature']], ['Baths', ['bath']], ['Tummy time', ['tummy']], ['Notes', ['note']], ['Photos', ['photo']], ['Hearts', ['heart']],
]
// Whichever is shorter to say: what's there, or what isn't
export function trackSay(off: ReadonlySet<Kind>): string {
  const isOn = ([, kinds]: (typeof groups)[number]) => kinds.some((one) => !off.has(one))
  const [on, out] = [groups.filter(isOn), groups.filter((one) => !isOn(one))].map((all) => all.map(([words], i) => (i ? lower(words) : words)))
  if (!out!.length) return 'All'
  if (!on!.length) return 'None'
  return out!.length <= on!.length ? `All except ${lower(together(out!))}` : together(on!)
}

export const quietSay = (from: number, to: number, local: Pick<Local, 'twelve'>) => (from === to ? 'Quiet hours off' : `Quiet hours ${hourSay(from, local)} to ${hourSay(to, local)}`)

export const nightWords: Record<Choices['night'], string> = { amber: 'Warm amber', red: 'Deep red' }
export const lookSay = ({ look, night }: Choices) => `${lookWords[look ?? 'hills'].name}, ${lower(nightWords[night])} at night`

export const noneYet = 'None'

export function dataSay(entries: number | undefined, { language }: Pick<Local, 'language'>): string {
  if (entries === undefined) return 'Backup and reset'
  return entries < 20 ? 'A few entries' : `About ${(Math.round(entries / 10) * 10).toLocaleString(language)} entries`
}

// ---- Family ----

export const family = {
  name: 'Baby’s name', born: 'born', at: 'at', due: 'due', noTime: 'add time', noDay: 'add date', bornOn: 'Born on', bornAt: 'Born at', dueOn: 'Due on',
  counts: 'Units', starts: 'Day starts at', startsWhy: 'Entries before this time count toward the day before.', nothingYet: 'Empty',
  mistake: 'Added by mistake? Remove',
} as const
export const pause = { is: 'Paused', what: 'Hides ages, milestones and memories on all phones. Your data is kept.', on: 'Pause Clover', off: 'Resume' } as const

export function contactsSay({ doctor, outOfHours, parents, others }: Contacts): string {
  const names = [
    doctor?.phone && (doctor.name || 'Doctor'), outOfHours?.phone && (outOfHours.name || (doctor?.phone ? 'after hours' : 'After hours')),
    ...[...parents, ...others].map((one) => one.phone && one.name),
  ]
  return together(names.filter((one) => !!one) as string[]) || noneYet
}
export const cardsSay = (cards: readonly Card[]) => together(cards.map((one, i) => (i ? lower(one.title) : one.title)).filter(Boolean)) || family.nothingYet

export const contacts = { number: 'Phone number', theirName: 'Name', add: 'Add contact', why: 'Helpers can see and call these.' } as const

export const how = {
  about: 'Topic', words: 'Note', add: 'Add a topic', other: 'Other', first: 'Helpers see this until you write your own:',
  topics: ['Sleep', 'Bottles', 'Crying', 'Diapers', 'Going out', 'Around the house'],
} as const

// ---- People and phones ----

export const people = {
  helpers: 'Helpers', noPhone: 'No phone', someone: 'Someone', name: 'Name', flower: 'Change flower',
  thisPhone: 'This phone', phone: 'Phone', many: (phones: number) => `${phones} phones`, mine: (phones: number) => (phones > 1 ? `This phone and ${phones - 1} more` : 'This phone'),
  letIn: 'Add a phone', code: 'Create a helper code', itsCode: 'Code', unused: 'Code not used yet', back: 'Cancel code',
  off: 'Remove', stay: 'Cancel', last: 'The last parent’s phone can’t be removed.', away: 'Clover is offline. Connect to manage phones.',
  helps: 'Helper', over: 'Access ended. Extend it, or remove the phone.',
} as const

export function seenSay({ role, waiting, ended, seen }: Pick<PhoneInList, 'role' | 'waiting' | 'ended' | 'seen'>): string {
  const here = role === 'key' ? 'Used' : 'Seen'
  if (waiting) return 'Not used yet'
  if (ended) return 'Access ended'
  if (seen === null) return `Not ${lower(here)} since Clover started`
  if (seen < 60) return role === 'key' ? 'In use' : 'Online'
  const days = Math.floor(seen / 86400)
  return `${here} ${days ? `${days > 1 ? `${days} days` : 'a day'} ago` : ago(Math.round(seen / 60))}`
}
export const untilSay = (ends: number | null | undefined, now: number, local: Local) => (ends ? `Until ${when(ends, now, local)}` : 'No end date')
// What stays, and what goes, before it goes
export function offSay({ role, waiting }: Pick<PhoneInList, 'role' | 'waiting'>, name: string, mine: boolean): string {
  if (waiting) return 'The code stops working.'
  if (role === 'key') return `${name} loses access. Its entries are kept.`
  if (mine) return 'This phone loses access. Your entries stay on Clover. You can ask to join again later.'
  return `The phone loses access${role === 'parent' ? ', but keeps the copy it already has' : ''}. Entries by ${name} are kept.`
}

// ---- What we track ----

export const track = {
  below: 'Buttons on Today', nth: ['First button', 'Second button'], nothing: 'None', feeds: 'Feeds', diapers: 'Diapers', sleep: 'Sleep',
  all: 'Turn off what you don’t track. Existing entries are kept.', own: 'Custom',
} as const
export const own = {
  name: 'Name', how: 'Type', hows: { tap: 'Tap', timer: 'Timer', number: 'Number' }, unit: 'Unit', such: 'For example, songs',
  takeOut: 'Remove', isOut: 'Removed. Its entries are kept.', putBack: 'Undo',
} as const

// ---- Look ----

export const lookWord = {
  atNight: 'Night color', hand: 'Hand', hands: { left: 'Left', right: 'Right' }, clock: 'Clock', asPhone: 'Same as phone',
  text: 'Text', texts: { phone: 'Same as phone', larger: 'Larger', largest: 'Largest' },
  flower: 'Your flower', everywhere: 'Shown on all phones and on Clover.',
} as const

// ---- Lights and quiet hours ----

export const quietWhy = (flowers: boolean, sees: boolean) => `${flowers ? 'The lights are dimmed, and the app' : 'The app'} uses night colors${sees ? ' once the room is dark' : ''}.`
export const lights = {
  from: 'From', to: 'to', none: 'Quiet hours off', off: 'Turn off quiet hours', on: 'Turn on quiet hours',
  night: 'Night light', nightWhy: 'On during quiet hours', level: 'Brightness', glow: 'Light during feeds', glowWhy: 'Dim amber, on the feeding side', now: 'Lights now',
  without: 'No lights connected', with: 'Lights are connected',
  hangs: 'Altitude', sea: '', high: 'Altitude', highWhy: 'Used to correct the CO₂ reading.',
  likes: 'Temperature range', and: 'to', coolest: 'Minimum', warmest: 'Maximum',
  beside: 'Reading on another thermometer', other: 'Reading on another thermometer', own: 'Remove correction',
} as const
// What Clover says now, and how far its own thermometer was put right
export function besideSay(celsius: number, offset: number, { units }: Pick<Local, 'units'>): string {
  const isF = units.temperature === 'F'
  const degrees = (is: number) => `${Math.round(is * 10) / 10}\u00a0°${units.temperature}`
  const says = `Clover reads ${degrees(isF ? celsius * 1.8 + 32 : celsius)}`
  const by = degrees(Math.abs(isF ? offset * 1.8 : offset))
  return offset ? `${says}, with a correction of ${offset < 0 ? '−' : '+'}${by}.` : `${says}. Enter the other reading to correct it.`
}

// ---- Keys for other things ----

export const keyWords = {
  title: 'Integrations', things: ['Siri', 'Stickers', 'Home Assistant'], other: 'Other', name: 'Name',
  log: 'Can log', use: 'Can use', uses: { care: 'Care', room: 'Room', lights: 'Lights' },
  care: 'Care includes the current and last feed, diaper, sleep and medicine. Names and notes aren’t shared.',
  here: 'Do this on the phone that will use the key, so you can paste it.', make: 'Create key',
  once: 'The key is shown once.', copy: 'Copy key', copied: 'Copied',
  cantCopy: 'This browser can’t copy. Select the key instead.', off: 'Revoke key',
  home: 'Enter this key when you add Clover in Home Assistant.',
} as const
export const spelled = (key: string) => key.match(/.{1,4}/g)?.join(' ') ?? key
