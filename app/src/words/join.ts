// Letting a phone in, and setting up
import type { FlowerColour, FlowerShape, WayToFeed } from '../core/index.ts'
import type { Length, May, Stop } from '../screens/join/rules.ts'

export const back = 'Back'
export const counted = (nth: number, of: number) => `${nth} of ${of}`
export const later = 'Not now'

// Under a question, while Clover can't hear the answers
export const waitsHere = 'Clover is offline. Your answers stay on this phone until it’s back online.'
export const waitsForClover = 'Connecting to Clover…'

// ---- The Home Screen ----

export const putHome = 'Add Clover to your Home Screen'
export const homeWhy = 'It then opens like any other app and stays signed in'
export const tapThese = 'Tap these in Safari:'
export const onlyPictures = 'These are pictures. Tap the same buttons in Safari.'
export const apples = { share: 'Share', add: 'Add to Home Screen' } // As the phone itself says it
export const appName = 'Clover'
export const itsThere = 'Done'
export const openThere = 'Open Clover from your Home Screen'
export const thereWhy = 'Setup continues there. If it asks to join, come back here to approve it.'
export const stayHere = 'Continue in Safari'

// ---- Who's this phone? ----

export const hello = 'Welcome to Clover'
export const whoIsThis = 'What’s your name?'
export const nameWhy = 'Others see it next to what you log'
export const chooseName = 'Choose your name'
export const yourName = 'Your name'
export const thatsMe = 'Continue'
export const hadOne = 'Restore from a backup'

export const pickFlower = 'Choose your flower'
export const flowerWhy = 'Marks your entries on all phones'
export const thisOne = 'Continue'
export const lookUp = 'Clover’s lights show this color now'
export const noLights = 'My Clover has no lights'
export const withLights = 'My Clover has lights'
export const colourNames: Record<FlowerColour, string> = {
  marigold: 'Marigold', peony: 'Peony', iris: 'Iris', cornflower: 'Cornflower', buttercup: 'Buttercup', sage: 'Sage',
}
export const shapeNames: Record<FlowerShape, string> = { round: 'round petals', pointed: 'pointed petals' }
export const flowerName = (colour: FlowerColour, shape: FlowerShape, of?: string) => `${colourNames[colour]}, ${shapeNames[shape]}${of ? `, used by ${of}` : ''}`

export const howLook = 'Choose a look'
export const lookWhy = 'Only for this phone. You can change it later in Settings. The pictures show an example day.'
export const use = (look: string) => `Use ${look}`

// ---- The family ----

export const whoFor = (two: boolean) => (two ? 'About your babies' : 'About your baby')
export const babyWhy = (two: boolean) => `No ${two ? 'names' : 'name'} yet? You can add ${two ? 'them' : 'it'} later in Settings.`
export const babysName = 'Baby’s name'
export const here = 'Already born'
export const addBirth = 'Add birth date'
export const birth = 'Birth details'
export const waiting = 'Expecting'
export const twins = 'Add twin'
export const justOne = 'Remove twin'
export const twinsNames = ['First baby’s name', 'Second baby’s name'] as const
export const firstBorn = 'Enter the older twin first'

// Two are "they" in every question. Both of their names would be too long for some, and it's plain who's meant.
const them = (name: string, two = false) => (two ? 'them' : name || 'the baby')
export const whenBorn = (name: string, two = false) => (two || !name ? 'Birth date' : `${name}’s birth date`)
export const bornWhy = 'Used to show their age and what to expect'
export const dueWhy = 'You can add the birth date later on Today'
export const whenDue = (name: string, two = false) => (two || !name ? 'Due date' : `${name}’s due date`)
export const bothOld = (age: string) => (/^\d/.test(age) ? `Both ${age} old` : `Both ${age.toLowerCase()}`)
export const theOne = (nth: number) => (nth ? 'Baby 2' : 'Baby 1')
export const anotherDayFor = (name: string) => `Different date for ${name || theOne(1)}`
export const onDay = (name: string, day: string) => `${name || theOne(1)}: ${day}`
export const weJustKnow = 'Skip'
export const today = 'Today'
export const yesterday = 'Yesterday'
export const anotherDay = 'Another day'
export const pickDay = 'Choose a date'
export const notSure = 'Not sure'
export const goOn = 'Continue'
export const early = 'Born early? Add due date'
export const dueOn = (day: string) => `Due ${day}`
// `age` as the rest of the app says it, such as '1 day' or 'Born today'
export const old = (age: string) => (/^\d/.test(age) ? `${age} old` : age)

