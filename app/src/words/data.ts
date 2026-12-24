// What the app says about the family's data: the copies of it, putting one back, and starting over. Every sentence says
// what's true now, or what will happen, and nothing in between.
import type { Match, Pausing, Row, Unready } from '../core/index.ts'
import type { Came, Sums } from '../screens/data/sums.ts'
import { number, percent, size, unbroken } from './clover.ts'
import { lower, sentences, titleInside } from './entries.ts'
import { fullDate, many, tied, when, type Local } from './time.ts'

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
  title: 'Your data', perDay: 'Entries per day', perWeek: 'Entries per week', today: 'Today',
  download: 'Download backup', fromHere: 'Download this phone’s copy', backup: 'backup', table: 'spreadsheet', photos: 'photo file', failed: 'Download failed. The Clover box stopped responding. Try again.',
  open: 'A backup is a file with all entries. If the box breaks, you can restore them on a new one. Keep a copy outside this phone, too. The file isn’t encrypted, so anyone who has it can read it.',
  onlyCopy: 'Contains the entries on this phone',
  photosNote: 'Only on this phone, not in the backup', noPhotos: 'Couldn’t read the photos on this phone', holdPhoto: 'To save a photo from this phone, open it, then press and hold it.',
  sheet: 'Download spreadsheet', sheetNote: 'One row per entry, for reading only. Clover can’t load it back.', goneNote: 'Entries can be restored for 30 days', restore: 'Restore from a backup', startOver: 'Reset the Clover box', startOverNote: 'Erases all entries for everyone',
} as const
export const columns = ['Date', 'Start', 'End', 'Minutes', 'Type', 'Details', 'Amount', 'Unit', 'Note', 'Logged by', 'Baby']

export const downloading = (part: number) => `Downloading… ${percent(part)}`
export const again = (name: string) => `${name} again`
// Whether the browser has kept it, the app can't know.
export const handed = (what: string, name: string, bytes: number, note = '') => sentences(`Check that the ${what} ${unbroken(name)} (${size(bytes)}) is in this phone’s downloads.`, note)
export const inSafari = (address: string) => `This app can’t save files. To download a backup, open ${unbroken(address)} in Safari.`
const unsynced = (n: number, local: Local) => `${count(n, 'entry', local)} that ${n === 1 ? 'isn’t' : 'aren’t'} synced`
export const without = (n: number, local: Local) => `A backup won’t have ${unsynced(n, local)}.`
export const notInIt = (n: number, local: Local) => `${unsynced(n, local)} ${n === 1 ? 'isn’t' : 'aren’t'} in it.`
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
  if (!n) return { say: 'No entries', more: 'What you log is stored on the Clover box and on this phone' }
  const since = `since ${dateOf(from, now, local)}`
  const about = !whole && of !== undefined && of > n
  const where = whole ? 'Stored on the Clover box and on this phone.' : about ? `Stored on the Clover box. This phone has ${count(n, 'entry', local)} ${since}.` : 'Stored on this phone. Older entries are on the Clover box.'
  const old = copiedAt !== null && now - copiedAt > 120 && `Last synced ${when(copiedAt, now, local)}.`
  return {
    say: about ? `About ${count(of, 'entry', local)}` : `${count(n, 'entry', local)} ${since}`,
    more: sentences(...lines(where, old, unsent > 0 && `${tied(count(unsent, 'entry', local))} not synced.`)),
  }
}
export const noCopy = 'Stored on the Clover box. This browser doesn’t keep a copy.'

// `days` is how long it may still take.
export function fullSay(part: number, days: number | undefined): { say: string; more: string } {
  const left = days === undefined ? '' : `Space for about ${days < 14 ? many(Math.max(1, days), 'more day') : many(Math.round(days / 7), 'more week')}. `
  return { say: `Clover box storage is ${percent(part)} full`, more: `${left}When it’s full, new entries stay on each phone. To free space, download a backup, then reset the box.` }
}
export const isFull = { say: 'Clover box storage is full', more: 'New entries stay on this phone. To free space, download a backup, then reset the box.' }

