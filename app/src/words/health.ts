// Everything Clover says about health, and every number to call. Each text comes from the official pages beside it, was
// read there on the day it says, and claims no more than they do. Where two pages differ, the more careful one counts.
// To change a text, open its page, and write down the new day. The design marks them all [REVIEW]: a pediatrician reads
// each one before a release.
//
// A family in the UK reads the NHS, in the UK's own words. Everyone else reads the American Academy of Pediatrics, and
// outside the US without American numbers.
import type { Child, WayToFeed } from '../core/index.ts'
import { ageAt, fullDate, type Local } from './time.ts'

type Country = string | null // As the family has it, and null until they've said

export interface Source {
  country: string // Two letters. Empty when it's for every country.
  by: string
  page: string
  url: string
  checked: string // YYYY-MM-DD
}

// A number to call, or a page that has one
export interface Line {
  name: string
  number?: string
  url?: string
  note?: string
  from: Source
}

export interface Told {
  lead: string // Read first, and largest
  then?: string // What to do about the signs, where the lead only names them
  signs?: readonly string[] // Right below it, a line for each
  lines: readonly string[]
  calls: readonly Line[] // Beside the family's own doctor
  from: readonly Source[]
}

// ---- The pages ----

const site = (country: string, by: string, root: string) => (page: string, path: string, checked: string): Source => ({ country, by, page, url: root + path, checked })
const aap = site('US', 'the American Academy of Pediatrics', 'https://www.healthychildren.org/English/')
const checker = (about: string, symptom: string, checked: string) => aap(`Symptom checker: ${about}`, `tips-tools/Symptom-Checker/Pages/symptomviewer.aspx?symptom=${symptom}`, checked)
const nhs = site('GB', 'the NHS', 'https://www.nhs.uk/')

const us = {
  fever: checker('Fever (0-12 Months)', 'Fever+(0-12+Months)', '2026-12-24'),
  feverBaby: aap('Fever and Your Baby', 'health-issues/conditions/fever/Pages/Fever-and-Your-Baby.aspx', '2026-12-23'),
  feverCall: aap('Fever: When to Call the Pediatrician', 'health-issues/conditions/fever/Pages/When-to-Call-the-Pediatrician.aspx', '2026-12-23'),
  newborn: checker('Newborn Illness', 'Newborn+Illness+-+How+to+Recognize', '2026-12-24'),
  poison: site('US', 'Poison Control', 'https://www.poison.org/')('Need immediate assistance?', 'need-immediate-assistance', '2026-12-23'),
  poop: aap('The Many Colors of Baby Poop', 'ages-stages/baby/Pages/The-Many-Colors-of-Poop.aspx', '2026-12-23'),
  poopColour: checker('Stools - Unusual Color', 'Stools+-+Unusual+Color', '2026-12-23'),
  poopBlood: checker('Stools - Blood In', 'Stools+-+Blood+In', '2026-12-23'),
  dehydration: aap('Signs of Dehydration in Infants & Children', 'health-issues/injuries-emergencies/Pages/dehydration.aspx', '2026-12-24'),
  allergy: aap('Anaphylaxis in Infants & Children', 'health-issues/injuries-emergencies/Pages/Anaphylaxis.aspx', '2026-12-23'),
  safeSleep: aap('How to Keep Your Sleeping Baby Safe', 'ages-stages/baby/sleep/Pages/a-parents-guide-to-safe-sleep.aspx', '2026-12-24'),
  sleepPolicy: site('US', 'the American Academy of Pediatrics', 'https://doi.org/')('Sleep-Related Infant Deaths: Updated 2022 Recommendations', '10.1542/peds.2022-057990', '2026-12-23'),
  calming: aap('How to Calm a Fussy Baby', 'ages-stages/baby/crying-colic/Pages/Calming-A-Fussy-Baby.aspx', '2026-12-23'),
  mood: aap('Depression During & After Pregnancy', 'ages-stages/prenatal/delivery-beyond/Pages/understanding-motherhood-and-mood-baby-blues-and-beyond.aspx', '2026-12-23'),
  enoughMilk: aap('How to Tell if Your Breastfed Baby is Getting Enough Milk', 'ages-stages/baby/breastfeeding/Pages/How-to-Tell-if-Baby-is-Getting-Enough-Milk.aspx', '2026-12-23'),
  milkWarnings: aap('Warning Signs of Breastfeeding Problems', 'ages-stages/baby/breastfeeding/Pages/Warning-Signs-of-Breastfeeding-Problems.aspx', '2026-12-23'),
  milkQuestions: checker('Breast-Feeding Questions', 'Breast-Feeding+Questions', '2026-12-23'),
  howMuch: aap('How Often and How Much Should Your Baby Eat?', 'ages-stages/baby/feeding-nutrition/Pages/how-often-and-how-much-should-your-baby-eat.aspx', '2026-12-23'),
  firstDiapers: aap('Baby’s First Days: Bowel Movements & Urination', 'ages-stages/baby/Pages/babys-first-days-bowel-movements-and-urination.aspx', '2026-12-23'),
  firstWeek: aap('Your Newborn’s First Week', 'ages-stages/prenatal/delivery-beyond/Pages/Bringing-Baby-Home.aspx', '2026-12-23'),
  jaundice: aap('Jaundice in Newborns', 'ages-stages/baby/Pages/jaundice.aspx', '2026-12-23'),
  jaundiced: checker('Jaundiced Newborn', 'Jaundiced+Newborn', '2026-12-23'),
  cord: aap('Umbilical Cord Care in Newborns', 'ages-stages/baby/bathing-skin-care/Pages/Umbilical-Cord-Care.aspx', '2026-12-23'),
  depression: site('US', 'the Office on Women’s Health', 'https://womenshealth.gov/')('Postpartum depression', 'mental-health/mental-health-conditions/postpartum-depression', '2026-12-23'),
  psi: site('US', 'Postpartum Support International', 'https://postpartum.net/')('PSI HelpLine', 'get-help/psi-helpline/', '2026-12-23'),
  lifeline: site('US', 'the 988 Lifeline', 'https://988lifeline.org/')('988 Suicide & Crisis Lifeline', '', '2026-12-23'),
}

