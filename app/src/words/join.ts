// Letting a phone in, and setting up
import type { FlowerColour, FlowerShape, Units, WayToFeed } from '../core/index.ts'
import type { Length, May, Stop } from '../screens/join/rules.ts'
import { daysBetween } from '../day/line.ts'
import { of } from './children.ts'
import { clockTime, monthDay, type Local } from './time.ts'

export const back = 'Back'
export const counted = (nth: number, of: number) => `${nth} of ${of}`
export const later = 'Not now'

// Under a question, while Clover can't hear the answers
export const waitsHere = 'The Clover box is offline. Your answers stay on this phone until it’s back online.'
export const waitsForClover = 'Connecting to the Clover box…'

// ---- The Home Screen ----

export const putHome = 'Add Clover to your Home Screen'
export const homeWhy = 'It then opens like any other app and stays signed in'
export const tapThese = 'Tap these in Safari:'
export const onlyPictures = 'These are pictures. Tap the same buttons in Safari.'
export const apples = { share: 'Share', add: 'Add to Home Screen' } // As the phone itself says it
export const appName = 'Clover'
export const itsThere = 'Done'
export const openThere = 'Open Clover from your Home Screen'
export const thereWhy = 'Setup continues there. If you have to ask for access there, come back here to approve it.'
export const stayHere = 'Continue in Safari'

// ---- Who's this phone? ----

export const hello = 'Welcome to Clover'
export const whoIsThis = 'What’s your name?'
export const nameWhy = 'Others see it next to what you log'
export const chooseName = 'Choose your name'
export const yourName = 'Your name'
export const thatsMe = 'Continue'
export const hadOne = 'Restore from a backup'

export const colourNames: Record<FlowerColour, string> = {
  marigold: 'Marigold', peony: 'Peony', iris: 'Iris', cornflower: 'Cornflower', buttercup: 'Buttercup', sage: 'Sage',
}
export const shapeNames: Record<FlowerShape, string> = { round: 'round petals', pointed: 'pointed petals' }
export const flowerName = (colour: FlowerColour, shape: FlowerShape, of?: string) => `${colourNames[colour]}, ${shapeNames[shape]}${of ? `, used by ${of}` : ''}`

// ---- The family ----

export const whoFor = (two: boolean) => (two ? 'About your babies' : 'About your baby')
export const babysName = 'Baby’s name'
export const nameLater = 'You can add the name later'
export const isBorn = 'Birth'
export const here = 'Already born'
export const waiting = 'Not born yet'
export const birthDate = 'Birth date'
export const birthDateOf = (name: string) => `${name || 'Second baby'}’s birth date`
export const sameDay = 'Same day'
export const dueDate = 'Due date'
export const dueLater = 'You can add the due date later'
export const chooseDate = 'Choose date'
export const bornFirst = 'Choose “Already born” or “Not born yet” first'
export const dayFirst = 'Choose the birth date first'
export const addBirth = 'Add birth date'
export const birth = 'Birth details'
export const hasCome = (name: string) => `Has ${name || 'your baby'} been born?`
export const twins = 'Add twin'
export const justOne = 'Remove twin'
export const twinsNames = ['First baby’s name', 'Second baby’s name'] as const
export const twinsLater = 'Enter the older twin first. You can add names later.'

export const bothOld = (age: string) => (/^\d/.test(age) ? `Both ${age} old` : `Both ${age.toLowerCase()}`)
export const goOn = 'Continue'
export const early = 'Born early? Add due date'
// `age` as the rest of the app says it, such as '1 day' or 'Born today'
export const old = (age: string) => (/^\d/.test(age) ? `${age} old` : age)

export const helpersName = 'Helper’s name'
export const howFed = (name: string, waits: boolean, two = false) => (waits ? `How will ${two ? 'they' : name || 'the baby'} be fed?` : two ? 'How are they fed?' : `How is ${name || 'the baby'} fed?`)
export const ways: Record<WayToFeed, string> = { breast: 'Breast', bottle: 'Bottle', both: 'Breast and bottle', tube: 'Tube', see: 'Not sure yet' }

export const isHome = 'Country and units'
export const homeSets = 'Sets the helplines, health information and units you see'
export const change = 'Change'
export const and = 'and'
export const country = 'Country'
export const unitWords = { ml: 'milliliters', oz: 'ounces', C: '°C', F: '°F', kg: 'kilograms', lb: 'pounds', cm: 'centimeters', in: 'inches' }
export const unitsFor = { volume: 'Milk', weight: 'Weight', length: 'Length', temperature: 'Temperature' }
// "Ounces, pounds, inches and °F"
export const counts = (units: Units) => {
  const all = `${unitWords[units.volume]}, ${unitWords[units.weight]}, ${unitWords[units.length]} ${and} ${unitWords[units.temperature]}`
  return all[0]!.toUpperCase() + all.slice(1)
}
export const turnInto = (unit: string, other: string) => `${unit}. Change to ${other}`
export const doctor = 'Doctor or midwife'
export const closed = 'For nights and weekends'
export const number = 'Phone number'
export const keep = 'Save'

