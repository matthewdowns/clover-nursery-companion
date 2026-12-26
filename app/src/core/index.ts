// The core, wired to a browser. Screens import from here only.
import { Api } from './api.ts'
import { openDb } from './db.ts'
import { takeCode } from './link.ts'
import { openStream, openTabs } from './live.ts'
import { PhotoBox } from './photos.ts'
import { Shelf } from './shelf.ts'
import { Clover } from './store.ts'

const jotted = 'clover.jotted'
const words = {
  read: () => localStorage.getItem(jotted),
  write: (text: string | null) => (text === null ? localStorage.removeItem(jotted) : localStorage.setItem(jotted, text)),
}

export async function openClover(): Promise<Clover> {
  const code = takeCode(window)
  let factory: IDBFactory | undefined
  try {
    factory = window.indexedDB
  } catch {
    // Some browsers throw instead of leaving it out. `storage` says that nothing is kept.
  }
  const clover = new Clover({ api: new Api(), db: await openDb(factory), shelf: new Shelf(factory), photos: new PhotoBox(factory), tabs: openTabs, openStream, words })
  const look = () => clover.sync.setVisible(document.visibilityState === 'visible')
  document.addEventListener('visibilitychange', look)
  // Safari can bring back a whole page without a visibility event.
  window.addEventListener('pagehide', () => clover.sync.setVisible(false))
  window.addEventListener('pageshow', look)
  window.addEventListener('online', () => void clover.sync.poke('hello'))
  look()
  await clover.open()
  // A link opened in a tab that's here already only changes the part after the #.
  const follow = (first: string | null = null) => {
    const next = takeCode(window) ?? first
    if (next) void clover.useCode(next)
  }
  window.addEventListener('hashchange', () => follow())
  follow(code)
  return clover
}

export { ApiError, type ErrorCode, type PersonAccess } from './api.ts'
export { addressOf } from './link.ts'
export {
  mostFileBytes, readBackup, type Backup, type BackupFile, type BackupOptions, type PhoneBackup, type ReadResult,
} from './backup.ts'
export type { StorageState } from './keep.ts'
export { canRun, childrenOf, isFeed, kinds, type SingleKind } from './kinds.ts'
export { edited, partsBetween } from './model.ts'
export type { Held, SaveState, Seen, Waiting } from './model.ts'
export { photoName, photoSize, takenAt, type NewPhoto, type Photo, type PhotoBox } from './photos.ts'
export type { Choices, Match, Plan, Summary } from './plan.ts'
export type { Ready, Restorer, Restoring, Unready } from './restore.ts'
export {
  childOf, contactsOf, familyColourOf, familyColours, familyOf, flowerColours, flowerShapes, howToOf, longestMark, membersOf, offOf, personOf, usualRoom, waysToFeed,
  type Card, type Child, type Contact, type Contacts, type Family, type FamilyColour, type FlowerColour, type FlowerShape, type Members,
  type Person, type WayToFeed,
} from './shared.ts'
export type { End, Pausing, Row } from './shelf.ts'
export type { Clover, CopyState, LinkJoin, Outcome, Receipt, Refusal, StartedOver } from './store.ts'
export type { Access, Link, Records, SyncState } from './sync.ts'
export { unzip, zip, type Packed } from './zip.ts'
export { civil, dayAt, dayBeside, dayNamed, fixedZone, phoneZoneSetting, typedTime, utcNear, utcOf, type Day, type Zone } from './time.ts'
export { maybeForgotten, minutesBetween, minutesFrom, sideMinutes } from './timers.ts'
export type * from './types.ts'
export {
  addVolumes, american, metric, readLength, readTemperature, readVolume, readWeight, showLength, showTemperature, showVolume, showWeight,
  stepVolume, type Read, type Shown, type ShownTemperature, type Units,
} from './units.ts'