// ---- Putting a backup back ----

export const restoreWords = {
  pick: 'Restore from a backup', pickMore: 'Adds the entries from a backup file to the Clover box. What’s already on it stays, and you can review the changes first.', choose: 'Choose file',
  noFile: 'No backup file? Another phone in your family may still have all entries. Open the Clover app on it and follow the steps there.',
  reading: 'Reading file…', comparing: 'Comparing with the Clover box…', inFile: 'In the file', onPhone: 'On this phone', onClover: 'On the Clover box',
  add: 'Restore entries', addAnyway: 'Restore anyway', other: 'Choose another file', retry: 'Try again', done: 'Done', stop: 'Pause restore', goOn: 'Continue', leave: 'End restore', notNow: 'Cancel',
  goes: 'Keep the app open. If you close it, the restore continues the next time you open it.', waits: 'The Clover box is offline. The restore continues when it reconnects.', compares: 'Comparing…', file: 'Backup file', copy: 'This phone’s copy', stay: 'Keep this page open until the restore is finished',
  nobody: 'Add as a new person', notMe: 'My name isn’t on the list', whoAreYou: 'Choose your name', whoMore: 'Names from the backup', inIt: 'This person is in the backup. Choose who it is on the Clover box.', onIt: 'This person is on this phone. Choose who it is on the Clover box.', leaveOut: 'Skip these entries',
  photos: 'Choose photo backup',
} as const

export const notAFile = {
  notBackup: { say: 'This isn’t a Clover backup', more: 'Backup files start with “clover-” and end with “.jsonl”' },
  unreadable: { say: 'Couldn’t read this file', more: 'If it’s in the cloud, save it to this phone first' },
  newer: { say: 'This backup is from a newer version', more: 'Update the Clover box, then try again' },
  tooLarge: { say: 'This file is too large', more: 'Backup files start with “clover-” and end with “.jsonl”' },
}
export function unready(why: Exclude<Unready['why'], 'trouble' | 'changed'>): { say: string; more: string } {
  switch (why) {
    case 'notAllowed': return { say: 'Only a parent can restore a backup', more: 'Ask a parent to do it on their phone' }
    case 'otherClover': return { say: 'This is a different Clover box', more: 'Nothing was restored' }
    case 'nothing': return { say: 'This phone has no entries to restore', more: '' }
    case 'erasing': return { say: 'The Clover box is being reset', more: 'Try again in a few minutes' }
    case 'restoring': return { say: 'A restore is already in progress', more: 'Wait until it’s finished, then try again' }
  }
}
export const cantAsk = { say: 'The Clover box isn’t responding', more: 'Nothing was changed. Check that it’s plugged in, then try again.' }

export const addsSay = (n: number, back: boolean, local: Local) =>
  (n ? `${count(n, 'entry', local)} to restore` : `All entries ${back ? 'on this phone' : 'in this file'} are already on the Clover box`)

export const troubleSay = (trouble: 'cutShort' | 'damaged', n: number, local: Local): { say: string; more: string } => ({
  say: trouble === 'cutShort' ? 'This file is incomplete' : 'This file is damaged',
  more: `${n ? `${count(n, 'entry', local)} can be restored` : 'It has no new entries'}. If you have another copy, use that.`,
})