export const glowWhy = 'While you breastfeed, the light on that side is on, dim and orange. It goes off when the feed ends.'

export const truths = 'Before you start'
export const theTruths: [truth: string, more: string][] = [
  ['Your data stays at home', 'It’s stored on the Clover box and on the phones you add. Your entries aren’t sent to the internet.'],
  ['Not a baby monitor', 'Clover doesn’t monitor breathing, sleep or health'],
  ['Not a smoke or CO alarm', 'Clover doesn’t detect smoke, carbon monoxide or gas'],
]
export const begin = 'Get started'
export const addParent = 'Add another parent’s phone'

export const notKept = 'Not saved. The Clover box is offline. Try again.'

// ---- A phone that isn't in yet ----

export const whoIsThere = 'Use Clover on this phone'
export const joinWhy = 'Type your name. A parent then approves this phone.'
export const askToJoin = 'Ask for access'
export const haveCode = 'I have an 8-digit code'

export const typeCode = 'Enter the code'
export const code = 'Code'
export const eightDigits = '8 digits'
export const newCode = 'The person who connected the Clover box to your home Wi-Fi saw this code at the end. It works once, for 10\u00a0minutes.'
export const helperCode = 'A parent can create one in Clover’s Settings, under People and phones'
export const wrongCode = (isNew: boolean) => (isNew ? 'Wrong code, or it’s more than 10\u00a0minutes old. Check it with the person who connected the Clover box to your home Wi-Fi, or get a new one.' : 'Wrong code, or it was already used or has expired. Check the digits, or ask a parent for a new code.')
export const noCode = 'I don’t have the code'
export const getCode = 'Get a new code'
export const getCodeWhy = 'A code works once, for 10\u00a0minutes. The Clover box can make a new one, and everything on it stays. Plug it in, then:'
export const codeThere = 'The page shows a new code. Then connect this phone to your home Wi-Fi again.'
export const nameFirst = 'Type your name first'
export const theirsFirst = 'Type their name first'
export const helpersFirst = 'Type the helper’s name first'
export const codeFirst = 'Type all 8 digits first'

export const oneMoment = 'Loading…'
export const stillTrying = 'Can’t connect to the Clover box. Retrying…'

export const sentAt = (time: string) => `Request sent at ${time}`
export const letIn = (name: string) => `Not approved yet. A parent can approve ${name} in Clover on their phone, if it shows the same two words.`
export const stopAsking = 'Cancel request'

// What came in the way: the words, what to do about it, and the button
export const stops: Record<Stop, [title: string, more: string, button: string]> = {
  refused: ['Request declined', 'A parent declined this phone. Check with them, then ask again.', 'Ask again'],
  nobody: ['Request expired', 'Nobody answered in time. Open Clover on a parent’s phone, then ask again.', 'Ask again'],
  wait: ['Too many attempts', '', ''],
  full: ['Phone limit reached', 'Clover supports up to 16 phones. Ask a parent to remove one in Settings, under People and phones.', 'Try again'],
  away: ['Can’t connect to the Clover box', 'Check that the box is plugged in and this phone is on your home Wi-Fi', 'Try again'],
}
export const waitFor = (seconds: number) => `Try again in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}`

export const offClover = 'This phone was removed from Clover'
export const offMore = 'Entries that were synced are still on the Clover box. To use Clover on this phone again, ask for access.'
export const over = (ends: number | null | undefined, now: number, local: Local) =>
  ends && ends <= now ? `Your access to Clover ended${daysBetween(ends, now, local.zone) ? ` on ${monthDay(ends, local)}` : ''} at ${clockTime(ends, local)}` : 'Your access to Clover has ended'
// `parents` are the ones who left a number.
export const overMore = (parents: readonly string[] = []) =>
  `${parents.length && parents.length < 3 ? parents.join(' or ') : 'A parent'} can add time on their phone: in Clover, under Settings, People and phones. This phone then opens Clover again.`
export const askForTime = 'Ask for more time'
export const stillHolds = (count: number, ended: boolean, saves: boolean) =>
  `${count} ${count === 1 ? 'entry' : 'entries'} on this phone ${count === 1 ? 'isn’t' : 'aren’t'} synced. Ask for ${ended ? 'more time' : 'access'} to sync ${count === 1 ? 'it' : 'them'}${saves ? ', or download a backup' : ''}.`
export const saveCopy = 'Download backup'

export const lookingAfter = (name: string) => (name ? `This is ${name}’s Clover` : 'This Clover box is already set up')
export const someoneElse = 'My name isn’t on the list'

// ---- On a parent's phone ----

