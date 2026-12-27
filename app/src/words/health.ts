// Everything Clover says about health, and every number to call. Each text comes from the official pages beside it, was
// read there on the day it says, and claims no more than they do. Where two pages differ, the more careful one counts.
// To change a text, open its page, and write down the new day. The design marks them all [REVIEW]: a pediatrician reads
// each one before a release.
//
// A family in the UK reads the NHS, in the UK's own words. Everyone else reads the American Academy of Pediatrics, and
// outside the US without American numbers.
import type { Child, WayToFeed } from '../core/index.ts'
import { together } from './children.ts'
import { upper } from './entries.ts'
import { ageAt, fullDate, type Local } from './time.ts'

export type Country = string | null // As the family has it, and null until they've said

export interface Source {
  country: string // Two letters. Empty when it's for every country.
  by: string // As it reads after "Source:", such as "NHS"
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
const aap = site('US', 'American Academy of Pediatrics', 'https://www.healthychildren.org/English/')
const checker = (about: string, symptom: string, checked: string) => aap(`Symptom checker: ${about}`, `tips-tools/Symptom-Checker/Pages/symptomviewer.aspx?symptom=${symptom}`, checked)
const cdc = site('US', 'CDC', 'https://www.cdc.gov/infant-toddler-nutrition/')
const nhs = site('GB', 'NHS', 'https://www.nhs.uk/')

const us = {
  fever: checker('Fever (0-12 Months)', 'Fever+(0-12+Months)', '2026-12-24'),
  feverBaby: aap('Fever and Your Baby', 'health-issues/conditions/fever/Pages/Fever-and-Your-Baby.aspx', '2026-12-24'),
  feverCall: aap('Fever: When to Call the Pediatrician', 'health-issues/conditions/fever/Pages/When-to-Call-the-Pediatrician.aspx', '2026-12-24'),
  newborn: checker('Newborn Illness', 'Newborn+Illness+-+How+to+Recognize', '2026-12-24'),
  poison: site('US', 'Poison Control', 'https://www.poison.org/')('Get help for a poisoning', 'need-immediate-assistance', '2026-12-24'),
  poop: aap('The Many Colors of Baby Poop', 'ages-stages/baby/Pages/The-Many-Colors-of-Poop.aspx', '2026-12-24'),
  poopColour: checker('Stools - Unusual Color', 'Stools+-+Unusual+Color', '2026-12-24'),
  poopBlood: checker('Stools - Blood In', 'Stools+-+Blood+In', '2026-12-24'),
  dehydration: aap('Signs of Dehydration in Infants & Children', 'health-issues/injuries-emergencies/Pages/dehydration.aspx', '2026-12-24'),
  allergy: aap('Anaphylaxis in Infants & Children', 'health-issues/injuries-emergencies/Pages/Anaphylaxis.aspx', '2026-12-24'),
  emergencies: aap('When Your Child Needs Emergency Medical Services', 'health-issues/injuries-emergencies/Pages/When-Your-Child-Needs-Emergency-Medical-Services.aspx', '2026-12-27'),
  safeSleep: aap('How to Keep Your Sleeping Baby Safe', 'ages-stages/baby/sleep/Pages/a-parents-guide-to-safe-sleep.aspx', '2026-12-24'),
  calming: aap('How to Calm a Fussy Baby', 'ages-stages/baby/crying-colic/Pages/Calming-A-Fussy-Baby.aspx', '2026-12-24'),
  mood: aap('Depression During & After Pregnancy', 'ages-stages/prenatal/delivery-beyond/Pages/understanding-motherhood-and-mood-baby-blues-and-beyond.aspx', '2026-12-24'),
  enoughMilk: aap('How to Tell if Your Breastfed Baby is Getting Enough Milk', 'ages-stages/baby/breastfeeding/Pages/How-to-Tell-if-Baby-is-Getting-Enough-Milk.aspx', '2026-12-24'),
  colostrum: aap('Colostrum: Your Baby’s First Meal', 'ages-stages/baby/breastfeeding/Pages/Colostrum-Your-Babys-First-Meal.aspx', '2026-12-24'),
  milkWarnings: aap('Warning Signs of Breastfeeding Problems', 'ages-stages/baby/breastfeeding/Pages/Warning-Signs-of-Breastfeeding-Problems.aspx', '2026-12-24'),
  milkQuestions: checker('Breast-Feeding Questions', 'Breast-Feeding+Questions', '2026-12-24'),
  bottleQuestions: checker('Bottle-Feeding (Formula) Questions', 'Bottle-Feeding+(Formula)+Questions', '2026-12-24'),
  formulaAmount: aap('Amount and Schedule of Baby Formula Feedings', 'ages-stages/baby/formula-feeding/Pages/amount-and-schedule-of-formula-feedings.aspx', '2026-12-24'),
  breastOften: cdc('How Much and How Often to Breastfeed', 'breastfeeding/how-much-and-how-often.html', '2026-12-24'),
  formulaOften: cdc('How Much and How Often to Feed Infant Formula', 'formula-feeding/how-much-and-how-often.html', '2026-12-24'),
  howMuch: aap('How Often and How Much Should Your Baby Eat?', 'ages-stages/baby/feeding-nutrition/Pages/how-often-and-how-much-should-your-baby-eat.aspx', '2026-12-24'),
  firstDiapers: aap('Baby’s First Days: Bowel Movements & Urination', 'ages-stages/baby/Pages/babys-first-days-bowel-movements-and-urination.aspx', '2026-12-24'),
  firstWeek: aap('Your Newborn’s First Week', 'ages-stages/prenatal/delivery-beyond/Pages/Bringing-Baby-Home.aspx', '2026-12-24'),
  conditions: aap('11 Common Conditions in Newborns', 'ages-stages/baby/Pages/Common-Conditions-in-Newborns.aspx', '2026-12-24'),
  movement: aap('Movement Milestones: Birth to 3 Months', 'ages-stages/baby/Pages/Movement-Birth-to-Three-Months.aspx', '2026-12-24'),
  jaundice: aap('Jaundice in Newborns', 'ages-stages/baby/Pages/jaundice.aspx', '2026-12-24'),
  jaundiced: checker('Jaundiced Newborn', 'Jaundiced+Newborn', '2026-12-24'),
  cord: aap('Umbilical Cord Care in Newborns', 'ages-stages/baby/bathing-skin-care/Pages/Umbilical-Cord-Care.aspx', '2026-12-24'),
  depression: site('US', 'Office on Women’s Health', 'https://womenshealth.gov/')('Postpartum depression', 'mental-health/mental-health-conditions/postpartum-depression', '2026-12-24'),
  psi: site('US', 'Postpartum Support International', 'https://postpartum.net/')('PSI HelpLine', 'get-help/psi-helpline/', '2026-12-24'),
  lifeline: site('US', '988 Lifeline', 'https://988lifeline.org/')('988 Suicide & Crisis Lifeline', '', '2026-12-24'),
}

const uk = {
  urgent: nhs('When to get urgent medical help for babies and children under 5', 'baby/health/when-to-get-urgent-medical-help-for-babies-and-children-under-5/', '2026-12-24'),
  fever: nhs('High temperature (fever) in children', 'symptoms/fever-in-children/', '2026-12-24'),
  menB: nhs('MenB vaccine for children', 'vaccinations/menb-vaccine-for-children/', '2026-12-24'),
  paracetamol: nhs('Paracetamol for children', 'medicines/paracetamol-for-children/', '2026-12-24'),
  ibuprofen: nhs('Ibuprofen for children', 'medicines/ibuprofen-for-children/', '2026-12-24'),
  poisoning: nhs('Poisoning', 'conditions/poisoning/', '2026-12-24'),
  nappies: nhs('How to change your baby’s nappy', 'baby/caring-for-a-newborn/how-to-change-your-babys-nappy/', '2026-12-24'),
  blood: nhs('Bleeding from the bottom', 'symptoms/bleeding-from-the-bottom-rectal-bleeding/', '2026-12-24'),
  jaundice: nhs('Jaundice in babies', 'conditions/jaundice-in-babies/', '2026-12-24'),
  allergy: nhs('Anaphylaxis', 'conditions/anaphylaxis/', '2026-12-24'),
  safeSleep: nhs('Sudden infant death syndrome (SIDS)', 'baby/caring-for-a-newborn/sudden-infant-death-syndrome-sids/', '2026-12-24'),
  crying: nhs('Soothing a crying baby', 'baby/caring-for-a-newborn/soothing-a-crying-baby/', '2026-12-24'),
  weight: nhs('Your baby’s weight and height', 'baby/babys-development/height-weight-and-reviews/baby-height-and-weight/', '2026-12-24'),
  enoughMilk: nhs('Breastfeeding: is my baby getting enough milk?', 'baby/breastfeeding-and-bottle-feeding/breastfeeding-problems/enough-milk/', '2026-12-24'),
  firstFeeds: nhs('Breastfeeding: the first few days', 'baby/breastfeeding-and-bottle-feeding/breastfeeding/the-first-few-days/', '2026-12-24'),
  bottles: nhs('Bottle feeding advice', 'baby/breastfeeding-and-bottle-feeding/bottle-feeding/advice/', '2026-12-24'),
  newborn: nhs('Your newborn baby', 'pregnancy/labour-and-birth/getting-to-know-your-newborn/', '2026-12-24'),
  // Local pages of the NHS, for what the pages for everyone don't say about the first days
  rotherham: site('GB', 'NHS', 'https://www.therotherhamft.nhs.uk/')('After you have had your baby (Rotherham)', 'patients-and-visitors/patient-information/after-you-have-had-your-baby', '2026-12-24'),
  cambridge: site('GB', 'NHS', 'https://www.cuh.nhs.uk/')('Going home (Cambridge)', 'rosie-hospital/maternity/going-home/', '2026-12-24'),
  notts: site('GB', 'NHS', 'https://notts.icb.nhs.uk/')('New baby: what’s normal and what’s not (Nottinghamshire)', 'your-services/childrens-health-and-wellbeing/concerned-your-newborn-baby-is-unwell-less-than-3-months/new-baby-whats-normal-and-whats-not/', '2026-12-24'),
  bloodSpot: nhs('Newborn blood spot test', 'baby/newborn-screening/blood-spot-test/', '2026-12-24'),
  mood: nhs('Postnatal depression', 'mental-health/conditions/postnatal-depression/', '2026-12-24'),
  urgentMind: nhs('Where to get urgent help for mental health', 'nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health/', '2026-12-24'),
  postnatal: site('GB', 'NICE', 'https://www.nice.org.uk/')('Postnatal care (NG194)', 'guidance/ng194/chapter/Recommendations', '2026-12-24'),
  outOfHours: site('GB', 'nidirect', 'https://www.nidirect.gov.uk/')('GP out of hours service', 'articles/gp-out-hours-service', '2026-12-24'),
  samaritans: site('GB', 'Samaritans', 'https://www.samaritans.org/')('Contact a Samaritan', 'how-we-can-help/contact-samaritan/', '2026-12-24'),
}

const everywhere = {
  helplines: site('', 'International Association for Suicide Prevention', 'https://www.iasp.info/')('Crisis Centres & Helplines', 'crisis-centres-helplines/', '2026-12-24'),
}

// ---- Numbers ----

const emergencyUs: Line = { name: 'Call 911', number: '911', from: us.fever }
const poisonControl: Line = { name: 'Poison Control', number: '1-800-222-1222', note: 'Free, day and night', from: us.poison }
const emergencyUk: Line = { name: 'Call 999', number: '999', from: uk.urgent }
// The same country code, but NHS 111 doesn't answer in Northern Ireland.
const nhs111: Line = { name: 'Call 111', number: '111', note: 'In Northern Ireland, your GP out of hours', from: uk.outOfHours }

// For a parent, the one who's most likely to understand first
export function helplines(country: Country): readonly Line[] {
  if (country === 'US') {
    return [
      { name: 'National Maternal Mental Health Hotline', number: '1-833-852-6262', note: 'Free, day and night\nCall or text a professional counselor', from: us.depression },
      { name: '988 Suicide & Crisis Lifeline', number: '988', note: 'Free, day and night, for everyone\nCall or text a counselor', from: us.lifeline },
      { name: 'Postpartum Support International', number: '1-800-944-4773', note: 'Leave a message, or text “Help”\nA volunteer calls or texts back,\n8 am to 11 pm Eastern time\nNot for emergencies', from: us.psi },
    ]
  }
  if (country === 'GB') {
    return [
      { name: 'Samaritans', number: '116 123', note: 'Free, day and night\nA volunteer answers', from: uk.samaritans },
      { name: 'Cry-sis', number: '0800 448 0737', note: 'Free, for parents of crying babies\n9 am to 10 pm every day', from: uk.crying },
      { name: 'NHS 111', number: '111', note: 'Choose the mental health option.', from: uk.urgentMind },
    ]
  }
  return [{ name: 'Find a helpline in your country', url: 'https://findahelpline.com', note: 'findahelpline.com', from: everywhere.helplines }]
}

const emergency = (country: Country) => (country === 'US' ? 'call 911' : country === 'GB' ? 'call 999 or go to A&E' : 'call your emergency number')
const emergencyRoom = (country: Country) => (country === 'US' ? 'go to the emergency room' : 'go to a hospital’s emergency department')

// A number never stands alone at the start of a line.
const tie = (words: string) => words.replace(/ (?=°)|(?<=\bcall|\d to|\d and) (?=\d)|(?<=\d) (?=[a-z])/g, '\u00a0')
const told = (lead: string, from: readonly Source[], lines: readonly string[] = [], calls: readonly Line[] = []): Told => ({ lead: tie(lead), lines: lines.map(tie), calls, from })
// The same with signs right below the first sentence
const listed = (one: Told, signs: readonly string[], then?: string): Told => ({ ...one, ...(then ? { then: tie(then) } : {}), signs: signs.map(tie) })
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
    const under = (when: string) => `Also call the doctor ${when} if a temperature taken under the arm is ${reading('99', '37.2')} or higher.`
    const verySick = `Call the doctor right away if the temperature is over ${reading('104', '40')}, or if ${baby} looks or acts very sick.`
    if (months < 3) {
      return told(`${reading('100.4', '38')} or higher: call the doctor right away, day or night.`, [us.feverBaby, us.fever, us.newborn], [
        under('right away'),
        // The AAP means one taken in the bottom. A low one from any other place is as good a reason to call.
        `Also call the doctor right away if the temperature is under ${reading('96.8', '36')} and doesn’t go up after you warm ${baby}. A temperature taken in the bottom (rectal) is the most accurate.`,
        feverFirst(baby),
        `If ${baby} starts to look or act in a way that isn’t normal, call the doctor right away, even if the temperature is normal.`,
      ])
    }
    if (months < 6) return told(`${reading('100.4', '38')} or higher: call the doctor within 24 hours.`, [us.fever], [under('within 24 hours'), verySick])
    return told(`${reading('103', '39.4')} or higher: call the doctor.`, [us.feverBaby, us.feverCall, us.fever], [
      `Also call the doctor if a fever lasts more than ${months < 24 ? '24 hours' : '3 days'}. A fever is a temperature of ${reading('100.4', '38')} or higher, or of ${reading('99', '37.2')} or higher under the arm.`,
      verySick,
    ])
  }
  if (country === 'GB') {
    const calls = [emergencyUk, nhs111]
    const low = `if the temperature is under ${reading('96.8', '36')}, or if ${baby} feels cold to the touch or is shivering. If the temperature is low, check it 2 more times within 10 minutes to make sure.`
    const instinct = `Trust your instincts. If ${baby} is unwell and you think something’s seriously wrong, get medical help straight away, even if the temperature is normal.`
    if (months < 3) {
      return told(`${reading('100.4', '38')} or higher: call 999 or go to A&E.`, [uk.urgent, uk.menB, uk.fever], [
        `In the 2 days after the MenB vaccine, a high temperature is common. For ${reading('100.4', '38')} or higher on those days, ask for an urgent GP appointment or call 111 instead.`,
        `Also call 999 or go to A&E ${low}`,
        feverFirstUk,
        instinct,
      ], calls)
    }
    if (months < 6) {
      return told(`${reading('102.2', '39')} or higher: call 999 or go to A&E.`, [uk.urgent, uk.menB, uk.fever], [
        `If ${baby} had a vaccine in the past 2 days, ask for an urgent GP appointment or call 111 instead.`,
        `Also call 999 or go to A&E ${low}`,
        `${reading('100.4', '38')} or higher for 5 days or more: call 111.`,
        instinct,
      ], calls)
    }
    return told(`${reading('100.4', '38')} or higher for 5 days or more: call 111.`, [uk.fever, uk.urgent], [
      `Call 999 or go to A&E ${low}`,
      instinct,
    ], calls)
  }
  const anyone = 'Call the doctor for any temperature that worries you.'
  return told(anyone, [], country ? ['Health information isn’t available for your country.'] : [])
}

