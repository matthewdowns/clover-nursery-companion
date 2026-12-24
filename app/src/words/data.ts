// What the app says about the family's data: the copies of it, putting one back, and starting over. Every sentence says
// what's true now, or what will happen, and nothing in between.
import type { Match, Pausing, Row, Unready } from '../core/index.ts'
import type { Came, Sums } from '../screens/data/sums.ts'
import { number, percent, size } from './clover.ts'
import { lower, sentences, titleInside } from './entries.ts'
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
  download: 'Download backup', fromHere: 'Download this phone’s copy', again: 'Download again', failed: 'Download failed. Clover stopped responding. Try again.',
  open: 'Backups aren’t encrypted. Entries you delete later stay in them.',
  onlyCopy: 'Contains the entries on this phone',
  photosNote: 'Stored on this phone', noPhotos: 'Couldn’t read the photos on this phone',
  sheet: 'Download spreadsheet', sheetNote: 'One row per entry', restore: 'Restore from a backup', startOver: 'Reset Clover',
} as const
export const columns = ['Date', 'Start', 'End', 'Minutes', 'Type', 'Details', 'Amount', 'Unit', 'Note', 'Logged by', 'Baby']

export const downloading = (part: number) => `Downloading… ${percent(part)}`
export const handed = (name: string, bytes: number, note = '') => sentences(`Saved to this phone’s downloads as ${name}, ${size(bytes)}.`, note)
export const lostBefore = (n: number, local: Local) => `Not included: about ${count(n, 'change', local)} lost to storage damage.`

export interface Copied {
  whole: boolean
  n: number // On this phone
  from: number // When the first of those was
  of: number | undefined // On Clover
  copiedAt: number | null
  unsent: number
}
export function copySay({ whole, n, from, of, copiedAt, unsent }: Copied, now: number, local: Local): { say: string; more: string } {
  if (!n) return { say: 'No entries', more: '' }
  const since = `since ${dateOf(from, now, local)}`
  const about = !whole && of !== undefined && of > n
  const where = whole ? 'Stored on Clover and on this phone.' : about ? `Stored on Clover. This phone has ${count(n, 'entry', local)} ${since}.` : 'Stored on this phone. Older entries are on Clover.'
  const old = copiedAt !== null && now - copiedAt > 120 && `Last synced ${when(copiedAt, now, local)}.`
  return {
    say: about ? `About ${count(of, 'entry', local)}` : `${count(n, 'entry', local)} ${since}`,
    more: sentences(...lines(where, old, some(unsent, 'not synced.', 'not synced.', local))),
  }
}
export const noCopy = 'This browser doesn’t store a copy'

// `days` is how long it may still take.
export function fullSay(part: number, days: number | undefined): { say: string; more: string } {
  const left = days === undefined ? '' : `Space for about ${days < 14 ? many(Math.max(1, days), 'more day') : many(Math.round(days / 7), 'more week')}. `
  return { say: `Clover’s storage is ${percent(part)} full`, more: `${left}When it’s full, new entries can’t be saved. To free space, download a backup, then reset Clover.` }
}
export const isFull = { say: 'Clover’s storage is full', more: 'New entries stay on this phone. To free space, download a backup, then reset Clover.' }

// ---- Putting a backup back ----

export const restoreWords = {
  pick: 'Restore from a backup', pickMore: 'Choose a backup file. You can review the changes before they’re made.', choose: 'Choose file',
  noFile: 'No backup file? Other phones in your family may still have a copy. Open Clover there.',
  reading: 'Reading file…', comparing: 'Comparing with Clover…', inFile: 'In the file', onPhone: 'On this phone', onClover: 'Already on Clover',
  add: 'Restore', addAnyway: 'Restore anyway', other: 'Choose another file', retry: 'Try again', done: 'Done', stop: 'Pause', goOn: 'Continue', leave: 'End restore', notNow: 'Not now',
  goes: 'You can close this page. The restore continues.', waits: 'Clover is offline. The restore continues when it reconnects.', compares: 'Comparing…', file: 'Backup file', copy: 'This phone’s copy', stay: 'Keep this page open until the restore is finished',
  nobody: 'Add as new', notMe: 'My name isn’t on the list', whoAreYou: 'Choose your name', whoMore: 'Names from the backup', inIt: 'Person in the backup', onIt: 'Person on this phone', leaveOut: 'Skip',
  photos: 'Choose photos',
} as const