const uk = {
  urgent: nhs('When to get urgent medical help for babies and children under 5', 'baby/health/when-to-get-urgent-medical-help-for-babies-and-children-under-5/', '2026-12-24'),
  fever: nhs('High temperature (fever) in children', 'symptoms/fever-in-children/', '2026-12-23'),
  menB: nhs('MenB vaccine for children', 'vaccinations/menb-vaccine-for-children/', '2026-12-23'),
  paracetamol: nhs('Paracetamol for children', 'medicines/paracetamol-for-children/', '2026-12-23'),
  poisoning: nhs('Poisoning', 'conditions/poisoning/', '2026-12-23'),
  nappies: nhs('How to change your baby’s nappy', 'baby/caring-for-a-newborn/how-to-change-your-babys-nappy/', '2026-12-23'),
  blood: nhs('Bleeding from the bottom', 'symptoms/bleeding-from-the-bottom-rectal-bleeding/', '2026-12-23'),
  jaundice: nhs('Jaundice in babies', 'conditions/jaundice-in-babies/', '2026-12-23'),
  allergy: nhs('Anaphylaxis', 'conditions/anaphylaxis/', '2026-12-23'),
  safeSleep: nhs('Sudden infant death syndrome (SIDS)', 'baby/caring-for-a-newborn/sudden-infant-death-syndrome-sids/', '2026-12-23'),
  crying: nhs('Soothing a crying baby', 'baby/caring-for-a-newborn/soothing-a-crying-baby/', '2026-12-23'),
  weight: nhs('Your baby’s weight and height', 'baby/babys-development/height-weight-and-reviews/baby-height-and-weight/', '2026-12-23'),
  enoughMilk: nhs('Is my baby getting enough milk?', 'baby/breastfeeding-and-bottle-feeding/breastfeeding-problems/enough-milk/', '2026-12-23'),
  firstFeeds: nhs('Breastfeeding: the first few days', 'baby/breastfeeding-and-bottle-feeding/breastfeeding/the-first-few-days/', '2026-12-23'),
  bottles: nhs('Bottle feeding advice', 'baby/breastfeeding-and-bottle-feeding/bottle-feeding/advice/', '2026-12-23'),
  newborn: nhs('Getting to know your newborn', 'pregnancy/labour-and-birth/getting-to-know-your-newborn/', '2026-12-23'),
  bloodSpot: nhs('Newborn blood spot test', 'baby/newborn-screening/blood-spot-test/', '2026-12-23'),
  mood: nhs('Postnatal depression', 'mental-health/conditions/postnatal-depression/', '2026-12-23'),
  urgentMind: nhs('Where to get urgent help for mental health', 'nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health/', '2026-12-23'),
  postnatal: site('GB', 'NICE', 'https://www.nice.org.uk/')('Postnatal care (NG194)', 'guidance/ng194/chapter/Recommendations', '2026-12-23'),
  outOfHours: site('GB', 'nidirect', 'https://www.nidirect.gov.uk/')('GP out of hours service', 'articles/gp-out-hours-service', '2026-12-23'),
  samaritans: site('GB', 'Samaritans', 'https://www.samaritans.org/')('Contact Us', 'how-we-can-help/contact-samaritan/', '2026-12-23'),
}

