// What Settings says. Its first page answers before anyone asks, so most of it is what the family chose, in their own words.
import type { Card, Child, Contacts, ErrorCode, Kind, PhoneInList } from '../core/index.ts'
import type { Choices } from '../ui/choices.ts'
import { nameFor, of } from './children.ts'
import { lookWords } from './looks.ts'
import { ago, fullDate, hourSay, monthAndDay, when, type Local } from './time.ts'

export const title = 'Settings'
export const pages = {
  family: 'Family details', people: 'People and phones', track: 'What to track', lights: 'Lights and quiet hours', quiet: 'Quiet hours',
  sensor: 'Room sensor', look: 'Appearance', clover: 'Clover box', data: 'Your data', contacts: 'Contacts', how: 'Care notes',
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
export const itself = 'Changes are saved automatically'
export const goesLater = 'Not synced yet'
export const turnedDownSay = (isFull: boolean) => (isFull ? 'Not saved. Clover box storage is full.' : 'Not saved.') // A button follows on the same line.
export const again = 'Try again'
export const notThis = 'Cancel'
export const removeSay = (name: string) => `Remove ${name || 'this'}`
export const removedSay = (name: string, note = '') => `Removed${name && ` ${name}`}${note && `. ${note}`}`
export const putBack = 'Undo'
export const odd = 'Not saved. Check the number and enter it again.'
export const offline = 'The Clover box is offline'
export const needsClover = 'The Clover box is offline. You can change this when it’s back online.'
export function cant(code: ErrorCode): string {
  switch (code) {
    case 'away': case 'late': case 'strange': return 'Not saved. The Clover box didn’t respond. Try again.'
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
  const hidden = children.length > 1 ? 'ages hidden' : 'age hidden'
  if (children.some((one) => one.born !== born)) return paused ? `${names}, ${hidden}` : names
  const day = born ? `born ${daySay(born, now, local)}` : due ? `due ${daySay(due, now, local)}` : 'not born yet'
  return names ? `${names}, ${paused ? hidden : day}` : `Baby, ${day}`
}

export const nobody = 'None'

const groups: [words: string, kinds: Kind[]][] = [
  ['Feeds', ['breast', 'bottle', 'tube']], ['Diapers', ['diaper']], ['Sleep', ['sleep']], ['Pumping', ['pump']], ['Solids', ['solids']], ['Medicine', ['medicine']],
  ['Temperature', ['temperature']], ['Weight', ['growth']], ['Baths', ['bath']], ['Tummy time', ['tummy']], ['Notes', ['note']], ['Photos', ['photo']], ['Hearts', ['heart']], ['Crying', []],
]
// Whichever is shorter to say: what's there, or what isn't. Crying is one of the family's own kinds.
export function trackSay(off: ReadonlySet<Kind>, cries = true): string {
  const isOn = ([words, kinds]: (typeof groups)[number]) => (words === 'Crying' ? cries : kinds.some((one) => !off.has(one)))
  const [on, out] = [groups.filter(isOn), groups.filter((one) => !isOn(one))].map((all) => all.map(([words], i) => (i ? lower(words) : words)))
  if (!out!.length) return 'Everything'
  if (!on!.length) return 'Nothing'
  return out!.length <= on!.length ? `Everything except ${lower(together(out!))}` : together(on!)
}

export const quietSay = (from: number, to: number, local: Pick<Local, 'twelve'>) => (from === to ? 'Quiet hours off' : `Quiet hours ${hourSay(from, local)} to ${hourSay(to, local)}`)

export const nightWords: Record<Choices['night'], string> = { amber: 'Warm amber', red: 'Deep red' }
export const lookSay = ({ look, night }: Choices) => `Design: ${lookWords[look ?? 'hills'].name}. Night\u00a0mode: ${lower(nightWords[night])}`

export const noneYet = 'None added'

export const dataHas = 'Backup and reset'

export const units = 'Units'
export const unitsWhy = 'Tap a unit to change it'

// ---- Family ----

export const family = {
  name: 'Baby’s name', born: 'born', at: 'at', due: 'due', addTime: 'Add time of birth', addDue: 'Add due date', bornOn: 'Born on', bornAt: 'Born at', dueOn: 'Due on',
  countryWhy: 'Sets the helplines and health information you see', starts: 'Day starts at', startsWhy: 'Entries before this time are listed under the day before',
  tap: `Tap a detail to change it. ${itself}.`, contactsWhy: 'Phone numbers for you and your helpers', howWhy: 'Instructions that helpers see on their phones', noCountry: 'Not set',
  notBorn: (name: string) => `${name || 'Your baby'} isn’t born yet`, notBornWhy: 'This deletes the birth date and time. Entries stay.', deleteBirth: 'Delete date',
  mistake: (name: string) => `Remove ${name || 'this child'}`, mistakeWhy: (name: string) => `Remove ${name || 'this child'} from Clover? Nothing has been logged for ${name || 'them'} yet, so no entries are deleted.`,
  notRemoved: (name: string) => `Keep ${name || 'this child'}`,
} as const
// What it hides holds while it's on and before.
export const pause = {
  is: 'Age, milestones and baby book are hidden', what: 'On all phones. This also hides memories on the Today screen. You can still log, and nothing is deleted.',
  on: 'Hide age, milestones and baby book', sure: 'Hide age, milestones and baby book?', does: 'Hide on all phones', off: 'Show age, milestones and baby book',
} as const

export function contactsSay({ doctor, outOfHours, parents, others }: Contacts): string {
  const names = [
    doctor?.phone && (doctor.name || 'Doctor'), outOfHours?.phone && (outOfHours.name || (doctor?.phone ? 'number for nights' : 'Number for nights')),
    ...[...parents, ...others].map((one) => one.phone && one.name),
  ]
  return together(names.filter((one) => !!one) as string[]) || noneYet
}
export const cardsSay = (cards: readonly Card[]) => together(cards.map((one, i) => (i ? lower(one.title) : one.title)).filter(Boolean)) || noneYet

export const contacts = { number: 'Phone number', theirName: 'Name', doctorsName: 'Doctor’s name', add: 'Add contact', why: `Tap a number to change it. ${itself}. Helpers see these numbers on their phones and can call them.` } as const
export const numberOf = (name: string) => name && `${of(name)} number`
export const stillIn = (name: string) => `${name} still has access to Clover.`

export const how = {
  why: `Helpers see these notes on their phones. ${itself}.`, about: 'Topic', words: 'Note', add: 'Add a note about', other: 'Something else', first: 'Helpers see this until you write your own:',
  topics: ['Sleep', 'Bottles', 'Crying', 'Diapers', 'Going out', 'Around the house'],
} as const

// ---- People and phones ----

export const people = {
  tap: 'Tap a person to change their name, phone or access', helpers: 'Helpers', noPhone: 'Without a phone', someone: 'Someone', name: 'Name', flower: 'Change flower',
  thisPhone: 'This phone', phone: 'Phone', many: (phones: number) => `${phones} phones`, mine: (phones: number) => (phones > 1 ? `This phone and ${phones - 1} more` : 'This phone'),
  letIn: 'Add phone', code: 'Invite a helper', itsCode: '8-digit code', unused: 'Code not used yet', codeOver: 'Code expired', back: 'Stop code', keepCode: 'Keep code', showCode: 'Show code', newCode: 'Create a new code',
  off: 'Remove phone', last: 'The last parent’s phone can’t be removed', away: 'The Clover box is offline. You can manage phones when it’s back online.',
  helps: 'Helper', over: 'Access ended. Choose a new end below, or remove the phone.', expired: 'The code has expired. Create a new one below.',
  noPhoneNow: (name: string) => `${name} has no phone in Clover now. ${name}’s entries are kept.`,
} as const

export function seenSay({ role, waiting, ended, seen }: Pick<PhoneInList, 'role' | 'waiting' | 'ended' | 'seen'>, since: string | number | undefined = ''): string {
  const here = role === 'key' ? 'used' : 'online'
  if (ended) return waiting ? 'Expired' : 'Access ended'
  if (waiting) return 'Not used yet'
  if (seen === null) return `Not ${here} since ${since || 'the Clover box last restarted'}`
  if (seen < 60) return role === 'key' ? 'In use' : 'Online'
  const days = Math.floor(seen / 86400)
  return `Last ${here} ${(days ? `${days} ${days > 1 ? 'days' : 'day'} ago` : ago(Math.round(seen / 60))).replaceAll(' ', '\u00a0')}`
}
export const untilSay = (ends: number | null | undefined, now: number, local: Local) => (ends ? `Access until ${when(ends, now, local)}` : 'Access has no end date')
// What stays, and what goes, before it goes
export function offSay({ role, waiting }: Pick<PhoneInList, 'role' | 'waiting'>, name: string, mine: boolean): string {
  if (waiting) return `${name} can’t join with this code anymore`
  if (role === 'key') return `${name} loses access. Its entries are kept.`
  if (mine) return 'If you remove it, you can’t open Clover on this phone. Your entries stay on the Clover box.'
  return `If you remove it, ${name} can’t open Clover on that phone.${role === 'parent' ? ' The entries already on it stay there.' : ''} Entries by ${name} are kept.`
}

// ---- What we track ----

export const track = {
  feedsWhy: 'Sets the feed buttons on the Today screen, on all phones', below: (one: string, other: string) => `Buttons on the Today screen. Tap ${one} or ${other} to show something else there.`, nth: ['First button', 'Second button'], nothing: 'None', feeds: 'Feeds', diapers: 'Diapers', sleep: 'Sleep',
  all: 'Tap to turn each one off or on. Existing entries are kept.', isOff: 'Off', hearts: (to: string) => (to ? `Hearts for ${to}` : 'Hearts'), yours: 'Added by you. Tap one to change or remove it.', own: 'Add your own',
} as const
export const own = {
  name: 'Name', hint: 'Name, such as Walk', add: 'Everyone can then log it in More', how: 'What to log', hows: { tap: 'Time only', timer: 'How long', number: 'How many' },
  does: { tap: 'One tap in More logs the time', timer: 'One tap in More starts a timer, and another ends it', number: 'You enter a number each time' }, unit: 'Unit', such: 'For example, drops',
  isLogged: ({ timed, unit }: { timed?: boolean; unit?: string }) => (unit ? `Logs how many ${unit}` : timed ? 'Logs how long, with a timer' : 'Logs the time'),
  save: 'Save', nameFirst: 'Type a name first', unitFirst: 'Type a unit first',
  isOut: 'Removed. Its entries are kept.', putBack: 'Undo',
} as const

// ---- Look ----

export const lookWord = {
  atNight: 'Night mode color',
  hand: 'Hand you tap with', hands: { left: 'Left hand', right: 'Right hand' }, handWhy: '“Left hand” swaps the sides of the buttons on the Today screen',
  text: 'Text size', texts: { phone: 'Same as phone', larger: 'Larger', largest: 'Largest' }, clock: 'Time format', asPhone: 'Same as phone',
  flower: 'Your flower', taken: 'Faded flowers belong to somebody else.', flowerWhy: 'Stands for you on Family and beside the milestones you add, on all phones', glows: 'The lights glow in its color when somebody sends you a heart.',
} as const
export function nightWhy(from: number, to: number, sees: boolean, local: Pick<Local, 'twelve'>): string {
  const is = 'Night mode is a black screen with dim text.'
  return from === to ? `${is} You can turn it on in More.`
    : `${is} It turns on by itself during quiet hours, ${hourSay(from, local)} to ${hourSay(to, local)}${sees ? ', once the room is dark' : ''}. You can also turn it on and off in More. From ${hourSay((from + 1320) % 1440, local)}, colors are darker.`
}

// ---- Lights and quiet hours ----

export const quietWhy = (flowers: boolean, sees: boolean) => `During these hours, ${flowers ? 'lights that are on get dimmer, but don’t go off. The' : 'the'} app goes into night mode${sees ? ' when the room is dark' : ''}${flowers ? '.' : ''}`
export const lights = {
  hours: 'Quiet hours', from: 'From', to: 'to', none: 'Off', off: 'Turn off quiet hours', on: 'Turn on quiet hours',
  night: 'Night light', nightWhy: 'Turns the lights on, dim, when quiet hours start, and off when they end', level: 'Night light brightness',
  glow: 'Light during feeds',
  now: 'Lights now', nowWhy: 'Turn them on or off. To do that at the same time every day, you need a separate smart home app, such as Home Assistant.', mark: 'Now',
  without: 'I don’t use the lights', with: 'Show the lights in the app', withoutWhy: 'Hides everything about the lights in the app, on all phones', withWhy: 'On all phones',
} as const

// ---- Room sensor ----

export const sensor = {
  likes: 'Temperature limits', likesWhy: 'Today and the Room page say when it’s warmer or cooler than this', and: 'to', coolest: 'Minimum', warmest: 'Maximum',
  other: 'Temperature on another thermometer', own: 'Remove correction',
  high: 'Height above sea level', highWhy: 'The Clover box needs it to measure CO₂ correctly. Near the sea, leave 0.',
} as const
export const rangeSay = (low: number, hot: number, { units }: Pick<Local, 'units'>) => `Tells you below ${low} or above ${hot}\u00a0°${units.temperature}`
// What Clover says now, and how far its own thermometer was put right
export function besideSay(celsius: number, offset: number, { units }: Pick<Local, 'units'>): string {
  const isF = units.temperature === 'F'
  const degrees = (is: number) => `${Math.round(is * 10) / 10}\u00a0°${units.temperature}`
  const says = `The Clover box measures ${degrees(isF ? celsius * 1.8 + 32 : celsius)}`
  const by = degrees(Math.abs(isF ? offset * 1.8 : offset))
  return offset ? `${says}, with a correction of ${offset < 0 ? '−' : '+'}${by}` : `${says}. If another thermometer in the room shows something else, enter that here. The box then corrects its own readings.`
}

// ---- Keys for other things ----

export const keyWords = {
  title: 'Connect other apps and devices', has: 'With access', begun: 'Not set up yet', nothing: 'None connected', such: 'For example Siri, stickers that log when a phone touches them, or a smart home',
  things: ['Siri', 'NFC stickers', 'Home Assistant'], other: 'Another app or script',
  name: 'Name', hint: 'For example, Backup', log: 'Can log', use: 'Can use', uses: { care: 'Latest entries', room: 'Room data', lights: 'Lights' },
  care: (several: boolean) => `“Latest entries” are the current and last feed, diaper and sleep, medicine of the last 24 hours by name, and today’s totals${several ? ', all with the child’s name' : ''}. Notes, and who logged something, aren’t shared.`,
  here: 'Do this on the phone that will use it', make: 'Create key', set: (thing: string) => `Set up ${thing}`,
  once: 'Copy the key now. It can’t be shown again after you close this page.', copy: 'Copy key', copied: 'Copied',
  cantCopy: 'This browser can’t copy. Select the key instead.', off: 'Remove access', unused: 'Not used yet',
  home: 'Enter this key when you add Clover in Home Assistant',
} as const
// What each is for, its name, what it does, and on its page what it takes before anyone starts
const atEase = 'It’s for someone who is at ease with such apps. Nothing in Clover needs it.'
export const ways = {
  siri: {
    is: 'Log by voice', name: keyWords.things[0], does: 'Say “Hey Siri, wet diaper”. You build the shortcut for it yourself, in 7 steps.',
    takes: `You can say “Hey Siri, wet diaper” to log it. For this you build a shortcut in Apple’s Shortcuts app, in 7 steps with terms such as URL and JSON. ${atEase}`,
    first: 'First choose what Siri can log',
  },
  stickers: {
    is: 'Log by touching a sticker', name: keyWords.things[1], does: 'Hold a phone to a sticker by the changing table. You set it up yourself, in 9 steps.',
    takes: `You need NFC stickers and a phone that can read them. You set them up yourself, in 9 steps on an iPhone or 4 on an Android phone, with terms such as URL and JSON. ${atEase}`,
    first: 'First choose what they can log',
  },
  home: {
    is: 'Smart home', name: keyWords.things[2], does: 'Use the room readings and lights there',
    takes: 'It gets a key, which is like a password', first: 'First choose what it can log and read',
  },
  other: {
    is: 'Your own program', name: keyWords.other, does: 'Log and read entries',
    takes: 'It gets a key, which is like a password', first: 'First choose what it can log and read',
  },
} as const
export const spelled = (key: string) => key.match(/.{1,4}/g)?.join(' ') ?? key
