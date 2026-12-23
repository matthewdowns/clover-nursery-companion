// What the app says about the family's data: the copies of it, putting one back, and starting over. Every sentence says
// what's true now, or what will happen, and nothing in between.
import type { Match, Pausing, Row, Unready } from '../core/index.ts'
import type { Came, Sums } from '../screens/data/sums.ts'
import { number, percent, size } from './clover.ts'
import { lower, titleInside } from './entries.ts'
import { fullDate, many, when, type Local } from './time.ts'

export const count = (n: number, one: string, local: Local) => `${number(n, local)} ${n === 1 ? one : one.replace(/y$/, 'ie') + 's'}`
const some = (n: number, one: string, more: string, local: Local) => n > 0 && `${number(n, local)} ${n === 1 ? one : more}`
const lines = (...all: (string | false)[]) => all.filter((one) => one !== false)
// "December 9", and with its year if that's another one
export const dateOf = (utc: number, now: number, local: Local) => {
  const [date, today] = [fullDate(utc, local), fullDate(now, local)]
  const year = /,? \d{4}$/.exec(today)?.[0]
  return year && date.endsWith(year) ? date.slice(0, -year.length) : date
}

// ---- Your data ----

export const dataWords = {
  title: 'Your data', today: 'Today',
  download: 'Download everything', fromHere: 'Download this phone’s copy', again: 'Download it again', failed: 'Clover stopped answering, so there’s no file yet. Try again.',
  open: 'Anyone who has the file can read it, and what you remove later stays in it.',
  onlyCopy: 'It has the entries that are on this phone.',
  photosNote: 'They’re on this phone only', noPhotos: 'This phone couldn’t read its photos.',
  sheet: 'A spreadsheet', sheetNote: 'Every entry on a line of its own', restore: 'Put entries back from a file', startOver: 'Start over',
} as const
export const columns = ['Date', 'Start', 'End', 'Minutes', 'What', 'Details', 'Amount', 'Unit', 'Note', 'Logged by', 'For']

export const downloading = (part: number) => `Downloading. ${percent(part)}`
export const handed = (name: string, bytes: number, note = '') => `Look for ${name} in this phone’s downloads. It’s ${size(bytes)}. ${note}`.trim()
export const lostBefore = (n: number, local: Local) => `About ${count(n, 'change', local)} ${n === 1 ? 'isn’t in it, because Clover lost it' : 'aren’t in it, because Clover lost them'} to damage.`

export interface Copied {
  whole: boolean
  n: number // On this phone
  from: number // When the first of those was
  of: number | undefined // On Clover
  copiedAt: number | null
  unsent: number
}
export function copySay({ whole, n, from, of, copiedAt, unsent }: Copied, now: number, local: Local): { say: string; more: string } {
  if (!n) return { say: 'Nothing is logged yet.', more: '' }
  const since = `since ${dateOf(from, now, local)}`
  const about = !whole && of !== undefined && of > n
  const where = whole ? 'They’re on Clover, and on this phone too.' : about ? `They’re on Clover. This phone has ${number(n, local)} of them, ${since}.` : 'They’re on this phone. Clover has older ones too.'
  const old = copiedAt !== null && now - copiedAt > 120 && `This phone’s copy is from ${when(copiedAt, now, local)}.`
  return {
    say: about ? `About ${count(of, 'entry', local)}.` : `${count(n, 'entry', local)} ${since}.`,
    more: lines(where, old, some(unsent, 'here hasn’t gone to Clover yet.', 'here haven’t gone to Clover yet.', local)).join(' '),
  }
}
export const noCopy = 'This browser doesn’t keep a copy of them.'

// `days` is how long it may still take.
export function fullSay(part: number, days: number | undefined): { say: string; more: string } {
  const left = days === undefined ? '' : `There’s room for about ${days < 14 ? many(Math.max(1, days), 'more day') : many(Math.round(days / 7), 'more week')}. `
  return { say: `Clover is ${percent(part)} full.`, more: `${left}When it’s full, nothing new is saved, and nothing old is dropped. To make room, download everything, and then start over.` }
}
export const isFull = { say: 'Clover is full.', more: 'Nothing new is saved. What you log waits on this phone. To make room, download everything, and then start over.' }