const everywhere = {
  helplines: site('', 'the International Association for Suicide Prevention', 'https://www.iasp.info/')('Crisis Centres & Helplines', 'crisis-centres-helplines/', '2026-12-23'),
}

// ---- Numbers ----

const emergencyUs: Line = { name: 'Call 911', number: '911', from: us.fever }
const poisonHelp: Line = { name: 'Poison Help', number: '1-800-222-1222', note: 'Free, 24/7', from: us.poison }
const emergencyUk: Line = { name: 'Call 999', number: '999', from: uk.urgent }
// The same country code, but NHS 111 doesn't answer in Northern Ireland.
const nhs111: Line = { name: 'Call 111', number: '111', note: 'In Northern Ireland, your GP out of hours', from: uk.outOfHours }

// For a parent, the one who's most likely to understand first
export function helplines(country: Country): readonly Line[] {
  if (country === 'US') {
    return [
      { name: 'National Maternal Mental Health Hotline', number: '1-833-852-6262', note: 'Call or text, free, 24/7', from: us.depression },
      { name: '988 Suicide & Crisis Lifeline', number: '988', note: 'Call or text, free, 24/7', from: us.lifeline },
      { name: 'Postpartum Support International', number: '1-800-944-4773', note: 'Call, or text “Help”, 8 am to 11\u00a0pm\u00a0Eastern', from: us.psi },
    ]
  }
  if (country === 'GB') {
    return [
      { name: 'Samaritans', number: '116 123', note: 'Free, 24/7', from: uk.samaritans },
      { name: 'Cry-sis', number: '0800 448 0737', note: 'For crying babies, free, 9 am to 10 pm', from: uk.crying },
      { name: 'NHS 111', number: '111', note: 'Free, 24/7. Choose the mental health option.', from: uk.urgentMind },
    ]
  }
  return [{ name: 'Find a helpline in your country', url: 'https://findahelpline.com', note: 'findahelpline.com', from: everywhere.helplines }]
}

const emergency = (country: Country) => (country === 'US' ? 'call 911' : country === 'GB' ? 'call 999 or go to A&E' : 'call your emergency number')

// A number never stands alone at the start of a line.
const tie = (words: string) => words.replace(/ (?=°)|(?<=\bcall|\d to|\d and) (?=\d)|(?<=\d) (?=[a-z])/g, '\u00a0')
const told = (lead: string, from: readonly Source[], lines: readonly string[] = [], calls: readonly Line[] = []): Told => ({ lead: tie(lead), lines: lines.map(tie), calls, from })
const who = (name: string) => name || 'your baby'

// ---- Temperature ----

const DAY = 86400

// Which card, in whole months. A baby born early is as young as the later of the two dates says, and one whose birthday
// nobody noted is as young as can be. The day they turn three months still counts: "3 months or younger".
export function cardMonths(child: Pick<Child, 'born' | 'due'> | undefined, utc: number, local: Local): number {
  if (!child?.born) return 0
  return Math.max(0, ageAt(child.due && child.due > child.born ? child.due : child.born, utc - DAY, local).months)
}

