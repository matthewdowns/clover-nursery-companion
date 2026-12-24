// What Settings says. Its first page answers before anyone asks, so most of it is what the family chose, in their own words.
import type { Card, Child, Contacts, ErrorCode, Kind, PhoneInList } from '../core/index.ts'
import type { Choices } from '../ui/choices.ts'
import { nameFor } from './children.ts'
import { lookWords } from './looks.ts'
import { ago, fullDate, hourSay, monthAndDay, when, type Local } from './time.ts'

export const title = 'Settings'
export const pages = {
  family: 'Family details', people: 'People and phones', track: 'What to track', lights: 'Lights and quiet hours',
  quiet: 'Room and quiet hours', look: 'Appearance', clover: 'Clover device', data: 'Your data', contacts: 'Contacts', how: 'Care notes',
} as const
export const allPhones = 'Same on all phones'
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
export const turnedDownSay = (isFull: boolean) => (isFull ? 'Not saved. Clover’s storage is full.' : 'Not saved.') // A button follows on the same line.
export const again = 'Try again'
export const removeSay = (name: string) => `Remove ${name || 'this'}`
export const removedSay = (name: string) => `Removed${name && ` ${name}`}`
export const putBack = 'Undo'
export const odd = 'Not saved. Check the number and enter it again.'
export const needsClover = 'Clover is offline. You can change this when it’s back online.'
export function cant(code: ErrorCode): string {
  switch (code) {
    case 'away': case 'late': case 'strange': return 'Not saved. Clover didn’t respond. Try again.'
    case 'last_parent': return 'The last parent’s phone can’t be removed'
    case 'not_found': return 'Already removed'
    case 'full': return 'Clover supports up to 16 phones and keys. Remove one first.'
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
  if (children.some((one) => one.born !== born)) return paused ? `${names}, ages hidden` : names
  const day = born ? `born ${daySay(born, now, local)}` : due ? `due ${daySay(due, now, local)}` : 'not born yet'
  return names ? `${names}, ${paused ? 'ages hidden' : day}` : `Baby, ${day}`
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
  if (!out!.length) return 'Everything'
  if (!on!.length) return 'Nothing'
  return out!.length <= on!.length ? `Everything except ${lower(together(out!))}` : together(on!)
}

export const quietSay = (from: number, to: number, local: Pick<Local, 'twelve'>) => (from === to ? 'Quiet hours off' : `Quiet hours ${hourSay(from, local)} to ${hourSay(to, local)}`)

export const nightWords: Record<Choices['night'], string> = { amber: 'Warm amber', red: 'Deep red' }
export const lookSay = ({ look, night }: Choices) => `${lookWords[look ?? 'hills'].name}, ${lower(nightWords[night])} at night`

export const noneYet = 'None added'

export const dataHas = 'Backup and reset'

// ---- Family ----

export const family = {
  name: 'Baby’s name', born: 'born', at: 'at', due: 'due', addTime: 'Add time of birth', addDue: 'Add due date', bornOn: 'Born on', bornAt: 'Born at', dueOn: 'Due on',
  countryWhy: 'Sets the helplines and health information you see', counts: 'Units', countsWhy: 'Tap a unit to change it', starts: 'Day starts at', startsWhy: 'Entries before this time count toward the previous day',
  contactsWhy: 'Phone numbers for you and your helpers', howWhy: 'Instructions that helpers see on their phones', mistake: 'Remove this child', noCountry: 'Not set',
} as const
// What it hides holds while it's on and before.
export const pause = {
  is: 'Ages and milestones are hidden', what: 'This also hides memories and the baby book, on all phones. You can still log, and nothing is deleted.',
  on: 'Hide ages and milestones', off: 'Show ages and milestones',
} as const

export function contactsSay({ doctor, outOfHours, parents, others }: Contacts): string {
  const names = [
    doctor?.phone && (doctor.name || 'Doctor'), outOfHours?.phone && (outOfHours.name || (doctor?.phone ? 'after hours' : 'After hours')),
    ...[...parents, ...others].map((one) => one.phone && one.name),
  ]
  return together(names.filter((one) => !!one) as string[]) || noneYet
}
export const cardsSay = (cards: readonly Card[]) => together(cards.map((one, i) => (i ? lower(one.title) : one.title)).filter(Boolean)) || noneYet

export const contacts = { number: 'Phone number', theirName: 'Name', doctorsName: 'Doctor’s name', add: 'Add contact', why: 'You and your helpers can see and call these numbers' } as const

export const how = {
  why: 'Helpers see these notes on their phones', about: 'Topic', words: 'Note', add: 'Add a note about', other: 'Something else', first: 'Helpers see this until you write your own:',
  topics: ['Sleep', 'Bottles', 'Crying', 'Diapers', 'Going out', 'Around the house'],
} as const

// ---- People and phones ----

export const people = {
  helpers: 'Helpers', noPhone: 'Without a phone', someone: 'Someone', name: 'Name', flower: 'Change flower',
  thisPhone: 'This phone', phone: 'Phone', many: (phones: number) => `${phones} phones`, mine: (phones: number) => (phones > 1 ? `This phone and ${phones - 1} more` : 'This phone'),
  letIn: 'Add phone', code: 'Invite a helper', itsCode: 'Code', unused: 'Code not used yet', back: 'Cancel code',
  off: 'Remove phone', stay: 'Cancel', last: 'The last parent’s phone can’t be removed', away: 'The Clover box is offline. You can manage phones when it’s back online.',
  helps: 'Helper', over: 'Access ended. Choose a new end below, or remove the phone.', expired: 'The code has expired. Cancel it, then invite them again.',
} as const

export function seenSay({ role, waiting, ended, seen }: Pick<PhoneInList, 'role' | 'waiting' | 'ended' | 'seen'>): string {
  const here = role === 'key' ? 'used' : 'online'
  if (waiting) return 'Not used yet'
  if (ended) return 'Access ended'
  if (seen === null) return `Not ${here} since the Clover box last restarted`
  if (seen < 60) return role === 'key' ? 'In use' : 'Online'
  const days = Math.floor(seen / 86400)
  return `Last ${here} ${(days ? `${days} ${days > 1 ? 'days' : 'day'} ago` : ago(Math.round(seen / 60))).replaceAll(' ', '\u00a0')}`
}
export const untilSay = (ends: number | null | undefined, now: number, local: Local) => (ends ? `Access until ${when(ends, now, local)}` : 'No end date')
// What stays, and what goes, before it goes
export function offSay({ role, waiting }: Pick<PhoneInList, 'role' | 'waiting'>, name: string, mine: boolean): string {
  if (waiting) return 'The code stops working'
  if (role === 'key') return `${name} loses access. Its entries are kept.`
  if (mine) return 'This phone loses access. Your entries stay on the Clover box.'
  return `The phone loses access${role === 'parent' ? ', but keeps the copy it already has' : ''}. Entries by ${name} are kept.`
}

// ---- What we track ----

export const track = {
  feedsWhy: 'Sets the feed buttons on Today', below: 'Buttons on Today. Tap a lower one to change it.', nth: ['First button', 'Second button'], nothing: 'None', feeds: 'Feeds', diapers: 'Diapers', sleep: 'Sleep',
  all: 'Tap to turn off what you don’t track. Existing entries are kept.', own: 'Add your own',
} as const
export const own = {
  name: 'Name', hint: 'Name, such as Walk', add: 'Enter a name to add it to More on all phones', how: 'How to log it', hows: { tap: 'One tap', timer: 'Timer', number: 'Number' },
  does: { tap: 'A tap logs the time', timer: 'One tap starts it, and another ends it', number: 'You enter a number each time' }, unit: 'Unit', such: 'For example, songs',
  isOut: 'Removed. Its entries are kept.', putBack: 'Undo',
} as const

// ---- Look ----

export const lookWord = {
  atNight: 'Night mode color', nightWhy: 'Night mode turns on during quiet hours. You can also turn it on under More.',
  hand: 'Hand you tap with', hands: { left: 'Left hand', right: 'Right hand' }, handWhy: 'Moves the main buttons on Today to that side',
  text: 'Text size', texts: { phone: 'Same as phone', larger: 'Larger', largest: 'Largest' }, clock: 'Time format', asPhone: 'Same as phone',
  flower: 'Your flower', flowerWhy: 'Marks your entries on all phones',
} as const

// ---- Lights and quiet hours ----

export const quietWhy = (flowers: boolean, sees: boolean) => `During these hours, ${flowers ? 'the lights are dimmed, and ' : ''}the app is in night mode${sees ? ' once the room is dark' : ''}`
export const lights = {
  hours: 'Quiet hours', from: 'From', to: 'to', none: 'Off', off: 'Turn off quiet hours', on: 'Turn on quiet hours',
  night: 'Night light', nightWhy: 'Keeps the lights on dimly during quiet hours', level: 'Night light brightness',
  glow: 'Light during feeds', glowWhy: 'While a feed is running, the light on the side in use glows dim amber', now: 'Lights now',
  without: 'Hide the lights in the app', with: 'Show the lights in the app', withoutWhy: 'For a Clover without lights. This changes all phones.',
  high: 'Altitude of your home', highWhy: 'Clover needs it to measure CO₂ correctly',
  likes: 'Room temperature range', likesWhy: 'The Room page shows when it’s warmer or cooler than this', and: 'to', coolest: 'Minimum', warmest: 'Maximum',
  other: 'Temperature on another thermometer', own: 'Remove correction',
} as const
// What Clover says now, and how far its own thermometer was put right
export function besideSay(celsius: number, offset: number, { units }: Pick<Local, 'units'>): string {
  const isF = units.temperature === 'F'
  const degrees = (is: number) => `${Math.round(is * 10) / 10}\u00a0°${units.temperature}`
  const says = `Clover reads ${degrees(isF ? celsius * 1.8 + 32 : celsius)}`
  const by = degrees(Math.abs(isF ? offset * 1.8 : offset))
  return offset ? `${says}, with a correction of ${offset < 0 ? '−' : '+'}${by}` : `${says}. If another thermometer in the room shows something else, enter that here to correct Clover.`
}

// ---- Keys for other things ----

export const keyWords = {
  title: 'Connect other apps and devices', has: 'Connected', things: ['Siri', 'NFC stickers', 'Home Assistant'], other: 'Another app or script', builders: 'For people who build their own',
  name: 'Name', hint: 'For example, Backup', log: 'Can log', use: 'Can use', uses: { care: 'Latest entries', room: 'Room data', lights: 'Lights' },
  care: 'Latest entries are the current and last feed, diaper, sleep and medicine. Names and notes aren’t shared.',
  here: 'Do this on the phone that will use it', make: 'Create key', set: (thing: string) => `Set up ${thing}`,
  once: 'Copy the key now. It can’t be shown again after you close this page.', copy: 'Copy key', copied: 'Copied',
  cantCopy: 'This browser can’t copy. Select the key instead.', off: 'Remove access', unused: 'Not used yet',
  home: 'Enter this key when you add Clover in Home Assistant',
} as const
// What each is called, what it does, and what comes before it's set up
export const ways = {
  siri: [keyWords.things[0], 'Say “Hey Siri, wet diaper” to log it', 'You create a shortcut for each thing you want to say, in Apple’s Shortcuts app. First choose what Siri can log.'],
  stickers: [keyWords.things[1], 'Hold a phone to a sticker by the changing table to log', 'You need NFC stickers and a phone that can read them. First choose what they can log.'],
  home: [keyWords.things[2], 'Use the room readings and lights in your smart home', 'It gets a key, which is like a password. First choose what it can log and read.'],
  other: [keyWords.other, 'Log and read entries from your own program', 'It gets a key, which is like a password. First choose what it can log and read.'],
} as const
export const spelled = (key: string) => key.match(/.{1,4}/g)?.join(' ') ?? key