export const letSomeoneIn = 'Add phone'
export const letInFor = (name: string) => `Add a phone for ${name}`
// `name` is whose it is, if that's known.
export const scanThis = 'Scan this with the other phone’s camera'
// `name` is whose it is, if that's known.
export const thenAsk = (name = '') => `${name ? `There, type “${name}” and tap` : 'There, type a name and tap'} “${askToJoin}”. Then approve it here.`
export const codeFails = 'The code doesn’t work'
export const instead = (either: boolean) => [
  'Connect the other phone to your home Wi-Fi, then scan the code again.', `Or open ${either ? 'one of these addresses' : 'this address'} in its browser:`,
]
export const staysTheirs = (name: string) => `${name}’s entries stay. What’s logged on the new phone is added to them.`
export const sameAddress = (either: boolean) => (either ? 'Save one of these two addresses on that phone and always open that one. At the other, it has to ask for access again.' : 'Save this address on that phone')
export const orAddress = (address: string) => `or ${address}`

export const wantsIn = (name: string) => `${name} asks for access`
export const showAsk = (name: string) => `Show ${of(name)} request for access`
export const theseWords = 'Approve only if the other phone shows the same two words'
export const letThemIn = 'Approve'
export const dont = 'Decline'
export const dontLet = 'Decline'
export const notThem = 'Approve as someone else'
export const approveAs = (name: string) => `Approve as ${name}`
export const thatsYou = 'Your other phone'
export const hasPhone = 'Has a phone already'
export const anotherParent = 'Approve as a new parent'
export const parentCan = 'Can see and change everything'
export const aHelper = 'Approve as a new helper'
export const invite = 'Invite a helper'
export const helperCan = 'You choose next what they can log'
export const asHelper = (name: string) => `Approve ${name} as a helper`
export const isIn = (name: string) => `${name} has access now`
export const isOut = (name: string) => `${of(name)} request was declined`
export const afterAll = 'The phone that asked has no access. If you want to let it in after all, tap “Ask again” on it.'

export const canLog = (name: string) => `${name || 'The helper'} can log and change`
export const changeMay = (name: string) => `Change what ${name || 'the helper'} can log`
export const mayWords: Record<May, string> = { feeds: 'Feeds and bottles', diapers: 'Diapers', sleep: 'Sleep', notes: 'Notes', custom: 'Your own types', medicine: 'Medicine and temperature', baths: 'Baths and tummy time', lights: 'Lights' }
export const helperSees = (name = 'The helper', notes: boolean) => [
  `${name} always sees: the temperature and air in the room, the phone numbers for helpers, the care notes, and the last feed, diaper, sleep and medicine.`,
  `${name} never sees: letters, photos and ${notes ? 'notes that somebody else wrote' : 'your notes'}.`,
] as const
export const listOfMay = (may: readonly May[]) => (may.length ? may.map((one, i) => (i ? `${mayWords[one][0]!.toLowerCase()}${mayWords[one].slice(1)}` : mayWords[one])).join(', ') : 'Nothing')
export const careNotes = 'Write care notes'
export const careNotesWhy = 'Helpers see them on their phones'
export const howLong = (name: string) => `${name ? `${name}’s access` : 'Access'} ends`
export const howLongNow = (name: string) => `Change when ${name}’s access ends`
export const everyDay = (ends: boolean) => (ends ? 'Until then, access is for every day' : 'Access stays until you change this or remove the phone')
// `morning` is when the family's next day begins.
export const lengths: Record<Length, (morning: string) => string> = { day: (morning) => `Tomorrow, ${morning}`, week: () => 'In 1 week', open: () => 'Never' }
export const makeCode = 'Create code'
export const codeFor = (name: string) => `${name}’s code`
export const howToUse = (name: string, address: string) => `On your home Wi-Fi, scan the QR code with ${name}’s phone, or open ${address} on it and enter the 8-digit code`
export const codeEnds = (last: string) => `The code works once and expires ${last}`
export const seeAgain = (name: string) => `To see it again on this phone, open ${name} under Settings, People and phones`
export const accessEnds = (name: string, ends: string) => (ends ? `${name}’s access ends ${ends}` : `${name}’s access doesn’t end by itself`)
export const leadsTo = (address: string) => `QR code for ${address}`
export const done = 'Done'

export const gaveUp = 'This request has expired. Ask again on the other phone.'
export const noRoom = 'Clover supports up to 16 phones and keys. Remove one first.'
export const noAnswer = 'Can’t connect to the Clover box. Try again.'

// ---- They're here ----

export const theirDay = { today: 'today', yesterday: 'yesterday' }
export const born = 'born'
export const due = 'due'
export const whatDay = 'date'
export const at = 'at'
export const whatTime = 'time'
export const weightIn = { lb: 'Weight in pounds', oz: 'and ounces', kg: 'Weight in kilograms' }
export const lengthIn = { in: 'Length in inches', cm: 'Length in centimeters' }
export const dayIsEnough = 'Time, weight and length are optional'
export const toCome = (what: 'date' | 'time') => `This ${what} is in the future`
export const cantRead = 'Enter a valid weight or length'