// It depends on the age, and never on a number anybody typed. The scale that comes first is the one on their thermometer.
export function temperatureCard(country: Country, months: number, name: string, scale: 'C' | 'F'): Told {
  const reading = (f: string, c: string) => (scale === 'F' ? `${f} °F (${c} °C)` : country === 'GB' ? `${c} °C` : `${c} °C (${f} °F)`)
  const baby = who(name)
  if (country === 'US') {
    const under = (when: string) => `Also call the doctor ${when} at ${reading('99', '37.2')} or higher under the arm.`
    const verySick = `Call the doctor right away over ${reading('104', '40')}, or if ${baby} looks or acts very sick.`
    if (months < 3) {
      return told(`${reading('100.4', '38')} or higher: call the doctor right away, day or night.`, [us.feverBaby, us.fever, us.newborn], [
        under('right away'),
        `Also call the doctor right away for a reading under ${reading('96.8', '36')} that doesn’t go up with warming.`,
        feverFirst(baby),
        `If how ${baby} looks or acts isn’t normal, call now, whatever the reading.`,
      ])
    }
    if (months < 6) return told(`${reading('100.4', '38')} or higher: call the doctor within 24 hours.`, [us.fever], [under('within 24 hours'), verySick])
    return told(`${reading('103', '39.4')} or higher: call the doctor.`, [us.feverBaby, us.feverCall, us.fever], [
      `Also call the doctor for a fever that lasts more than ${months < 24 ? '24 hours' : '3 days'}. A fever is ${reading('100.4', '38')} or higher, or ${reading('99', '37.2')} under the arm.`,
      verySick,
    ])
  }
  if (country === 'GB') {
    const calls = [emergencyUk, nhs111]
    const low = `or if ${baby} feels cold or shivery`
    const again = 'Check a low reading twice more within 10 minutes to make sure.'
    const instinct = 'Trust your instincts. If you think something’s seriously wrong, get help now, whatever the reading.'
    if (months < 3) {
      return told(`${reading('100.4', '38')} or higher: call 999 or go to A&E.`, [uk.urgent, uk.menB, uk.fever], [
        `Also call 999 or go to A&E under ${reading('96.8', '36')}, ${low}. ${again}`,
        `In the 2 days after the MenB vaccine, a high temperature is common. For ${reading('100.4', '38')} or higher then, ask for an urgent GP appointment or call 111.`,
        feverFirstUk,
        instinct,
      ], calls)
    }
    if (months < 6) {
      return told(`${reading('102.2', '39')} or higher: call 999 or go to A&E.`, [uk.urgent, uk.menB, uk.fever], [
        `Also call 999 or go to A&E under ${reading('96.8', '36')}, ${low}. ${again}`,
        'In the 2 days after a vaccine, ask for an urgent GP appointment or call 111 instead.',
        `${reading('100.4', '38')} or higher for 5 days or more: call 111.`,
        instinct,
      ], calls)
    }
    return told(`${reading('100.4', '38')} or higher for 5 days or more: call 111.`, [uk.fever, uk.urgent], [
      `Under ${reading('96.8', '36')}, ${low}: call 999 or go to A&E. ${again}`,
      instinct,
    ], calls)
  }
  const anyone = 'Call the doctor for any temperature that worries you.'
  return told(anyone, [], country ? ['Health information isn’t available for your country.'] : [])
}

// ---- When to call the doctor ----

// The page that has everything in one place, by what there is to do. Each line is a sign, and one is enough.
// A temperature, a diaper and its colours have cards of their own.
export const emergencySigns = (country: Country): readonly Told[] =>
  country === 'GB' ? [
    told('Call 999 or go to A&E for any of these:', [uk.urgent], [
      'Can’t be woken up, is difficult to wake, or has fainted',
      'Breathing very fast, or with difficulty',
      'Blue, grey, pale or blotchy skin, lips or tongue',
      'Cold or damp skin',
      'A rash that doesn’t fade when you press it',
      'Swollen lips, tongue or throat, with difficulty swallowing or talking',
      'A weak, high-pitched or continuous cry',
      'A seizure',
    ], [emergencyUk]),
    told('If you’re worried about any symptom, or don’t know what to do: call 111.', [uk.urgent], [], [nhs111]),
  ] : [
    told(`${country === 'US' ? 'Call 911' : 'Call your emergency number'} for any of these:`, [us.newborn, us.fever], [
      'Can’t be woken up, isn’t moving, or is very weak',
      'Struggles for each breath, or can barely cry',
      'Moans or grunts with each breath',
      'Bluish or gray lips, tongue or face',
      'Purple or blood-colored spots or dots on the skin',
      'Anything else you think is life-threatening',
    ], country === 'US' ? [emergencyUs] : []),
  ]

// The AAP has these for a newborn, up to 12 weeks. The NHS has one list for every age.
export const newbornSigns = (country: Country, months: number): readonly Told[] =>
  country === 'GB' || months >= 3 ? [] : [
    told(`Go to ${country === 'US' ? 'the ER' : 'a hospital’s emergency department'} for any of these:`, [us.newborn], [
      'Green vomit',
      'Floppy, or moves less than usual',
      'Sucks weakly, or can’t suck for long',
      'A weak or strange cry',
    ]),
    told('Call the doctor right away for any of these:', [us.newborn], [
      'Has to be woken for feeds, or can’t finish them',
      'Sweats during feeds',
      'Sleeps more than normal',
      'Pale, bluish or gray arms or legs',
      'The soft spot on top of the head looks swollen',
      'Any sign of illness, such as coughing, vomiting or diarrhea',
    ]),
  ]

// ---- Medicine ----