export const notAFile = {
  notBackup: { say: 'Not a Clover backup', more: 'Backup files start with “clover-” and end with “.jsonl”' },
  unreadable: { say: 'Couldn’t read this file', more: 'If it’s in the cloud, save it to this phone first' },
  newer: { say: 'This backup is from a newer version', more: 'Update Clover, then try again' },
  tooLarge: { say: 'This file is too large', more: 'Backup files start with “clover-” and end with “.jsonl”' },
}
export function unready(why: Exclude<Unready['why'], 'trouble' | 'changed'>): { say: string; more: string } {
  switch (why) {
    case 'notAllowed': return { say: 'Only a parent can restore a backup', more: '' }
    case 'otherClover': return { say: 'This is a different Clover', more: '' }
    case 'nothing': return { say: 'Nothing to restore on this phone', more: '' }
    case 'erasing': return { say: 'Clover is being reset', more: 'Try again in a few minutes' }
    case 'restoring': return { say: 'A restore is already in progress', more: '' }
  }
}
export const cantAsk = { say: 'Clover isn’t responding', more: 'Nothing was changed. Try again later.' }

export const addsSay = (n: number, back: boolean, local: Local) =>
  (n ? `${count(n, 'entry', local)} to restore` : `All entries ${back ? 'on this phone' : 'in this file'} are already on Clover`)

export const troubleSay = (trouble: 'cutShort' | 'damaged', n: number, local: Local): { say: string; more: string } => ({
  say: trouble === 'cutShort' ? 'This file is incomplete' : 'This file is damaged',
  more: `${n ? `${count(n, 'entry', local)} can be restored` : 'It has no new entries'}. If you have another copy, use that.`,
})

// What else is good to know before it starts, the most important first
export function planSay({ fresh, newer, same, gone, names, leftOut, unknown, waiting }: Sums & { unknown: number; waiting: number }, unreadable: number, local: Local): string[] {
  return lines(
    unreadable > 0 && `${count(unreadable, 'line', local)} can’t be read`,
    some(unknown, 'needs a newer version of Clover and will be skipped', 'need a newer version of Clover and will be skipped', local),
    some(leftOut, 'is for someone who can’t be added and will be skipped', 'are for someone who can’t be added and will be skipped', local),
    some(newer, 'will be updated on Clover', 'will be updated on Clover', local),
    some(waiting, 'that wasn’t synced is included', 'that weren’t synced are included', local),
    names > 0 && 'Missing names and settings are included',
    fresh > 0 && some(same, 'is already on Clover', 'are already on Clover', local),
    some(gone, 'was deleted here and stays deleted', 'were deleted here and stay deleted', local),
  )
}
// Who somebody in the file is here, when that isn't plain, and then everybody who is new
export function matchesSay(all: readonly Match[]): string[] {
  const named = all.filter(({ name, to }) => name && to !== null)
  const others = named.filter(({ name, toName }) => toName && toName !== name)
  const fresh = named.filter(({ toName, why }) => !toName && (why === 'free' || why === 'moved')).map(({ name }) => name)
  const last = fresh.pop()
  return lines(
    ...others.map(({ name, toName }) => `${name} is ${toName} on Clover`),
    last !== undefined && (fresh.length ? `${fresh.join(', ')} and ${last} will be added` : `${last} will be added`),
  )
}
export const whoIs = (name: string) => `Choose a match for ${name}`

export const addingSay = (n: number, sums: Sums | undefined, local: Local) =>
  (!sums ? `${count(n, 'entry', local)} restored`
  : sums.fresh ? `${number(n, local)} of ${count(sums.fresh, 'entry', local)} restored`
  : sums.newer ? 'Updating entries' : 'Nothing to restore')
// `sofar` is how many are back.
export function pausedSay(why: Pausing, sofar: string): { say: string; more: string } {
  switch (why) {
    case 'stopped': return { say: sofar, more: 'Restore paused' }
    case 'full': return { say: 'Clover’s storage is full', more: sofar }
    case 'damaged': return { say: 'Clover’s storage is damaged', more: sofar }
    case 'notSaving': return { say: 'Clover can’t save right now', more: `${sofar}. Restart Clover, then continue.` }
    case 'notAllowed': return { say: 'This phone no longer has full access', more: sofar }
    case 'otherClover': return { say: 'This is a different Clover', more: 'The restore was started on another one and can’t continue here' }
    case 'failed': return { say: 'Restore interrupted', more: `${sofar}. Tap Continue to try again.` }
  }
}
// One that was still going in the file, while another one runs here
export const neverEnded = ({ versions }: Row, now: number, local: Local) => {
  const one = versions[versions.length - 1]!
  return { say: `This ${titleInside(one)} has no end time`, more: `Started ${when(one.at, now, local)}` }
}