// ---- Putting a backup back ----

export const restoreWords = {
  pick: 'Put entries back.', pickMore: 'Choose the file you downloaded. You’ll see what it adds first, and nothing that’s on Clover changes.', choose: 'Choose a file',
  noFile: 'No file? Another phone in the family may still have everything. Open Clover there.',
  reading: 'Reading the file.', comparing: 'Looking at what’s on Clover.', inFile: 'In the file', onPhone: 'On this phone', onClover: 'On Clover already',
  add: 'Add them', addAnyway: 'Add what’s there', other: 'Choose another file', retry: 'Try again', done: 'Done', stop: 'Stop', goOn: 'Go on', leave: 'Leave it at that', notNow: 'Not now',
  goes: 'You can close this. It goes on by itself.', waits: 'Clover is out of reach. This goes on when it’s back.', compares: 'Clover is comparing the rest.', file: 'The file', copy: 'This phone’s copy', stay: 'Keep this page open. This browser can’t pick it up again later.',
  nobody: 'Someone who isn’t here yet', notMe: 'None of these', whoAreYou: 'Which of these is you?', whoMore: 'The names are from the file.', inIt: 'That’s someone in the file.', onIt: 'That’s someone this phone knows.', leaveOut: 'Leave it out',
  photos: 'Choose the photos',
} as const

export const notAFile = {
  notBackup: { say: 'That file can’t be put back.', more: 'The name of the right one begins with “clover-” and ends with “.jsonl”.' },
  unreadable: { say: 'This phone couldn’t read that file.', more: 'If it’s in the cloud, save it on this phone first.' },
  newer: { say: 'A newer Clover made this file.', more: 'Update Clover first, and then choose it again.' },
  tooLarge: { say: 'That file is too large to be Clover’s.', more: 'Its name begins with “clover-” and ends with “.jsonl”.' },
}
export function unready(why: Exclude<Unready['why'], 'trouble' | 'changed'>): { say: string; more: string } {
  switch (why) {
    case 'notAllowed': return { say: 'Only a parent’s phone can do this.', more: 'Ask a parent, or join as one.' }
    case 'otherClover': return { say: 'This is a different Clover now.', more: 'Close this to see what to do.' }
    case 'nothing': return { say: 'There’s nothing on this phone to put back.', more: '' }
    case 'erasing': return { say: 'Clover is starting over.', more: 'It takes a few minutes. Try again then.' }
    case 'restoring': return { say: 'A backup is being put back already.', more: '' }
  }
}
export const cantAsk = { say: 'Clover doesn’t answer.', more: 'Nothing has changed. Try again when it’s back.' }

export const addsSay = (n: number, back: boolean, local: Local) =>
  (n ? `${back ? 'This phone' : 'This file'} adds ${count(n, 'entry', local)}.` : `Every entry ${back ? 'on this phone' : 'in this file'} is on Clover already.`)

export const troubleSay = (trouble: 'cutShort' | 'damaged', n: number, local: Local): { say: string; more: string } => ({
  say: trouble === 'cutShort' ? 'The end of this file is missing.' : 'Part of this file is damaged.',
  more: `What can be read ${n ? `adds ${count(n, 'entry', local)}` : 'has nothing new'}. If you have a whole one, choose that.`,
})