// ---- When to call the doctor ----

// The page that has everything in one place, by what there is to do. Each line is a sign, and one is enough.
// A temperature, a diaper and its colours have cards of their own.
//
// A sign that stands on more than one page has the same words there and the same thing to do, so that nobody reads one
// page against the other. The four that are easy to mix up are about waking: a sleepy newborn may have to be woken for
// feeds, one who used to wake up alone needs a doctor, one who's hard to wake needs a hospital, and one who can't be
// woken an ambulance.
const signsUs = (name: string) => {
  const its = upper(who(name))
  return {
    asleep: `${its} can’t be woken up, isn’t moving, or is very weak`,
    grunts: `${its} makes a new noise with each breath, like moaning or grunting`,
    blue: `${its}’s lips, tongue or face look blue or gray`,
    wakes: `${its} used to wake up to eat, and now has to be woken`,
    eats: `${its} is too tired to eat, or doesn’t want to eat`,
    fast: `${its} breathes unusually fast`,
  }
}
const signsUk = (name: string) => {
  const its = upper(who(name))
  return {
    asleep: `${its} can’t be woken up, is hard to wake up, or has fainted`,
    breath: `${its} is breathing very fast, has difficulty breathing, or makes grunting noises`,
    skin: `${its}’s skin, lips or tongue are blue, grey, pale or blotchy`,
    cry: `${its}’s cry is weak, high-pitched or doesn’t stop`,
    limp: `${its} is limp, floppy, or doesn’t respond like normal`,
  }
}
const whenToWake = 'when the last feed was more than 3 hours ago during the day, or more than 4 hours ago at night'
const worried = (baby: string) => `If ${baby} usually doesn’t wake up for feeds without help, or you’re worried about how much ${baby} sleeps or eats, call the doctor.`

