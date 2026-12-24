// Letting a phone in, and setting up
import type { FlowerColour, FlowerShape, WayToFeed } from '../core/index.ts'
import type { Length, May, Stop } from '../screens/join/rules.ts'

export const back = 'Back'
export const counted = (nth: number, of: number) => `${nth} of ${of}`
export const later = 'Not now'

// Under a question, while Clover can't hear the answers
export const waitsHere = 'Can’t reach Clover. Your answers wait on this phone.'
export const waitsForClover = 'Waiting for Clover'

// ---- The Home Screen ----

export const putHome = 'Put Clover on your Home Screen.'
export const tapThese = 'Tap these in Safari, one after the other.'
export const onlyPictures = 'These are only pictures. The real ones are in Safari’s own bar.'
export const apples = { share: 'Share', add: 'Add to Home Screen' } // As the phone itself says it
export const appName = 'Clover'
export const itsThere = 'It’s there'
export const openThere = 'Now open Clover from there.'
export const stayHere = 'Stay in Safari'

// ---- Who's this phone? ----

export const hello = 'Hello.'
export const whoIsThis = 'Who’s this phone?'
export const yourName = 'Your name'
export const thatsMe = 'That’s me'
export const hadOne = 'We had a Clover before'

export const pickFlower = (name: string) => `Pick your flower, ${name}.`
export const thisOne = 'This one'
export const lookUp = 'Look up. Clover is trying it on.'
export const noLights = 'Mine has no lights'
export const withLights = 'Mine has lights after all'
export const colourNames: Record<FlowerColour, string> = {
  marigold: 'Marigold', peony: 'Peony', iris: 'Iris', cornflower: 'Cornflower', buttercup: 'Buttercup', sage: 'Sage',
}
export const shapeNames: Record<FlowerShape, string> = { round: 'round petals', pointed: 'pointed petals' }
export const flowerName = (colour: FlowerColour, shape: FlowerShape, of?: string) => `${colourNames[colour]}, ${shapeNames[shape]}${of ? `. ${of} has it.` : ''}`

export const howLook = 'How should your day look?'
export const eachPhone = 'An example day. Each phone picks its own.'
export const use = (look: string) => `Use ${look}`

// ---- The family ----

export const whoFor = 'Who is Clover for?'
export const babysName = 'Baby’s name'
export const here = 'They’re here'
export const waiting = 'Still waiting'
export const twins = 'Twins? Add the other one'
export const justOne = 'Just one'
export const twinsNames = ['First one’s name', 'Second one’s name'] as const
export const firstBorn = 'Whoever was born first goes first.'

// Two are "they" in every question. Both of their names would be too long for some, and it's plain who's meant.
const them = (name: string, two = false) => (two ? 'them' : name || 'the baby')
export const whenBorn = (name: string, two = false) => (two ? 'When were they born?' : `When was ${them(name)} born?`)
export const whenDue = (name: string, two = false) => (two ? 'When are they due?' : `When is ${them(name)} due?`)
export const bothOld = (age: string) => (/^\d/.test(age) ? `Both ${age} old` : `Both ${age.toLowerCase()}`)
export const theOne = (nth: number) => (nth ? 'The second' : 'The first')
export const anotherDayFor = (name: string) => `${name || theOne(1)} on another day?`
export const onDay = (name: string, day: string) => `${name || theOne(1)}: ${day}`
export const weJustKnow = 'We just know'
export const today = 'Today'
export const yesterday = 'Yesterday'
export const anotherDay = 'Another day'
export const pickDay = 'Pick the day'
export const notSure = 'Not sure'
export const goOn = 'Go on'
export const early = 'Born early? Add the due date'
export const dueOn = (day: string) => `Due ${day}`
// `age` as the rest of the app says it, such as '1 day' or 'Born today'
export const old = (age: string) => (/^\d/.test(age) ? `${age} old` : age)

export const whoElse = (name: string, two = false) => `Who else looks after ${them(name, two)}?`
export const add = (name: string) => `Add ${name || 'them'}`
export const theirName = 'Their name'
export const justMe = 'Just me'
export const justUs = 'That’s everyone'

export const howFed = (name: string, waits: boolean, two = false) =>
  waits ? `How will ${two ? 'they' : them(name)} be fed?` : two ? 'How are they fed?' : `How is ${them(name)} fed?`
export const ways: Record<WayToFeed, string> = { breast: 'Breast', bottle: 'Bottle', both: 'Both', tube: 'A tube', see: 'We’ll see' }

export const isHome = 'Is this home?'
export const countIn = 'You count in'
export const and = 'and'
export const country = 'Country'
export const unitWords = { ml: 'milliliters', oz: 'ounces', C: '°C', F: '°F', kg: 'kilograms', lb: 'pounds', cm: 'centimeters', in: 'inches' }
export const turnInto = (unit: string, other: string) => `${unit}. Change to ${other}`
export const thatsRight = 'That’s right'

export const doctors = (name: string, two = false) => `Who do you call about ${them(name, two)}?`
export const doctor = 'Doctor or midwife'
export const closed = 'After-hours line'
export const number = 'Number'
export const keep = 'Keep them'

export const shouldGlow = 'Should the flowers glow while you feed?'
export const glowNote = 'Soft amber, on the side you’re feeding on.'
export const yesGlow = 'Yes, glow'
export const stayDark = 'Stay dark'
export const showMe = 'Show me'