// The temperature card has it at this age. Beside medicines it's always there, whatever was typed.
const feverFirst = (baby: string) => `Don’t give fever medicine before a doctor has seen ${baby}.`
const feverFirstUk = 'No paracetamol under 2 months, and no ibuprofen under 3 months, unless a doctor or nurse has told you to.'
export const feverTitle = 'Fever medicine under 3 months'
export function feverMedicine(country: Country, months: number, name: string): Told | undefined {
  if (months >= 3) return undefined
  if (country === 'US') return told('', [us.fever], [feverFirst(who(name))])
  if (country === 'GB') return told('', [uk.fever], [feverFirstUk])
  return undefined
}

export const medicineTrouble = 'Gave too much, or the wrong medicine?'

export function medicineFoot(country: Country, name: string): Told {
  const baby = who(name)
  if (country === 'US') {
    return told('Call Poison Help right away.', [us.poison], [`If ${baby} collapses, has a seizure, has trouble breathing or can’t be woken up, call 911.`], [poisonHelp, emergencyUs])
  }
  if (country === 'GB') {
    return told(`If ${baby} may have swallowed something harmful, call 999 or go to A&E.`, [uk.poisoning, uk.paracetamol], [
      'If you’re not sure it’s harmful, or it was more than the packet says, call 111.',
      'Don’t try to make them sick.',
    ], [emergencyUk, nhs111])
  }
  return told('Call the doctor, your poison center or your emergency number right away.', [])
}

// ---- Diapers and food ----

// Beside every diaper, whatever was logged
export const diaperCard = (country: Country): Told =>
  country === 'GB'
    ? told('If there’s been no pee in the past 12 hours, call 999 or go to A&E', [uk.urgent], [], [emergencyUk])
    : {
        ...told('Signs of dehydration', [us.dehydration, us.fever]),
        then: 'Call the doctor now if you see one of these:',
        signs: ['No pee for more than 8 hours', 'Dark pee', 'A very dry mouth', 'No tears when crying'],
      }

// Beside the colours, whichever one was picked. `worthACall` opens the rest of it.
export const worthACall: ReadonlySet<string> = new Set(['white', 'grey', 'red', 'black'])
export const coloursWorthACall = (country: Country): Told =>
  country === 'GB'
    ? {
        ...told('When to get medical advice', [uk.jaundice, uk.blood, uk.nappies], ['The first poos after birth are sticky and greenish-black. Those are expected.'], [nhs111, emergencyUk]),
        signs: [
          'Pale or creamy poo: ask for an urgent GP or midwife appointment, or call 111. Keep a sample.',
          'Dark red or black poo: ask for an urgent GP appointment, or call 111. Any other blood: see a GP.',
          'A lot of blood: call 999 or go to A&E.',
        ],
      }
    : {
        ...told('When to call the doctor', [us.poop, us.poopColour, us.poopBlood], ['The first poops after birth are black and sticky. Those are expected.']),
        signs: [
          'White or light gray poop: as soon as you can',
          `Red poop, or black like tar: now. With a lot of blood, ${country === 'US' ? 'go to the ER' : emergency(country)}.`,
        ],
      }

// Beside a reaction to food, whatever is typed
export const reaction = (country: Country): Told =>
  country === 'US' ? told('Trouble breathing or swallowing, swollen lips or tongue, or unusual sleepiness: call 911.', [us.allergy], [], [emergencyUs])
  : country === 'GB' ? told('Trouble breathing, swollen lips, mouth, throat or tongue, or limp and floppy: call 999.', [uk.allergy], [], [emergencyUk])
  : told('Trouble breathing or swallowing, swollen lips or tongue, limp, or unusually sleepy: call your emergency number.', [us.allergy, uk.allergy])

// ---- Sleep ----

// What the family's own "How we do sleep" starts from
export const sleepCard = (country: Country): Told =>
  country === 'GB'
    ? told('On their back, in their own cot or Moses basket, on a firm, flat mattress, with nothing that could cover their face.', [uk.safeSleep])
    : told('On their back, in their own crib or bassinet, on a firm, flat mattress.', [us.safeSleep], ['Nothing else in it besides a fitted sheet: no blankets, pillows, toys or bumper pads.'])

// Once a night, during a breastfeed. The NHS doesn't rank the bed, so its line doesn't either.
export const sleepyFeed = (country: Country, name: string): Told =>
  country === 'GB'
    ? told(`Never fall asleep with ${who(name)} on a sofa or armchair. Their own cot is safest.`, [uk.safeSleep])
    : told('Bed is less risky than the couch or armchair, and the crib is safest.', [us.sleepPolicy, us.safeSleep])