export const whoElse = (name: string, two = false) => `Who else looks after ${them(name, two)}?`
export const elseWhy = 'Anyone you add here gets full access, once you approve their phone. For limited access, add a helper later in Settings.'
export const add = (name: string) => `Add ${name || 'person'}`
export const theirName = 'Their name'
export const justMe = 'Skip'
export const justUs = 'Continue'

export const howFed = (name: string, waits: boolean, two = false) =>
  waits ? `How will ${two ? 'they' : them(name)} be fed?` : two ? 'How are they fed?' : `How is ${them(name)} fed?`
export const feedsWhy = 'Sets the feed buttons on Today. You can change it later in Settings.'
export const ways: Record<WayToFeed, string> = { breast: 'Breast', bottle: 'Bottle', both: 'Both', tube: 'Tube', see: 'Not sure yet' }

export const isHome = 'Country and units'
export const homeSets = 'Sets the helplines, health information and units you see. Tap one to change it.'
export const countIn = 'Units'
export const and = 'and'
export const country = 'Country'
export const unitWords = { ml: 'milliliters', oz: 'ounces', C: '°C', F: '°F', kg: 'kilograms', lb: 'pounds', cm: 'centimeters', in: 'inches' }
export const turnInto = (unit: string, other: string) => `${unit}. Change to ${other}`
export const thatsRight = 'Continue'

export const doctors = 'Doctor’s phone numbers'
export const doctorsWhy = 'You and your helpers can then call with one tap. You can also add them later in Settings.'
export const doctor = 'Doctor or midwife'
export const closed = 'After-hours line'
export const number = 'Phone number'
export const keep = 'Save'

export const shouldGlow = 'Light during feeds'
export const glowWhy = 'While a feed is running, the light on the side in use glows dim amber'
export const glowFailed = 'Not saved. Clover didn’t respond. Try again, or turn it on later in Settings.'
export const yesGlow = 'Turn on'
export const stayDark = 'Not now'
export const showMe = 'Show it on Clover'

export const truths = 'Before you start'
export const theTruths: [truth: string, more: string][] = [
  ['Your data stays at home', 'It’s stored on Clover and on the phones you add. There’s no cloud.'],
  ['Not a baby monitor', 'Clover doesn’t monitor breathing, sleep or health'],
  ['Not a smoke or CO alarm', 'Clover doesn’t detect smoke, carbon monoxide or gas'],
]
export const begin = 'Get started'

export const notKept = 'Not saved. Clover is offline. Try again.'

// ---- A phone that isn't in yet ----

export const whoIsThere = 'Join Clover'
export const joinWhy = 'A parent approves this phone before you can use Clover on it'
export const askToJoin = 'Ask to join'
export const haveCode = 'I have a code'

export const typeCode = 'Enter the code'
export const code = 'Code'
export const eightDigits = '0000 0000'
export const newCode = 'The code is on the page where you set up Clover’s Wi-Fi'
export const helperCode = 'A parent can create a code in Settings, under People and phones'
export const wrongCode = (isNew: boolean) => (isNew ? 'Wrong code. Check it on the page where you set up Clover’s Wi-Fi.' : 'Wrong code, or it was already used. Check the digits, or ask a parent for a new code.')
export const letMeIn = 'Join'

export const oneMoment = 'Loading…'
export const stillTrying = 'Can’t connect to Clover. Retrying…'