export const emergencySigns = (country: Country, name = ''): readonly Told[] => {
  const baby = who(name)
  const its = upper(baby)
  if (country === 'GB') {
    const { asleep, breath, skin, cry, limp } = signsUk(name)
    return [
      told('Call 999 or go to A&E for any of these:', [uk.urgent, uk.crying], [
        asleep, limp, breath, skin,
        `${its}’s skin feels cold or damp`,
        `${its} has a rash that doesn’t fade when you press it`,
        `${its} has swollen lips, tongue or throat, with difficulty swallowing or talking`,
        cry,
        `${its} is having a seizure (fit)`,
      ], [emergencyUk]),
      told('Call 111 if you’re worried about any symptom, or don’t know what to do.', [uk.urgent], [], [nhs111]),
    ]
  }
  const { asleep, grunts, blue } = signsUs(name)
  return [
    told(`${upper(emergency(country))} for any of these:`, [us.newborn, us.fever, us.emergencies], [
      asleep,
      `${its} has a seizure`,
      `${its} struggles for each breath, or can hardly cry`,
      grunts, blue,
      `${its} has purple or blood-colored spots or dots on the skin`,
      `You think ${baby}’s life is in danger for any other reason`,
    ], country === 'US' ? [emergencyUs] : []),
  ]
}