// In the room, where a number on the wall could look like the baby's own
export const feelForWarmth = (names: readonly string[]): Told =>
  told(`To check whether ${names.filter(Boolean).join(' or ') || 'the baby'} is too warm, feel their chest or the back of their neck.`, [uk.safeSleep])

// ---- This is hard right now ----

export interface Hard {
  steps: readonly string[] // One after the other, and nothing else on the page is larger
  after: readonly string[]
  danger: string
  from: readonly Source[]
}
// With two babies, whoever is alone with them can't leave the room before both are down.
export function hardNow(country: Country, name: string, two = false): Hard {
  const [baby, one, them] = two ? ['each baby', 'a baby', 'them'] : [who(name), who(name), who(name)]
  const emergencies = country === 'US' ? '988 or 911' : 'your emergency number'
  if (country === 'GB') {
    return {
      steps: [`Put ${baby} down in their cot, on their back.`, 'Close the door, and go into another room.', 'Take 10 minutes. Then go back.'],
      after: ['This happens to a lot of parents. Ask for help.', 'However hard it gets, never shake a baby.'],
      danger: tie(`If you can’t keep yourself or ${one} safe, call 999 or go to A&E.`),
      from: [uk.crying, uk.safeSleep, uk.urgentMind],
    }
  }
  return {
    steps: [`Put ${baby} down on their back in ${two ? 'their own' : 'the'} crib, with nothing else in it.`, 'Leave the room.', 'Take 10 or 15 minutes.'],
    after: ['It’s normal to feel upset, frustrated or even angry.', `If you’re still upset, check on ${them}, then take another break.`, 'However hard it gets, never shake a baby.'],
    danger: tie(`If you might hurt yourself or ${one}, call ${emergencies} now.`),
    from: country === 'US' ? [us.calming, us.mood, us.lifeline] : [us.calming, us.mood],
  }
}

// ---- The first two weeks ----

export const earlyWeight = (country: Country): Told =>
  country === 'GB'
    ? told('Babies often lose some weight at first. Your midwife or health visitor will tell you how it’s going.', [uk.weight])
    : told('Babies often lose some weight at first. Your doctor will tell you how it’s going.', [us.enoughMilk])

type About = 'milk' | 'diapers' | 'weight' | 'skin' | 'cord' | 'test' | 'you'
interface Fact {
  days: readonly [number, number] // After the day of birth, both counted
  about: About
  way?: 'breast' | 'bottle' // Only for a family that feeds like this
  words: string
  from: readonly Source[]
}

