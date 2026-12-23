// What Settings says. Its first page answers before anyone asks, so most of it is what the family chose, in their own words.
import type { Card, Child, Contacts, ErrorCode, Kind, PhoneInList, SyncState } from '../core/index.ts'
import type { Choices } from '../ui/choices.ts'
import { lookWords } from './looks.ts'
import { ago, fullDate, monthAndDay, when, type Local } from './time.ts'

export const title = 'Settings'
export const pages = {
  family: 'Family', people: 'People and phones', track: 'What we track', lights: 'Lights and quiet hours',
  quiet: 'Quiet hours', look: 'Look', clover: 'Clover itself', data: 'Your data', contacts: 'Numbers to call', how: 'How we do things',
} as const
export const onlyHere = 'Only on this phone'

// "Robin, Ash and Jo". A long list ends in how many more there are.
export function together(names: readonly string[], most = 4): string {
  const all = names.length > most ? [...names.slice(0, most - 1), `${names.length - most + 1} more`] : names
  return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? ''
}
export const lower = (words: string) => words.charAt(0).toLowerCase() + words.slice(1)

// "10 pm" and "6:30 am", from minutes after midnight
export function hourSay(minutes: number, { twelve }: Pick<Local, 'twelve'>): string {
  const [h, m] = [Math.floor(minutes / 60), String(minutes % 60).padStart(2, '0')]
  if (!twelve) return `${String(h).padStart(2, '0')}:${m}`
  if (m === '00' && h % 12 === 0) return h ? 'noon' : 'midnight'
  return `${h % 12 || 12}${m === '00' ? '' : `:${m}`}\u00a0${h < 12 ? 'am' : 'pm'}`
}

// ---- How a change went ----