// The AAP has these for a newborn, up to 12 weeks. The NHS has one list for every age, and more for the first days.
export function newbornSigns(country: Country, months: number, name = '', byTube = false): readonly Told[] {
  const baby = who(name)
  const its = upper(baby)
  if (country === 'GB') {
    return months >= 1 ? [] : [
      listed(told('Ask for an urgent GP or midwife appointment, or call 111, for any of these:', [uk.rotherham, uk.cambridge, uk.jaundice], [
        ...(byTube ? [] : ['In the first few days, some babies may need to be woken for feeds.']),
        `Call 999 or go to A&E if ${baby}’s skin or eyes turned yellow in the first 24 hours after the birth, or if ${baby} is yellow and also sleepier than normal or not feeding.`,
      ]), [
        `${its} is sleepier than usual, or used to wake up for feeds and now has to be woken`,
        `${its} starts to refuse feeds, or is sleepy and isn’t feeding well`,
        `${its}’s skin or eyes look yellow (jaundice)`,
      ]),
    ]
  }
  const { wakes, eats, fast } = signsUs(name)
  return months >= 3 ? [] : [
    listed(told(`${upper(emergencyRoom(country))} for any of these:`, [us.newborn, us.milkQuestions, us.jaundiced, us.movement]), [
      `${its} is hard to wake up`,
      `${its}’s vomit is green`,
      `${its} feels more limp (floppy) or moves less than usual`,
      `${its} sucks weakly, or can’t suck for very long`,
      `${its}’s cry has changed, and sounds weak or strange`,
      `${its}’s skin or eyes are yellow, and ${baby} doesn’t finish feeds`,
    ]),
    listed(told('Call the doctor right away for any of these:', [us.newborn, us.firstWeek, us.conditions, us.firstDiapers, us.milkQuestions, us.breastOften, us.cord], [
      ...(months || byTube ? [] : [`For the signs about feeds, it’s different if ${baby} has never fed well but drinks enough milk, and nothing has changed. In the first month, you may need to wake a newborn for feeds: ${whenToWake}. ${worried(baby)}`]),
    ]), [
      wakes,
      `${its} used to finish feeds, and now can’t`,
      eats,
      `${its} sweats during feeds`,
      `${its} sleeps more than usual, or is rarely awake and alert`,
      fast,
      `${its}’s arms or legs turn pale, blue or gray`,
      `${its}’s skin or eyes turn yellow, or get more yellow`,
      `The soft spot on top of ${baby}’s head (where the skull hasn’t closed yet) looks swollen`,
      `${its}’s belly button bleeds more than a few drops`,
      `${its} has any sign of illness, such as coughing, vomiting or diarrhea (poop suddenly more often and more watery than usual)`,
    ]),
  ]
}