export const truths = 'Three plain truths'
export const truthsOf = (name: string, two = false): [truth: string, more: string][] => [
  ['What you write stays home.', 'It’s on Clover, and on the phones you let in.'],
  ['Clover is a notebook and a lamp.', `It doesn’t watch ${them(name, two)}, and it can’t tell you if ${two ? 'they are' : `${them(name)} is`} safe or well.`],
  ['Keep your alarms.', 'Clover doesn’t detect carbon monoxide, smoke or gas.'],
]
export const begin = 'Begin'

export const notKept = 'Clover is out of reach, so that isn’t saved. Try again in a moment.'

// ---- A phone that isn't in yet ----

export const whoIsThere = 'Who’s there?'
export const askToJoin = 'Ask to join'
export const haveCode = 'I have a code'

export const typeCode = 'Type the code.'
export const code = 'The code'
export const eightDigits = '0000 0000'
export const newCode = 'It’s on the page that put Clover on your Wi-Fi.'
export const helperCode = 'Someone whose phone is in can make one.'
export const wrongCode = 'That didn’t work. Each code lets in one phone, once.'
export const letMeIn = 'Let me in'

export const oneMoment = 'One moment.'
export const stillTrying = 'Can’t reach Clover. Still trying.'

export const bothShow = 'Both phones show the same two words.'
export const letIn = (name: string) => `Open Clover on a phone that’s in, and let ${name} in.`
export const stopAsking = 'Stop asking'

// What came in the way: the words, what to do about it, and the button
export const stops: Record<Stop, [title: string, more: string, button: string]> = {
  refused: ['Not this time.', 'Someone on another phone said no.', 'Ask again'],
  nobody: ['Nobody answered.', 'Open Clover on a phone that’s in, then ask again.', 'Ask again'],
  wait: ['Too many tries.', '', ''],
  full: ['No room for one more.', 'All 16 places for phones are taken. A parent can take an old one off in Settings, under People and phones.', 'Try again'],
  away: ['Can’t reach Clover.', 'Is this phone on your home Wi-Fi?', 'Try again'],
}
export const waitFor = (seconds: number) => `Try again in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}.`

export const offClover = 'This phone isn’t on Clover anymore.'
export const over = 'Your time with Clover is over. Thank you.'
export const stillHolds = (count: number) => (count === 1 ? 'One entry on it never reached Clover. It goes there once this phone is back.' : `${count} entries on it never reached Clover. They go there once this phone is back.`)
export const saveCopy = 'Save a copy'

export const lookingAfter = (name: string) => `Hello. This Clover looks after ${them(name)}.`
export const someoneElse = 'Someone else'

// ---- On a parent's phone ----

export const letSomeoneIn = 'Let someone in'
export const onTheirPhone = (either: boolean) => `Open ${either ? 'one of these' : 'this'} on their phone and tap “Ask to join”. You’ll see it here.${either ? ' Under the other one, it would have to join again.' : ''}`
export const orAddress = (address: string) => `or ${address}`
export const helperNeeds = 'Make a code for a helper'

export const wantsIn = (name: string) => `${name} wants to join`
export const theseWords = 'Let them in if their phone shows the same two words.'
export const letThemIn = (name: string) => `Let ${name} in`
export const dont = 'Don’t'
export const dontLet = 'Don’t let them in'
export const notThem = (name: string) => `It’s not ${name}`
export const whoIsIt = 'Who is it?'
export const thatsYou = 'Another phone of yours'
export const anotherParent = 'Another parent'
export const parentCan = 'Sees and logs everything, as you do'
export const aHelper = 'A helper'
export const helperCan = 'Logs only what you choose'
export const isIn = (name: string) => `${name} is in`

export const canLog = 'They can log'
export const mayWords: Record<May, string> = { feeds: 'Feeds', diapers: 'Diapers', sleep: 'Sleep', medicine: 'Medicine', baths: 'Baths and tummy time', notes: 'Notes', lights: 'The lights' }
export const helperSees = 'They see the room, who to call, and the last feed, diaper, sleep and medicine. Your notes and letters stay yours.'
export const howLong = 'For'
export const lengths: Record<Length, string> = { day: 'Today', week: 'A week', open: 'Until we remove them' }
export const makeCode = 'Make the code'
export const codeFor = (name: string) => `${name}’s code`
export const howToUse = (name: string, address: string) => `Scan this with ${name}’s phone, or open ${address} there and type the code. It lets in one phone, once, within a week.`
export const leadsTo = (address: string) => `QR code for ${address}`
export const done = 'Done'

export const gaveUp = 'That phone isn’t waiting anymore.'
export const noRoom = 'All 16 places for phones are taken. Take off one that nobody uses, and there’s room again.'
export const noAnswer = 'Can’t reach Clover. Try again in a moment.'

// ---- They're here ----

export const helloName = (name: string) => (name ? `Hello, ${name}` : 'Hello')
export const theirDay = { today: 'today', yesterday: 'yesterday' }
export const born = 'born'
export const due = 'due'
export const whatDay = 'what day'
export const at = 'at'
export const whatTime = 'what time'
export const weightIn = { lb: 'Weight in pounds', oz: 'and ounces', kg: 'Weight in kilograms' }
export const lengthIn = { in: 'Length in inches', cm: 'Length in centimeters' }
export const dayIsEnough = 'The day is enough. The rest can wait.'
export const toCome = 'That’s still to come.'
export const cantRead = 'Clover can’t read that weight or length.'