// What else is good to know before it starts, the most important first
export function planSay({ fresh, newer, same, gone, names, leftOut, unknown, waiting }: Sums & { unknown: number; waiting: number }, unreadable: number, local: Local): string[] {
  return lines(
    unreadable > 0 && `${count(unreadable, 'line', local)} can’t be read.`,
    some(unknown, 'needs a newer Clover. Update it first, or it’s left out.', 'need a newer Clover. Update it first, or they’re left out.', local),
    some(leftOut, 'is about someone who can’t be added, so it’s left out.', 'are about someone who can’t be added, so they’re left out.', local),
    some(newer, 'is older on Clover. It gets the newer one.', 'are older on Clover. It gets the newer ones.', local),
    some(waiting, 'that never got to Clover goes along too.', 'that never got to Clover go along too.', local),
    names > 0 && 'Names and settings that Clover doesn’t have come along.',
    fresh > 0 && some(same, 'is on Clover already, and stays as it is.', 'are on Clover already, and stay as they are.', local),
    some(gone, 'was removed here, and stays removed.', 'were removed here, and stay removed.', local),
  )
}
// Who somebody in the file is here, when that isn't plain, and then everybody who is new
export function matchesSay(all: readonly Match[]): string[] {
  const named = all.filter(({ name, to }) => name && to !== null)
  const others = named.filter(({ name, toName }) => toName && toName !== name)
  const fresh = named.filter(({ toName, why }) => !toName && (why === 'free' || why === 'moved')).map(({ name }) => name)
  const last = fresh.pop()
  return lines(
    ...others.map(({ name, toName }) => `${name} is ${toName} here.`),
    last !== undefined && (fresh.length ? `${fresh.join(', ')} and ${last} are new here.` : `${last} is new here.`),
  )
}
export const whoIs = (name: string) => `Is ${name} one of these?`

export const addingSay = (n: number, sums: Sums | undefined, local: Local) =>
  (!sums ? `${count(n, 'entry', local)} ${n === 1 ? 'is' : 'are'} back so far.`
  : sums.fresh ? `${number(n, local)} of ${count(sums.fresh, 'entry', local)} ${sums.fresh === 1 ? 'is' : 'are'} back.`
  : sums.newer ? 'Some entries are older on Clover.' : 'Nothing was missing.')
// `sofar` is how many are back.
export function pausedSay(why: Pausing, sofar: string): { say: string; more: string } {
  switch (why) {
    case 'stopped': return { say: sofar, more: 'It’s stopped. The rest waits here.' }
    case 'full': return { say: 'Clover is full.', more: `${sofar} The rest doesn’t fit.` }
    case 'damaged': return { say: 'Clover can’t save.', more: `${sofar} Its storage is damaged.` }
    case 'notSaving': return { say: 'Clover can’t save right now.', more: `${sofar} Restart Clover, and then go on.` }
    case 'notAllowed': return { say: 'This phone isn’t a parent’s any more.', more: sofar }
    case 'otherClover': return { say: 'This is a different Clover now.', more: 'This was for the one before, so it can’t go on here.' }
    case 'failed': return { say: 'Something went wrong on this phone.', more: `${sofar} Try to go on.` }
  }
}
// One that was still going in the file, while another one runs here
export const neverEnded = ({ versions }: Row, now: number, local: Local) => {
  const one = versions[versions.length - 1]!
  return { say: `This ${titleInside(one)} never ended.`, more: `It began ${when(one.at, now, local)}. How long was it?` }
}

export const addedSay = (n: number, local: Local) => (n ? `${count(n, 'entry', local)} ${n === 1 ? 'is' : 'are'} back.` : 'Nothing was missing.')
export function tallySay({ newer, stayed, leftOut, refused }: Came, thinned: number, local: Local): string[] {
  return lines(
    some(newer, 'is the newer one now.', 'are the newer ones now.', local),
    some(stayed, 'stayed as it was.', 'stayed as they were.', local),
    some(thinned, 'came back without some of its history.', 'came back without some of their history.', local),
    some(leftOut, 'was left out.', 'were left out.', local),
    some(refused, 'couldn’t be added:', 'couldn’t be added:', local),
  )
}
export const lackingSay = (n: number) => `${many(n, 'photo')} of yours ${n === 1 ? 'isn’t' : 'aren’t'} on this phone. If you downloaded ${n === 1 ? 'it' : 'them'}, choose that file too.`
export function photosSay({ added, known, strange }: { added: number; known: number; strange: number }): { say: string; more: string } {
  return {
    say: added ? `${many(added, 'photo')} added to this phone.` : known ? 'These photos are here already.' : 'None of these photos are Clover’s.',
    more: added && known ? `${many(known, 'photo')} ${known === 1 ? 'was' : 'were'} here already.` : strange && !added && !known ? 'It takes back photos that were downloaded from this family’s Clover, once their entries are back.' : '',
  }
}