// ---- Medicine ----

// The temperature card has it at this age. Beside medicines it's always there, whatever was typed.
const feverFirst = (baby: string) => `Don’t give ${baby} any fever medicine before a doctor has seen ${baby}.`
const feverFirstUk = 'Don’t give ibuprofen to a baby under 3 months old. Don’t give paracetamol to a baby under 2 months old, unless a doctor or nurse has told you to.'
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
    return told('Call Poison Control right away.', [us.poison], [`Call 911 right away if ${baby} collapses, has a seizure, has trouble breathing or can’t be woken up.`], [poisonControl, emergencyUs])
  }
  if (country === 'GB') {
    return told(`If ${baby} may have swallowed something harmful, call 999 or go to A&E.`, [uk.poisoning, uk.paracetamol, uk.ibuprofen], [
      `If you’re not sure it’s harmful, or you gave ${baby} more paracetamol or ibuprofen than the packet says, call 111.`,
      `Don’t try to make ${baby} sick.`,
    ], [emergencyUk, nhs111])
  }
  return told('Call the doctor, your poison center or your emergency number right away.', [])
}

// ---- Diapers and food ----

// Beside every diaper, whatever was logged. In the first days there are only a few wet ones, so a long time without one says
// less then: the AAP wants a call within 24 hours up to day 4. The NHS has 12 hours for every age, and says beside it how
// few to expect in the first 48.
export function diaperCard(country: Country, name = '', days = Infinity): Told {
  const baby = who(name)
  const its = upper(baby)
  if (country === 'GB') {
    const first = days <= 2
    return told(`Call 999 or go to A&E if ${baby} hasn’t peed in the past 12 hours.`, [uk.urgent, ...(first ? [uk.enoughMilk, uk.notts] : [])], first ? [
      `In the first 48 hours after the birth, only 2 or 3 wet nappies are likely. If you’re worried that ${baby} isn’t peeing enough, call your midwife or 111.`,
    ] : [], first ? [emergencyUk, nhs111] : [emergencyUk])
  }
  const [first, dry] = [days <= 4, `${its} hasn’t peed for more than 8 hours`]
  return listed(told('Signs of too little water in the body (dehydration)', [us.dehydration, us.fever, ...(first ? [us.milkQuestions] : [])]), [
    ...(first ? [] : [dry]),
    `${its}’s pee is dark`,
    `${its}’s mouth is very dry`,
    `${its} cries with fewer tears than usual`,
  ], first
    ? `In the first 4 days after birth, call the doctor within 24 hours if ${baby} hasn’t peed for more than 8 hours. Call right away if you see even one of these:`
    : 'Call the doctor right away if you see even one of these:')
}

// Beside the colours, whichever one was picked. `worthACall` opens the rest of it.
export const worthACall: ReadonlySet<string> = new Set(['white', 'grey', 'red', 'black'])
export const coloursWorthACall = (country: Country): Told =>
  country === 'GB'
    ? listed(told('Poo colour: when to get medical help', [uk.jaundice, uk.blood, uk.nappies], ['The first poos after birth are sticky and greenish-black. That’s normal.'], [nhs111, emergencyUk]), [
      'Pale or creamy poo: ask for an urgent GP or midwife appointment, or call 111. Keep a sample to show them.',
      'Dark red or black poo, or diarrhoea with blood: ask for an urgent GP appointment, or call 111.',
      'Any other blood in the poo: see a GP.',
      'A lot of blood, or bleeding that doesn’t stop: call 999 or go to A&E.',
    ])
    : listed(told('Poop color: when to call the doctor', [us.poop, us.poopColour, us.poopBlood], ['The first poops after birth are black and sticky. That’s normal.']), [
      'White or light gray poop: call the doctor as soon as possible.',
      'Red poop, or black and sticky poop, like tar: call the doctor right away.',
      `A lot of blood in the poop, or blood without any poop: ${country === 'US' ? emergencyRoom(country) : emergency(country)}.`,
    ])

// Beside a reaction to food, whatever is typed
export const reaction = (country: Country): Told =>
  country === 'US' ? told('Call 911 if your baby has trouble breathing or swallowing, has swollen lips or a swollen tongue, or is unusually sleepy.', [us.allergy], [], [emergencyUs])
  : country === 'GB' ? told('Call 999 if your baby has trouble breathing or swallowing, has swollen lips, mouth, throat or tongue, or is limp, floppy or not responding like normal.', [uk.allergy], [], [emergencyUk])
  : told('Call your emergency number if your baby has trouble breathing or swallowing, has swollen lips or a swollen tongue, or is limp or unusually sleepy.', [us.allergy, uk.allergy])

// ---- Sleep ----