const factsUs = (baby: string): readonly Fact[] => [
  { days: [0, 1], about: 'milk', way: 'breast', words: 'At the breast, about a teaspoon at each feed on the first day. Small and often: 8 to 12 feeds in 24 hours.', from: [us.jaundice, us.enoughMilk] },
  { days: [2, 4], about: 'milk', way: 'breast', words: 'Breast milk comes in over these days. Keep offering, 8 to 12 times in 24 hours.', from: [us.milkQuestions, us.enoughMilk] },
  { days: [5, 6], about: 'milk', way: 'breast', words: `If your milk hasn’t come in after 5 days, have ${baby} weighed right away. Otherwise it’s 8 to 12 feeds in 24 hours.`, from: [us.milkWarnings, us.enoughMilk] },
  { days: [7, 14], about: 'milk', way: 'breast', words: 'At the breast, 8 to 12 feeds in 24 hours.', from: [us.enoughMilk] },
  { days: [0, 1], about: 'milk', way: 'bottle', words: 'From a bottle, about half an ounce (15 ml) at each feed, every 2 to 3 hours.', from: [us.howMuch] },
  { days: [2, 14], about: 'milk', way: 'bottle', words: 'From a bottle, usually 1 to 2 ounces (30 to 60 ml) at each feed, every 2 to 3 hours.', from: [us.howMuch] },
  { days: [7, 14], about: 'milk', way: 'bottle', words: 'By the end of the first month, most babies take at least 3 or 4 ounces (90 to 120 ml) at a feed.', from: [us.howMuch] },
  { days: [0, 14], about: 'milk', way: 'breast', words: `If ${baby} sleeps longer than 4 hours at night, wake them for a feed.`, from: [us.milkWarnings] },
  { days: [0, 1], about: 'diapers', words: 'Two or three wet diapers a day, and one or two black, sticky poops.', from: [us.howMuch, us.enoughMilk] },
  { days: [2, 3], about: 'diapers', words: 'Two or three wet diapers a day. The poop turns from black to green and yellow, at least twice a day.', from: [us.howMuch, us.enoughMilk] },
  { days: [4, 4], about: 'diapers', words: 'The poop is turning yellow and loose. From now on there are more wet diapers: at least 5 or 6 a day.', from: [us.howMuch, us.enoughMilk] },
  { days: [5, 14], about: 'diapers', way: 'breast', words: 'With breast milk, 6 or more wet diapers a day by 5 to 7 days, and at least 3 or 4 yellow, loose poops.', from: [us.enoughMilk] },
  { days: [5, 14], about: 'diapers', way: 'bottle', words: 'With formula, at least 5 or 6 wet diapers a day.', from: [us.howMuch] },
  { days: [0, 6], about: 'diapers', words: 'A pink or brick-red stain is usually very concentrated pee. If you see one, call the doctor within 24 hours.', from: [us.firstDiapers, us.newborn] },
  { days: [0, 6], about: 'weight', words: earlyWeight('US').lead, from: [us.enoughMilk] },
  { days: [12, 14], about: 'weight', words: `If ${baby} is still under their birth weight at 2 weeks, talk to the doctor.`, from: [us.milkWarnings] },
  { days: [0, 0], about: 'skin', words: 'Yellow skin or eyes in the first 24 hours: call the doctor right away.', from: [us.jaundiced, us.jaundice] },
  { days: [1, 7], about: 'skin', words: 'Yellow skin or eyes are common now, most of all on days 4 and 5. Call the doctor right away if you see it.', from: [us.firstWeek, us.jaundiced] },
  { days: [8, 14], about: 'skin', words: 'If yellow skin gets deeper, comes back, or isn’t gone after 14 days, call the doctor.', from: [us.jaundiced] },
  { days: [3, 14], about: 'cord', words: 'The stump dries and falls off by 3 weeks. Keep it clean and dry. If it bleeds more than a few drops, call the doctor right away.', from: [us.cord] },
  { days: [0, 4], about: 'test', words: 'Within 48 hours of leaving the hospital.', from: [us.enoughMilk] },
  { days: [2, 14], about: 'you', words: 'Mood swings are very common in the first 2 weeks. If they don’t pass, or feel like too much, call your own doctor.', from: [us.mood] },
]

const factsUk = (baby: string): readonly Fact[] => [
  { days: [0, 1], about: 'milk', way: 'breast', words: 'At the breast, about a teaspoon at each feed, perhaps every hour to begin with.', from: [uk.firstFeeds] },
  { days: [2, 4], about: 'milk', way: 'breast', words: 'Your milk comes in about 2 to 4 days after the birth, and your breasts feel fuller.', from: [uk.firstFeeds] },
  { days: [0, 14], about: 'milk', way: 'breast', words: 'As a very rough guide, 8 to 12 feeds or more in 24 hours.', from: [uk.firstFeeds] },
  { days: [0, 14], about: 'milk', way: 'bottle', words: `From a bottle, follow ${baby}’s lead. Some babies want to feed more often than others.`, from: [uk.bottles] },
  { days: [0, 1], about: 'diapers', words: 'Only 2 or 3 wet nappies in the first 48 hours. The first poo is sticky and greenish-black.', from: [uk.enoughMilk, uk.nappies] },
  { days: [0, 1], about: 'diapers', words: 'No poo within 24 hours of the birth: call your midwife.', from: [uk.postnatal] },
  { days: [2, 3], about: 'diapers', words: 'The poo changes to yellow after a few days.', from: [uk.nappies] },
  { days: [4, 4], about: 'diapers', way: 'breast', words: 'With breast milk, at least 2 soft, yellow poos a day from now on, and more wet nappies.', from: [uk.enoughMilk] },
  { days: [5, 14], about: 'diapers', way: 'breast', words: 'With breast milk, at least 6 heavy, wet nappies in 24 hours, and at least 2 soft, yellow poos.', from: [uk.enoughMilk] },
  { days: [4, 14], about: 'diapers', way: 'bottle', words: 'With formula, plenty of wet and dirty nappies. If there’s no poo for 2 to 3 days, talk to your midwife, health visitor or GP.', from: [uk.bottles] },
  { days: [0, 6], about: 'weight', words: earlyWeight('GB').lead, from: [uk.weight] },
  { days: [7, 14], about: 'weight', words: 'Most babies are back at their birthweight by 3 weeks.', from: [uk.weight] },
  // On day 1, a baby born in the evening is still in their first 24 hours.
  { days: [0, 1], about: 'skin', words: 'Yellow skin or eyes in the first 24 hours: call 999 or go to A&E.', from: [uk.jaundice] },
  { days: [1, 1], about: 'skin', words: 'After that, ask for an urgent GP or midwife appointment, or call 111.', from: [uk.jaundice] },
  { days: [2, 14], about: 'skin', words: 'Yellow skin or eyes are most noticeable around day 3, and usually gone in about 2 weeks. If you see it, ask for an urgent GP or midwife appointment, or call 111.', from: [uk.jaundice] },
  { days: [1, 14], about: 'skin', words: 'If they’re also sleepier than normal or not feeding, call 999 or go to A&E.', from: [uk.jaundice] },
  { days: [3, 14], about: 'cord', words: 'The stump dries and drops off after about a week. Keep it clean and dry. If it bleeds or oozes, tell your midwife, health visitor or GP.', from: [uk.newborn] },
  { days: [3, 6], about: 'test', words: 'It’s normally done when a baby is 5 days old, and sometimes earlier or later.', from: [uk.bloodSpot] },
  { days: [2, 14], about: 'you', words: 'Feeling down, anxious or irritable is very common now, and usually goes within 2 weeks. If it goes on or gets worse, talk to your midwife, GP or health visitor.', from: [uk.mood] },
]