// What else is good to know before it starts, the most important first
export function planSay({ fresh, newer, same, gone, names, leftOut, unknown, waiting }: Sums & { unknown: number; waiting: number }, unreadable: number, local: Local): string[] {
  return lines(
    unreadable > 0 && `${count(unreadable, 'line', local)} can’t be read`,
    some(unknown, 'entry needs a newer version of Clover and will be skipped', 'entries need a newer version of Clover and will be skipped', local),
    some(leftOut, 'entry is for someone who can’t be added and will be skipped', 'entries are for someone who can’t be added and will be skipped', local),
    some(newer, 'entry will be updated', 'entries will be updated', local),
    some(waiting, 'entry that wasn’t synced is included', 'entries that weren’t synced are included', local),
    names > 0 && 'Names and settings that are missing on the Clover box will be added',
    fresh > 0 && some(same, 'entry is already on the Clover box', 'entries are already on the Clover box', local),
    some(gone, 'entry was deleted and stays deleted', 'entries were deleted and stay deleted', local),
  )
}
// Who somebody in the file is here, when that isn't plain, and then everybody who is new
export function matchesSay(all: readonly Match[]): string[] {
  const named = all.filter(({ name, to }) => name && to !== null)
  const others = named.filter(({ name, toName }) => toName && toName !== name)
  const fresh = named.filter(({ toName, why }) => !toName && (why === 'free' || why === 'moved')).map(({ name }) => name)
  const last = fresh.pop()
  return lines(
    ...others.map(({ name, toName }) => `${name} is ${toName} on the Clover box`),
    last !== undefined && (fresh.length ? `${fresh.join(', ')} and ${last} will be added` : `${last} will be added`),
  )
}
export const whoIs = (name: string) => `Who is ${name}?`

export const addingSay = (n: number, sums: Sums | undefined, local: Local) =>
  (!sums ? `${count(n, 'entry', local)} restored`
  : sums.fresh ? `${number(n, local)} of ${count(sums.fresh, 'entry', local)} restored`
  : sums.newer ? 'Updating entries' : 'Nothing to restore')
// `sofar` is how many are back.
export function pausedSay(why: Pausing, sofar: string): { say: string; more: string } {
  switch (why) {
    case 'stopped': return { say: sofar, more: 'Restore paused. If you end it, the restored entries stay on the Clover box.' }
    case 'full': return { say: 'Clover box storage is full', more: `${sofar}. The rest is still in the backup.` }
    case 'damaged': return { say: 'Clover box storage is damaged', more: `${sofar}. The rest is still in the backup.` }
    case 'notSaving': return { say: 'The Clover box can’t save right now', more: `${sofar}. Restart the box, then continue.` }
    case 'notAllowed': return { say: 'Only a parent can restore a backup', more: `${sofar}. This phone no longer has full access.` }
    case 'otherClover': return { say: 'This is a different Clover box', more: 'The restore was started on another one and can’t continue here' }
    case 'failed': return { say: 'Restore interrupted', more: `${sofar}. Tap Continue to try again.` }
  }
}
// One that was still going in the file, while another one runs here
export const neverEnded = ({ versions }: Row, now: number, local: Local) => {
  const one = versions[versions.length - 1]!
  return { say: `This ${titleInside(one)} has no end time`, more: `Started ${when(one.at, now, local)}. Choose how long it lasted.` }
}

export const addedSay = (n: number, local: Local) => (n ? `${count(n, 'entry', local)} restored` : 'Nothing to restore')
export function tallySay({ newer, stayed, leftOut, refused }: Came, thinned: number, local: Local): string[] {
  return lines(
    newer > 0 && `${count(newer, 'entry', local)} updated`,
    stayed > 0 && `${count(stayed, 'entry', local)} unchanged`,
    thinned > 0 && `${count(thinned, 'entry', local)} restored without the full edit history`,
    leftOut > 0 && `${count(leftOut, 'entry', local)} skipped`,
    refused > 0 && `${count(refused, 'entry', local)} couldn’t be added:`,
  )
}
export const lackingSay = (n: number) => `${many(n, 'photo')} ${n === 1 ? 'isn’t' : 'aren’t'} on this phone. To add ${n === 1 ? 'it' : 'them'}, choose a photo backup.`
export function photosSay({ added, known, strange }: { added: number; known: number; strange: number }): { say: string; more: string } {
  return {
    say: added ? `${many(added, 'photo')} added to this phone` : known ? 'Already on this phone' : 'No Clover photos in this file',
    more: added && known ? `${many(known, 'photo')} already on this phone` : strange && !added && !known ? 'If these photos are from Clover, restore the entries first' : '',
  }
}

// ---- Starting over ----