// What the family's own "How we do sleep" starts from
export const sleepCard = (country: Country): Told =>
  country === 'GB'
    ? told('On their back, in their own cot or Moses basket, on a firm, flat mattress, with nothing that could cover their face.', [uk.safeSleep])
    : told('On their back, in their own crib or bassinet, on a firm, flat mattress.', [us.safeSleep], ['Nothing else in it besides a fitted sheet: no blankets, pillows, toys or bumper pads.'])

// Once a night, during a breastfeed. Neither says that a bed is safe.
export const sleepyFeed = (country: Country, name: string): Told =>
  country === 'GB'
    ? told(`Never fall asleep with ${who(name)} on a sofa or armchair. Their own cot is safest.`, [uk.safeSleep])
    : told(`Avoid falling asleep with ${who(name)} on a couch or armchair. If you feed ${who(name)} in your bed, put ${who(name)} back in the crib before you go to sleep.`, [us.safeSleep], [
      `If there’s any chance that you’ll fall asleep first, take away pillows, blankets, sheets and anything else that could cover ${who(name)}’s face, head or neck.`,
    ])

// In the room, where a number on the wall could look like the baby's own
export const feelForWarmth = (names: readonly string[]): Told =>
  told(`To check whether ${names.filter(Boolean).join(' or ') || 'the baby'} is too warm, feel the chest or the back of the neck.`, [uk.safeSleep])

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
  const cry = two ? 'they cry' : `${who(name)} cries`
  const emergencies = country === 'US' ? '988 or 911' : 'your emergency number'
  if (country === 'GB') {
    return {
      steps: [`Lay ${baby} face up in ${two ? 'their own' : 'the'} cot.`, 'Close the door and go into another room.', 'Take a break for 10 minutes. Then go back.'],
      after: ['This happens to a lot of parents. Ask for help.', 'Never shake a baby, no matter how frustrated you feel.'],
      danger: tie(`If you can’t keep yourself or ${one} safe, call 999 or go to A&E.`),
      from: [uk.crying, uk.safeSleep, uk.urgentMind],
    }
  }
  return {
    steps: [`Lay ${baby} face up in ${two ? 'their own' : 'an'} empty crib.`, 'Leave the room.', `Take a break for 10 to 15 minutes, even if ${cry}.`],
    after: ['It’s normal to feel upset, frustrated or even angry.', `If you’re still upset after that, check on ${them}, but don’t pick ${them} up until you feel calm.`, 'Never shake a baby, even when you’re very upset or angry.'],
    danger: tie(`If you might hurt yourself or ${one}, call ${emergencies} now.`),
    from: country === 'US' ? [us.calming, us.safeSleep, us.mood, us.lifeline] : [us.calming, us.safeSleep, us.mood],
  }
}

// ---- The first two weeks ----

export const earlyWeight = (country: Country, name = ''): Told =>
  country === 'GB'
    ? told(`Babies often lose some weight in the first few days after the birth. ${upper(who(name))} will be weighed in the first 2 weeks to check that the weight is coming back. If it isn’t, a midwife or health visitor will help you.`, [uk.weight])
    : told(`Babies often lose some weight in the first days after birth. At the first checkup, the doctor weighs ${who(name)} to see if ${who(name)} is getting enough milk.`, [us.enoughMilk])

type About = 'milk' | 'waking' | 'diapers' | 'weight' | 'skin' | 'cord' | 'test' | 'you'
interface Fact {
  days: readonly [number, number] // After the day of birth, both counted
  about: About
  way?: 'breast' | 'bottle' // Only for a family that feeds like this
  words: string
  from: readonly Source[]
}

const wakingUs = (baby: string) =>
  `Some newborns are sleepy, and you may need to wake ${baby} for feeds: ${whenToWake}. If ${baby} used to wake up to eat and now has to be woken, call the doctor right away. ${worried(baby)}`
const wakingUk = (baby: string) =>
  `In the first few days, some babies may need to be woken for feeds. If ${baby} used to wake up for feeds and now has to be woken, or starts to refuse feeds, ask for an urgent GP or midwife appointment, or call 111.`