export const saved = 'Saved'
export const goesLater = 'On this phone until Clover can take it.'
export const turnedDownSay = (isFull: boolean) => (isFull ? 'Clover is full, so this is how it was.' : 'Clover couldn’t keep that, so this is how it was.')
export const again = 'Try again'
export const removeSay = (name: string) => `Remove ${name || 'this one'}`
export const removedSay = (name: string) => `Removed${name && ` ${name}`}.`
export const putBack = 'Put back'
export const odd = 'That can’t be right, so this is how it was.'
export const needsClover = 'Clover is out of reach. This can change when it’s back.'
export function cant(code: ErrorCode): string {
  switch (code) {
    case 'away': case 'late': case 'strange': return 'Clover didn’t answer, so this is how it was.'
    case 'last_parent': return 'This is the last parent’s phone, so it stays.'
    case 'not_found': return 'That one is gone already.'
    case 'full': return 'Clover knows 16 phones and keys, and that’s all it can. Take one off first.'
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
  const names = together(children.map((one) => one.name).filter(Boolean))
  const { born = null, due = null } = children[0] ?? {}
  const day = born ? `born ${daySay(born, now, local)}` : due ? `due ${daySay(due, now, local)}` : 'still on the way'
  return names ? `${names}, ${paused ? 'paused' : day}` : `A baby, ${day}`
}

export const nobody = 'Nobody yet'

const groups: [words: string, kinds: Kind[]][] = [
  ['Feeds', ['breast', 'bottle', 'tube']], ['Diapers', ['diaper']], ['Sleep', ['sleep']], ['Pumping', ['pump']], ['Solids', ['solids']], ['Medicine', ['medicine']],
  ['Temperature', ['temperature']], ['Baths', ['bath']], ['Tummy time', ['tummy']], ['Notes', ['note']], ['Photos', ['photo']], ['Hearts', ['heart']],
]
// Whichever is shorter to say: what's there, or what isn't
export function trackSay(off: ReadonlySet<Kind>): string {
  const isOn = ([, kinds]: (typeof groups)[number]) => kinds.some((one) => !off.has(one))
  const [on, out] = [groups.filter(isOn), groups.filter((one) => !isOn(one))].map((all) => all.map(([words], i) => (i ? lower(words) : words)))
  if (!out!.length) return 'Everything'
  if (!on!.length) return 'Nothing right now'
  return out!.length <= on!.length ? `Everything but ${lower(together(out!))}` : together(on!)
}

export const quietSay = (from: number, to: number, local: Pick<Local, 'twelve'>) => (from === to ? 'No quiet hours' : `Quiet from ${hourSay(from, local)} to ${hourSay(to, local)}`)

export const nightWords: Record<Choices['night'], string> = { amber: 'Warm amber', red: 'Deep red' }
export const lookSay = ({ look, night }: Choices) => `${lookWords[look ?? 'hills'].name}, ${lower(nightWords[night])} at night`

export const noneYet = 'None yet'

export function cloverSay({ link, records, timeQuality, heardAt }: SyncState, now: number, local: Local): string {
  if (link === 'away') return heardAt ? `Out of reach since ${when(heardAt, now, local)}` : 'Out of reach'
  if (link === 'waking') return 'Waking up'
  const troubles: Partial<Record<SyncState['records'], string>> = { full: 'Full', damaged: 'Some records are damaged', notSaving: 'It can’t save right now', erasing: 'Starting over' }
  return troubles[records] ?? (timeQuality === 'unknown' ? 'It doesn’t know the time' : 'In reach, and saving')
}
export function dataSay(entries: number | undefined, { language }: Pick<Local, 'language'>): string {
  if (entries === undefined) return 'Copies, and starting over'
  return entries < 20 ? 'A few entries' : `About ${(Math.round(entries / 10) * 10).toLocaleString(language)} entries`
}

// ---- Family ----

export const family = {
  name: 'Baby’s name', born: 'born', at: 'at', due: 'due', noTime: 'what time', noDay: 'which day', bornOn: 'Born on', bornAt: 'Born at', dueOn: 'Due on',
  counts: 'You count in', starts: 'A day starts at', startsWhy: 'Until then, it’s still the day before.', nothingYet: 'Nothing written yet',
} as const
export const pause = { is: 'Clover is paused.', what: 'Stop the celebrations, ages and memories for now. Everything is kept.', on: 'Pause Clover', off: 'Go on as before' } as const

export function contactsSay({ doctor, outOfHours, parents, others }: Contacts): string {
  const names = [
    doctor?.phone && (doctor.name || 'The doctor'), outOfHours?.phone && (outOfHours.name || (doctor?.phone ? 'after hours' : 'After hours')),
    ...[...parents, ...others].map((one) => one.phone && one.name),
  ]
  return together(names.filter((one) => !!one) as string[]) || noneYet
}
export const cardsSay = (cards: readonly Card[]) => together(cards.map((one, i) => (i ? lower(one.title) : one.title)).filter(Boolean)) || family.nothingYet

export const contacts = { number: 'Number', theirName: 'Their name', add: 'Add someone', why: 'On a helper’s page, these are one tap away.' } as const

export const how = {
  about: 'What about?', words: 'As you’d tell a friend', add: 'What would a helper ask you?', other: 'Something else', first: 'Until you say it your way, a helper reads:',
  topics: ['Sleep', 'Bottles', 'Crying', 'Diapers', 'Going out', 'Around the house'],
} as const

// ---- People and phones ----

export const people = {
  helpers: 'Helpers', noPhone: 'No phone here', someone: 'Someone', name: 'Name', flower: 'Change your flower',
  thisPhone: 'This phone', phone: 'Phone', many: (phones: number) => `${phones} phones`, mine: (phones: number) => (phones > 1 ? `This phone and ${phones - 1} more` : 'This phone'),
  letIn: 'Let someone in', code: 'Make a code for a helper', itsCode: 'Their code', unused: 'Hasn’t used the code yet', back: 'Take it back',
  off: 'Take it off', stay: 'Leave it', last: 'The last parent’s phone always stays.', away: 'Clover is out of reach, and only Clover can change who’s in.',
  helps: 'Helps out', over: 'Their time is over. Give them more, or take their phone off.',
} as const

export function seenSay({ role, waiting, ended, seen }: Pick<PhoneInList, 'role' | 'waiting' | 'ended' | 'seen'>): string {
  const here = role === 'key' ? 'Used' : 'Here'
  if (waiting) return 'Not used yet'
  if (ended) return 'Their time is over'
  if (seen === null) return `Not ${lower(here)} since Clover started`
  if (seen < 60) return `${here} now`
  const days = Math.floor(seen / 86400)
  return `${here} ${days ? `${days > 1 ? `${days} days` : 'a day'} ago` : ago(Math.round(seen / 60))}`
}
export const untilSay = (ends: number | null | undefined, now: number, local: Local) => (ends ? `Until ${when(ends, now, local)}` : 'Until you remove them')
// What stays, and what goes, before it goes
export function offSay({ role, waiting }: Pick<PhoneInList, 'role' | 'waiting'>, name: string, mine: boolean): string {
  if (waiting) return 'The code stops working.'
  if (role === 'key') return `${name} can’t do anything here from then on. What it logged stays.`
  if (mine) return 'This phone can’t see or log anything new then. All you wrote stays on Clover. To come back, ask to join again.'
  return `It can’t see or log anything new then. What ${name} wrote stays. To come back, ${role === 'helper' ? 'they need a new code' : 'they ask to join again'}.`
}

// ---- What we track ----

export const track = {
  below: 'Below the feed button on Today', nth: ['First button', 'Second button'], nothing: 'Nothing', feeds: 'Feeds', diapers: 'Diapers', sleep: 'Sleep',
  all: 'Tap what you don’t use. Its entries are kept, and it can come back.', own: 'Your own',
} as const
export const own = {
  name: 'What is it?', how: 'You log it with', hows: { tap: 'A tap', timer: 'A timer', number: 'A number' }, unit: 'Counted in', such: 'Such as songs',
  takeOut: 'Take it out', isOut: 'It’s out. What you logged with it stays.', putBack: 'Put it back',
} as const

// ---- Look ----

export const lookWord = {
  atNight: 'At night', hand: 'The hand that holds it', hands: { left: 'Left', right: 'Right' }, clock: 'Clock', asPhone: 'As the phone',
  text: 'Text', texts: { phone: 'As the phone', larger: 'Larger', largest: 'Largest' },
  flower: 'Your flower', everywhere: 'Everyone sees this one, on every phone and on the wall.',
} as const

// ---- Lights and quiet hours ----

export const quietWhy = (flowers: boolean, sees: boolean) => `${flowers ? 'The flowers stay dim then, and phones' : 'Phones'} turn dark${sees ? ' once the room is' : flowers ? '' : ' then'}.`
export const lights = {
  from: 'Quiet from', to: 'to', none: 'No quiet hours', some: 'Have quiet hours',
  night: 'Night light', nightWhy: 'By itself, in quiet hours', level: 'How bright', glow: 'Glow while feeding', glowWhy: 'Soft amber, on the side in use', now: 'The flowers right now',
  without: 'This Clover has no lights', with: 'It has lights after all',
  hangs: 'Clover hangs', sea: 'above the sea.', high: 'How high it is', highWhy: 'Air is thinner higher up, and the CO₂ reading needs to know.',
  likes: 'You like the room between', and: 'and', coolest: 'At least', warmest: 'At most',
} as const

// ---- Keys for other things ----

export const keyWords = {
  title: 'Let something else log for you', things: ['Siri', 'Stickers', 'Home Assistant'], other: 'Something else', name: 'Its name',
  log: 'It can log', use: 'It can use', uses: { care: 'Care', room: 'The room', lights: 'The lights' },
  care: 'Care is what’s going on now and what came last, medicine too. Names and notes stay here.',
  here: 'Do this on the phone that will use it. Then you can paste the key.', make: 'Make a key',
  once: 'You’ll see it only this once, but you can make a new one at any time.', copy: 'Copy the key', copied: 'Copied',
  cantCopy: 'This browser can’t copy. Press on the key to select it.', off: 'Take it back',
} as const
export const whereTo = (use: string) => (use === keyWords.things[2] ? 'Home Assistant asks for it when you add Clover there.' : 'What to do with it is in docs/v2/connect.md, in Clover’s folder.')
export const spelled = (key: string) => key.match(/.{1,4}/g)?.join(' ') ?? key