export const startWords = {
  say: 'Reset the Clover box?', more: 'This erases all data on it for everyone. It can’t be undone.', away: 'It has to be online to be reset. Check that it’s plugged in and this phone is on your home Wi-Fi.',
  goes: 'Erased', stays: 'Kept',
  download: 'Download backup first', goOn: 'Continue to erase', without: 'Continue to erase without a backup', noPhotos: (n: number) => `Continue to erase without the ${n > 1 ? 'photos' : 'photo'}`,
  hold: 'Erase all data', holdMore: 'Hold the button for 2 seconds to erase', tapMore: 'Tapping the button erases all data for everyone', erase: 'Erase all data', cant: 'I can’t hold the button',
  erasing: 'Erasing…', erasingMore: 'This takes a few minutes. You can close this page.', wait: 'Connecting…',
  done: 'The Clover box was reset', doneMore: 'All data on the box and on this phone was erased. Downloaded files are kept, and other phones still show the entries already on them.', again: 'Set up Clover again',
  handOn: 'To also erase the Wi-Fi settings, for example before giving the box away, open the Terminal app (PowerShell on Windows) on the computer you used to set it up, and type this in Clover’s folder:', command: 'python3 tools/v2.py upload --erase',
  name: 'Your name', nameSay: 'What’s your name?',
} as const
export const holdTo = (name: string) => `Hold to ${lower(name)}`
export const goesSay = (n: number, photos: number, left: number, local: Local) => [
  `${n > 1 ? `All ${count(n, 'entry', local)}` : 'All entries'}, including letters and milestones`, ...(left ? [`${unsynced(left, local)}, which a backup doesn’t have`] : []), 'Names, birth dates, contacts, care notes and what you track', 'Room history', 'Access for all other phones, which then have to join again', `This phone’s copy${photos ? ` and ${many(photos, 'photo')}` : ''}`,
]
export const staysSay = (lit: boolean) => ['Downloaded backups', `Wi-Fi${lit ? ', light' : ''} and quiet hours settings`, 'Access for this phone', 'Copies and photos on other phones']
export const photosApart = (n: number) => `The ${n > 1 ? `${n} photos on this phone aren’t` : 'photo on this phone isn’t'} in the backup.`
export const photosToo = (n: number) => `Download ${n > 1 ? `the ${n} photos` : 'the photo'}`
export function notErased(why: 'late' | 'restoring' | 'unsure' | 'damaged' | 'no'): { say: string; more: string } {
  switch (why) {
    case 'late': return { say: 'The Clover box wasn’t reset', more: 'It has to be confirmed within a minute. Nothing was erased. Try again.' }
    case 'restoring': return { say: 'A restore is in progress', more: 'Nothing was erased. End the restore first.' }
    case 'unsure': return { say: 'The Clover box didn’t respond', more: 'The reset may have started. Check again in a minute.' }
    case 'damaged': return { say: 'The Clover box can’t read its storage', more: 'Nothing was erased. Restart the box, then try again.' }
    case 'no': return { say: 'The Clover box didn’t respond', more: 'Nothing was erased. Try again.' }
  }
}

// ---- Another Clover ----

export const otherWords = {
  erased: 'The Clover box was reset', different: 'This is a different Clover box',
  erasedMore: 'A parent erased all data on it.', againMore: 'To restore entries from this phone, join again.', again: 'Join again',
  differentMore: 'If this is your family’s new Clover box, restore your entries. If you’re visiting, just close this page.',
  back: 'Restore entries', download: 'Download backup', fresh: 'Delete data from this phone',
  freshSay: 'Delete data from this phone?', freshMore: 'This deletes the entries and photos on this phone. You can then join this Clover box.', freshHold: 'Delete from this phone', keep: 'Cancel',
  helper: 'Ask a parent for access', visiting: 'Your own Clover box isn’t affected. To use this one, ask to join.', join: 'Join this Clover box',
} as const
export const stillHas = (n: number, local: Local) => `This phone still has ${count(n, 'entry', local)}.`
export const stillWaiting = (n: number, local: Local) => `${count(n, 'entry', local)} not synced. The backup includes ${n === 1 ? 'it' : 'them'}.`