const factsUs = (baby: string, country: Country): readonly Fact[] => [
  { days: [0, 1], about: 'milk', way: 'breast', words: 'At the breast, a newborn drinks only about a teaspoon of milk at each feed on the first day. That’s normal. Breastfeed 8 to 12 times in 24 hours.', from: [us.jaundice, us.enoughMilk] },
  { days: [2, 4], about: 'milk', way: 'breast', words: 'About 2 to 5 days after birth, the breasts start to make more milk (the milk “comes in”). Breastfeed 8 to 12 times in 24 hours.', from: [us.colostrum, us.enoughMilk] },
  { days: [5, 14], about: 'milk', way: 'breast', words: `Breastfeed 8 to 12 times in 24 hours. If it’s been 5 days since birth and the breasts still don’t feel like they’re filling with milk, call the doctor right away to have ${baby} weighed.`, from: [us.enoughMilk, us.milkWarnings] },
  { days: [0, 1], about: 'milk', way: 'bottle', words: 'From a bottle, a newborn may drink only half an ounce (15 ml) at each feed in the first day or two. Most eat every 2 to 3 hours.', from: [us.howMuch] },
  { days: [2, 14], about: 'milk', way: 'bottle', words: 'From a bottle, babies this age usually drink 1 to 2 ounces (30 to 60 ml) at each feed. Most eat every 2 to 3 hours.', from: [us.howMuch] },
  { days: [7, 14], about: 'milk', way: 'bottle', words: 'By the end of the first month, most drink 3 to 4 ounces (90 to 120 ml) or more at each feed.', from: [us.howMuch] },
  { days: [0, 14], about: 'waking', way: 'breast', words: wakingUs(baby), from: [us.breastOften, us.milkQuestions, us.newborn, us.conditions] },
  { days: [0, 14], about: 'waking', way: 'bottle', words: wakingUs(baby), from: [us.formulaOften, us.bottleQuestions, us.formulaAmount, us.newborn, us.conditions] },
  { days: [0, 1], about: 'diapers', words: 'Expect 2 or 3 wet diapers and 1 or 2 black, sticky poops in 24 hours.', from: [us.howMuch, us.enoughMilk] },
  { days: [2, 3], about: 'diapers', words: 'Expect 2 or 3 wet diapers and at least 2 poops in 24 hours. The poop turns from black to green, then yellow.', from: [us.howMuch, us.enoughMilk] },
  { days: [4, 4], about: 'diapers', words: 'The poop turns yellow and soft. Expect more wet diapers now, and at least 6 in 24 hours from day 5.', from: [us.howMuch, us.enoughMilk, us.milkQuestions] },
  { days: [5, 14], about: 'diapers', words: 'Expect at least 6 wet diapers in 24 hours.', from: [us.howMuch, us.enoughMilk, us.milkQuestions, us.dehydration] },
  { days: [5, 14], about: 'diapers', way: 'breast', words: 'With breast milk, also expect at least 3 soft, yellow poops in 24 hours.', from: [us.enoughMilk, us.milkQuestions] },
  { days: [0, 6], about: 'diapers', words: 'A pink or orange-red stain in the diaper is usually very strong (concentrated) pee, not blood. If you see one, call the doctor within 24 hours.', from: [us.firstDiapers, us.newborn] },
  { days: [0, 6], about: 'weight', words: earlyWeight('US', baby).lead, from: [us.enoughMilk] },
  { days: [12, 14], about: 'weight', words: `If ${baby} weighs less 2 weeks after birth than on the day of birth, call the doctor.`, from: [us.milkWarnings] },
  { days: [0, 0], about: 'skin', words: `If ${baby}’s skin or eyes turn yellow in the first 24 hours after birth, call the doctor right away.`, from: [us.jaundiced, us.jaundice] },
  { days: [1, 7], about: 'skin', words: `If ${baby}’s skin or eyes turn yellow, call the doctor right away. Yellow skin is common in newborns and usually strongest on days 4 and 5, but some cases can be serious.`, from: [us.firstWeek, us.jaundiced] },
  { days: [8, 14], about: 'skin', words: `If ${baby}’s skin or eyes turn yellow or get more yellow, call the doctor right away. If they’re still yellow 14 days after birth, call the doctor during office hours.`, from: [us.firstWeek, us.jaundiced] },
  { days: [0, 14], about: 'skin', words: `If ${baby} is yellow and also doesn’t finish feeds or is hard to wake up, ${emergencyRoom(country)}.`, from: [us.jaundiced] },
  { days: [3, 14], about: 'cord', words: `The small, dry piece of umbilical cord on ${baby}’s belly button falls off within 3 weeks of birth. Keep it clean and dry until then. If it bleeds more than a few drops, call the doctor right away.`, from: [us.cord] },
  { days: [0, 4], about: 'test', words: `Make an appointment with the doctor. ${upper(baby)}’s first checkup should be no more than 48 hours after you leave the hospital.`, from: [us.enoughMilk] },
  { days: [2, 14], about: 'you', words: 'In the first 2 weeks after giving birth, it’s very common to feel sad, worried or overwhelmed, or to cry a lot. If this lasts longer than 2 weeks or feels very strong, call your own doctor.', from: [us.mood, us.depression] },
]