const titles: Record<About, readonly [us: string, uk: string]> = {
  milk: ['Milk', 'Milk'], diapers: ['Diapers', 'Nappies'], weight: ['Weight', 'Weight'], skin: ['Skin', 'Skin'],
  cord: ['Umbilical cord', 'Umbilical cord'], test: ['First checkup', 'Heel prick test'], you: ['Your health', 'Your health'],
}

export interface Expected {
  early?: string // For a baby who came early, before anything else
  parts: readonly { title: string; words: string }[]
  call: Told // Whatever the day
  from: readonly Source[]
}

export const lastFirstDay = 14

interface Baby {
  name: string
  feeds: WayToFeed
  early: boolean // Three weeks or more
}

// `day` counts from the day of birth, which is 0, as the NHS does.
export function whatToExpect(country: Country, day: number, { name, feeds, early }: Baby): Expected {
  const inUk = country === 'GB'
  const baby = who(name)
  const fits = ({ days: [from, to], way, about }: Fact) =>
    day >= from && day <= to && (!way || feeds === way || feeds === 'both' || feeds === 'see') && (about !== 'test' || inUk || country === 'US')
  const facts = (inUk ? factsUk : factsUs)(baby).filter(fits)
  const call = inUk
    ? told('If you’re worried or not sure, call your midwife or 111, day or night.', [uk.newborn, uk.urgent], [
      'Call 999 or go to A&E for 38 °C or higher, under 36 °C, trouble breathing or grunting, blue, grey or blotchy skin, a weak or high-pitched cry, no pee in the past 12 hours, or if they’re hard to wake.',
    ], [nhs111, emergencyUk])
    : told(`If how ${baby} looks or acts isn’t normal, call the doctor now, day or night.`, [us.newborn, us.firstWeek], [
      'The same for 100.4 °F (38 °C) or higher, unusually fast breathing, or if they won’t wake for feeds or don’t want to eat.',
      `Can’t be woken, not moving or very weak, grunting with each breath, or bluish lips, tongue or face: ${emergency(country)}.`,
    ], country === 'US' ? [emergencyUs] : [])
  return {
    ...(early ? { early: `This applies to babies born at term. For ${baby}, follow your care team’s advice.` } : {}),
    parts: [...new Set(facts.map((one) => one.about))].map((about) => ({
      title: titles[about][inUk ? 1 : 0], words: tie(facts.filter((one) => one.about === about).map((one) => one.words).join(' ')),
    })),
    call,
    from: [...new Set([...facts.flatMap((one) => one.from), ...call.from])],
  }
}

// ---- Where it's from ----

export function saidBy(from: readonly Source[]): string {
  const all = [...new Set(from.map((one) => one.by.replace(/^the /, '')))]
  return `${all.length > 1 ? 'Sources' : 'Source'}: ${all.join(' and ')}`
}
export const checkedOn = (checked: string, local: Local) => `Checked on ${fullDate(Date.parse(`${checked}T12:00Z`) / 1000, local)}`

// After a year a card says so itself.
export function gettingOld(from: readonly Source[], utc: number, local: Local): string {
  const first = from.map((one) => one.checked).sort()[0]
  return first && ageAt(first, utc, local).months >= 12 ? checkedOn(first, local) : ''
}