export const addedSay = (n: number, local: Local) => (n ? `${count(n, 'entry', local)} restored` : 'Nothing to restore')
export function tallySay({ newer, stayed, leftOut, refused }: Came, thinned: number, local: Local): string[] {
  return lines(
    some(newer, 'updated', 'updated', local),
    some(stayed, 'unchanged', 'unchanged', local),
    some(thinned, 'restored without the full edit history', 'restored without the full edit history', local),
    some(leftOut, 'skipped', 'skipped', local),
    some(refused, 'couldn’t be added:', 'couldn’t be added:', local),
  )
}
export const lackingSay = (n: number) => `${many(n, 'photo')} ${n === 1 ? 'isn’t' : 'aren’t'} on this phone. If you have a photo backup, choose that file too.`
export function photosSay({ added, known, strange }: { added: number; known: number; strange: number }): { say: string; more: string } {
  return {
    say: added ? `${many(added, 'photo')} added to this phone` : known ? 'Already on this phone' : 'No Clover photos in this file',
    more: added && known ? `${many(known, 'photo')} already on this phone` : strange && !added && !known ? 'If these photos are from Clover, restore the entries first' : '',
  }
}

// ---- Starting over ----

export const startWords = {
  say: 'Reset Clover?', more: 'This erases all data on Clover for everyone. It can’t be undone.', away: 'Check that Clover is plugged in and this phone is on your home Wi-Fi',
  goes: 'Erased', stays: 'Kept',
  download: 'Download backup first', goOn: 'Continue', without: 'Continue without a backup',
  hold: 'Erase all data', holdMore: 'Hold the button for 2 seconds to erase', tapMore: 'Tapping the button erases all data for everyone', erase: 'Erase all data', cant: 'Tap instead',
  erasing: 'Erasing…', erasingMore: 'This takes a few minutes. You can close this page.', wait: 'Connecting…',
  done: 'Clover was reset', doneMore: 'All data on Clover and on this phone was erased. Downloaded files and copies on other phones aren’t affected.', again: 'Set up again',
  handOn: 'To also erase the Wi-Fi settings, for example before giving Clover away, run this on the computer you used to set it up:', command: 'python3 tools/v2.py upload --erase',
  name: 'Your name', nameSay: 'What’s your name?',
} as const
export const holdTo = (name: string) => `Hold to ${lower(name)}`
export const goesSay = (n: number, photos: number, local: Local) => [
  `${n ? `All ${count(n, 'entry', local)}` : 'All entries'}, including letters and milestones`, 'Room history', 'Access for all other phones', `This phone’s copy${photos ? ` and ${many(photos, 'photo')}` : ''}`,
]
export const staysSay = (made: boolean, lit: boolean) => [made ? 'Your backup' : 'Downloaded backups', `Wi-Fi${lit ? ', light' : ''} and quiet hours settings`, 'Access for this phone']
export const photosToo = (n: number) => `Also download ${many(n, 'photo')}`
export function notErased(why: 'late' | 'restoring' | 'unsure' | 'damaged' | 'no'): { say: string; more: string } {
  switch (why) {
    case 'late': return { say: 'Timed out', more: 'Nothing was erased. Try again.' }
    case 'restoring': return { say: 'A restore is in progress', more: 'Nothing was erased. End the restore first.' }
    case 'unsure': return { say: 'Clover didn’t respond', more: 'The reset may have started. Check again in a minute.' }
    case 'damaged': return { say: 'Clover can’t read its storage', more: 'Nothing was erased' }
    case 'no': return { say: 'Clover didn’t respond', more: 'Nothing was erased. Try again.' }
  }
}

// ---- Another Clover ----

export const otherWords = {
  erased: 'Clover was reset', different: 'This is a different Clover',
  erasedMore: 'A parent erased all data on it.', againMore: 'To restore entries from this phone, join again.', again: 'Join again',
  differentMore: 'If this is your family’s new Clover, restore your entries. If you’re visiting, you can ignore this.',
  back: 'Restore entries', download: 'Download backup', fresh: 'Remove data from this phone',
  freshSay: 'Remove data from this phone?', freshMore: 'This deletes the entries and photos stored here and loads the data from this Clover', freshHold: 'Remove from this phone', keep: 'Cancel',
  helper: 'Ask a parent for access', visiting: 'Your own Clover isn’t affected. To use this one, ask to join.', join: 'Join this Clover',
} as const
export const stillHas = (n: number, local: Local) => `This phone still has ${count(n, 'entry', local)}.`
export const stillWaiting = (n: number, local: Local) => `${count(n, 'entry', local)} not synced. The backup includes ${n === 1 ? 'it' : 'them'}.`