const factsUk = (baby: string): readonly Fact[] => [
  { days: [0, 1], about: 'milk', way: 'breast', words: 'At the breast, a newborn needs only about a teaspoon of milk at each feed, and may want to feed every hour to begin with.', from: [uk.firstFeeds] },
  { days: [2, 4], about: 'milk', way: 'breast', words: 'About 2 to 4 days after the birth, the breasts start to make more milk (the milk “comes in”) and feel fuller.', from: [uk.firstFeeds] },
  { days: [0, 14], about: 'milk', way: 'breast', words: 'As a very rough guide, breastfeed at least 8 to 12 times in 24 hours.', from: [uk.firstFeeds] },
  { days: [0, 14], about: 'milk', way: 'bottle', words: `From a bottle, feed ${baby} whenever ${baby} seems hungry. Some babies want to feed more often than others.`, from: [uk.bottles] },
  { days: [0, 14], about: 'waking', way: 'breast', words: wakingUk(baby), from: [uk.rotherham] },
  { days: [0, 14], about: 'waking', way: 'bottle', words: wakingUk(baby), from: [uk.rotherham] },
  { days: [0, 1], about: 'diapers', words: 'Expect only 2 or 3 wet nappies in the first 48 hours. The first poo is sticky and greenish-black.', from: [uk.enoughMilk, uk.nappies] },
  { days: [0, 1], about: 'diapers', words: `If ${baby} hasn’t done a poo within 24 hours of the birth, call your midwife or 111.`, from: [uk.postnatal] },
  { days: [2, 3], about: 'diapers', words: 'The poo turns yellow after a few days. Expect more wet nappies from day 5.', from: [uk.enoughMilk, uk.nappies] },
  { days: [4, 4], about: 'diapers', way: 'breast', words: 'With breast milk, expect at least 2 soft, yellow poos in 24 hours from now on, and more wet nappies from day 5.', from: [uk.enoughMilk] },
  { days: [5, 14], about: 'diapers', way: 'breast', words: 'With breast milk, expect at least 6 heavy, wet nappies and at least 2 soft, yellow poos in 24 hours.', from: [uk.enoughMilk] },
  { days: [4, 14], about: 'diapers', way: 'bottle', words: `With formula, expect plenty of wet and dirty nappies. If ${baby} hasn’t done a poo for 2 to 3 days, talk to your midwife, health visitor or GP.`, from: [uk.bottles] },
  { days: [0, 6], about: 'weight', words: earlyWeight('GB', baby).lead, from: [uk.weight] },
  { days: [7, 14], about: 'weight', words: 'By 3 weeks after the birth, most babies weigh at least as much as they did at birth.', from: [uk.weight] },
  // On day 1, a baby born in the evening is still in their first 24 hours.
  { days: [0, 1], about: 'skin', words: `If ${baby}’s skin or eyes turn yellow in the first 24 hours after the birth, call 999 or go to A&E.`, from: [uk.jaundice] },
  { days: [1, 1], about: 'skin', words: 'If they turn yellow later, ask for an urgent GP or midwife appointment, or call 111.', from: [uk.jaundice] },
  { days: [2, 14], about: 'skin', words: `If ${baby}’s skin or eyes look yellow, ask for an urgent GP or midwife appointment, or call 111. It’s usually easiest to see around day 3, and gone after about 2 weeks.`, from: [uk.jaundice] },
  { days: [1, 14], about: 'skin', words: `If ${baby} is yellow and also sleepier than normal or not feeding, call 999 or go to A&E.`, from: [uk.jaundice] },
  { days: [3, 14], about: 'cord', words: `The small, dry piece of umbilical cord on ${baby}’s belly button drops off after about a week. Keep it clean and dry until then. If you see any blood or fluid there, tell your midwife, health visitor or GP.`, from: [uk.newborn] },
  { days: [3, 6], about: 'test', words: `A midwife or health visitor takes a few drops of blood from ${baby}’s heel, to check for rare but serious conditions. It’s normally done 5 days after the birth, and sometimes earlier or later.`, from: [uk.bloodSpot] },
  { days: [2, 14], about: 'you', words: 'Feeling down, anxious or irritable is very common in the first days after a birth, and usually goes away within 2 weeks. If it goes on or gets worse, or you’re finding it hard to cope, talk to your GP, midwife or health visitor.', from: [uk.mood] },
]

const titles: Record<About, readonly [us: string, uk: string]> = {
  milk: ['Milk', 'Milk'], waking: ['Waking your baby for feeds', 'Waking your baby for feeds'], diapers: ['Diapers', 'Nappies'], weight: ['Weight', 'Weight'], skin: ['Yellow skin or eyes (jaundice)', 'Yellow skin or eyes (jaundice)'],
  cord: ['Belly button', 'Belly button'], test: ['First checkup', 'Blood spot test (heel prick)'], you: ['Your health', 'Your health'],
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
  const facts = (inUk ? factsUk(baby) : factsUs(baby, country)).filter(fits)
  const its = upper(baby)
  const { asleep, breath, skin, cry, limp } = signsUk(name)
  const { wakes, eats, fast } = signsUs(name)
  const call = inUk
    ? listed(told('If you’re worried or not sure, call your midwife or 111.', [uk.newborn, uk.urgent, uk.crying], [], [nhs111, emergencyUk]), [
      `${its}’s temperature is 38 °C or higher, or under 36 °C`, breath, skin, cry, asleep, limp,
    ], 'Call 999 or go to A&E for any of these:')
    : listed(told(`If ${baby} starts to look or act in a way that isn’t normal, call the doctor right away, day or night.`, [us.newborn, us.firstWeek, us.conditions, us.milkQuestions, us.emergencies], [
      `${upper(emergencyRoom(country))} if ${baby} is hard to wake up.`,
      `${upper(emergency(country))} if ${baby} can’t be woken up, isn’t moving or is very weak, has a seizure, makes a new noise with each breath, like moaning or grunting, or has blue or gray lips, tongue or face.`,
    ], country === 'US' ? [emergencyUs] : []), [`${its}’s temperature is 100.4 °F (38 °C) or higher`, ...(feeds === 'tube' ? [] : [wakes, eats]), fast], 'Also call right away for any of these:')
  return {
    ...(early ? { early: `This page is for babies born on time. ${its} was born early, so follow your care team’s advice.` } : {}),
    parts: [...new Set(facts.map((one) => one.about))].map((about) => ({
      title: titles[about][inUk ? 1 : 0], words: tie([...new Set(facts.filter((one) => one.about === about).map((one) => one.words))].join(' ')),
    })),
    call,
    from: [...new Set([...facts.flatMap((one) => one.from), ...call.from])],
  }
}

// ---- Where it's from ----

export function saidBy(from: readonly Source[]): string {
  const all = [...new Set(from.map((one) => one.by))]
  return `${all.length > 1 ? 'Sources' : 'Source'}: ${together(all)}`
}
export const checkedOn = (checked: string, local: Local) => `Checked on ${fullDate(Date.parse(`${checked}T12:00Z`) / 1000, local)}`

// After a year a card says so itself.
export function gettingOld(from: readonly Source[], utc: number, local: Local): string {
  const first = from.map((one) => one.checked).sort()[0]
  return first && ageAt(first, utc, local).months >= 12 ? checkedOn(first, local) : ''
}