export const bothShow = 'Check that both phones show the same two words'
export const letIn = (name: string) => `Open Clover on a parent’s phone and approve ${name}`
export const stopAsking = 'Cancel request'

// What came in the way: the words, what to do about it, and the button
export const stops: Record<Stop, [title: string, more: string, button: string]> = {
  refused: ['Request declined', 'A parent declined this phone. Check with them, then ask again.', 'Ask again'],
  nobody: ['Request expired', 'Nobody answered in time. Open Clover on a parent’s phone, then ask again.', 'Ask again'],
  wait: ['Too many attempts', '', ''],
  full: ['Phone limit reached', 'Clover supports up to 16 phones. Ask a parent to remove one in Settings, under People and phones.', 'Try again'],
  away: ['Can’t connect to Clover', 'Check that Clover is plugged in and this phone is on your home Wi-Fi', 'Try again'],
}
export const waitFor = (seconds: number) => `Try again in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}`

export const offClover = 'This phone was removed from Clover'
export const offMore = 'Entries that were synced are still on Clover. To use it on this phone again, ask to join.'
export const over = 'Your access to Clover has ended'
export const overMore = 'Entries that were synced are still on Clover. A parent can give you access again.'
export const stillHolds = (count: number) => `${count} ${count === 1 ? 'entry' : 'entries'} on this phone ${count === 1 ? 'isn’t' : 'aren’t'} synced. Join again to sync ${count === 1 ? 'it' : 'them'}, or download a backup.`
export const saveCopy = 'Download backup'

export const lookingAfter = (name: string) => (name ? `This is ${name}’s Clover` : 'This Clover is already set up')
export const someoneElse = 'My name isn’t on the list'

// ---- On a parent's phone ----

export const letSomeoneIn = 'Add phone'
export const onTheirPhone = (either: boolean) => `On the other phone, scan the code or open ${either ? 'one of these addresses' : 'this address'}, then tap “Ask to join”. The request appears here, and you choose what they can do.${either ? ' Always use the same address on that phone.' : ''}`
export const orAddress = (address: string) => `or ${address}`
export const helperNeeds = 'Create helper code'
export const helperWhy = 'With a code, a helper can join later without your approval'

export const wantsIn = (name: string) => `${name} wants to join`
export const theseWords = 'Approve if the other phone shows the same two words'
export const letThemIn = 'Approve'
export const dont = 'Decline'
export const dontLet = 'Decline'
export const notThem = 'Approve as someone else'
export const whoIsIt = 'Approve as'
export const thatsYou = 'Your other phone'
export const anotherParent = 'New parent'
export const parentCan = 'Can see and change everything'
export const aHelper = 'New helper'
export const helperCan = 'Can log what you choose next'
export const asHelper = (name: string) => `Approve ${name} as a helper`
export const isIn = (name: string) => `${name} joined`

export const canLog = 'Can log and change'
export const mayWords: Record<May, string> = { feeds: 'Feeds', diapers: 'Diapers', sleep: 'Sleep', notes: 'Notes', medicine: 'Medicine and temperature', baths: 'Baths and tummy time', lights: 'Lights' }
export const helperSees = 'Helpers see room readings, contacts, and the last feed, diaper, sleep and medicine. They don’t see letters, photos or your notes.'
export const howLong = 'Access lasts'
export const lengths: Record<Length, string> = { day: 'Today', week: '1 week', open: 'No end date' }
export const makeCode = 'Create code'
export const codeFor = (name: string) => `${name}’s code`
export const howToUse = (name: string, address: string) => `Scan this with ${name}’s phone, or open ${address} and enter the code. It works once and expires in a week.`
export const leadsTo = (address: string) => `QR code for ${address}`
export const done = 'Done'

export const gaveUp = 'This request has expired. Ask again on the other phone.'
export const noRoom = 'Clover supports up to 16 phones and keys. Remove one first.'
export const noAnswer = 'Can’t connect to Clover. Try again.'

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
export const toCome = 'This date is in the future'
export const cantRead = 'Enter a valid weight or length'