// ---- Starting over ----

export const startWords = {
  say: 'This erases everything on Clover.', more: 'For everyone, and for good.', away: 'To start over, Clover has to answer. Nothing is erased.',
  goes: 'Goes', stays: 'Stays',
  download: 'Download everything first', goOn: 'Go on', without: 'Go on without a download',
  hold: 'Nothing is erased yet.', holdMore: 'Hold the button for two seconds. Let go before that, and nothing happens.', tapMore: 'One tap erases everything, for everyone.', erase: 'Erase everything', cant: 'I can’t hold a button',
  erasing: 'Clover is erasing everything.', erasingMore: 'It takes a few minutes at most. You can close this.', wait: 'Asking Clover.',
  done: 'Clover is empty.', doneMore: 'Everything on it is erased, and so is this phone’s copy. Files you’ve downloaded stay, and so do the copies on other phones.', again: 'Set it up again',
  handOn: 'Giving Clover to someone else? It still knows your Wi-Fi. On the computer it was built on, this clears that too:', command: 'python3 tools/v2.py upload --erase',
  name: 'Your name', nameSay: 'What’s your name?', nameMore: 'It’s the first thing Clover writes down again.',
} as const
export const holdTo = (name: string) => `Hold to ${lower(name)}`
export const goesSay = (n: number, photos: number, local: Local) => [
  `${n ? `All ${count(n, 'entry', local)}` : 'Every entry'}, letters and firsts too`, 'What the sensors measured', 'Every other phone’s way in', photos ? `This phone’s copy, and the ${many(photos, 'photo')} on it` : 'This phone’s copy',
]
export const staysSay = (made: boolean, lit: boolean) => [made ? 'The file you downloaded' : 'Files you’ve downloaded', `Clover’s Wi-Fi${lit ? ', lights' : ''} and quiet hours`, 'This phone’s way in']
export const photosToo = (n: number) => `Download the ${many(n, 'photo')} too`
export function notErased(why: 'late' | 'restoring' | 'unsure' | 'damaged' | 'no'): { say: string; more: string } {
  switch (why) {
    case 'late': return { say: 'That took too long.', more: 'Nothing is erased. Try again.' }
    case 'restoring': return { say: 'A backup is being put back.', more: 'Nothing is erased. Stop that first.' }
    case 'unsure': return { say: 'Clover didn’t answer.', more: 'It may have begun, or not. Look again in a minute.' }
    case 'damaged': return { say: 'Clover can’t read its storage, so it can’t erase it.', more: 'Nothing is erased.' }
    case 'no': return { say: 'Clover didn’t hear that.', more: 'Nothing is erased. Try again.' }
  }
}

// ---- Another Clover ----

export const otherWords = {
  erased: 'Clover was started over.', different: 'This is a different Clover.',
  erasedMore: 'A parent erased everything on it.', againMore: 'If that was a mistake, join again and put back what’s missing.', again: 'Join again',
  differentMore: 'If it’s your family’s new one, put them back. If you’re only visiting, do nothing.',
  back: 'Put your entries back', download: 'Download them', fresh: 'Start fresh here',
  freshSay: 'This takes them off this phone.', freshMore: 'The entries here and the photos go. Then this phone starts with what’s on this Clover.', freshHold: 'Take them off this phone', keep: 'Keep them',
  helper: 'Ask a parent to let you in again.', visiting: 'Yours is as it was. To use this one, someone here has to let you in.', join: 'Join this Clover',
} as const
export const stillHas = (n: number, local: Local) => `This phone still has ${count(n, 'entry', local)}.`
export const stillWaiting = (n: number, local: Local) => `${count(n, 'entry', local)} never got to Clover. ${n === 1 ? 'It’s' : 'They’re'} in the download too.`
