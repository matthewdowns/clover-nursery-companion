// The core, wired to a browser. Screens import from here only.
import { Api } from './api.ts'
import { openDb } from './db.ts'
import { openStream, openTabs } from './live.ts'
import { Clover } from './store.ts'

export async function openClover(): Promise<Clover> {
  let factory: IDBFactory | undefined
  try {
    factory = window.indexedDB
  } catch {
    // Some browsers throw instead of leaving it out. `storage` says that nothing is kept.
  }
  const clover = new Clover({ api: new Api(), db: await openDb(factory), tabs: openTabs, openStream })
  const look = () => clover.sync.setVisible(document.visibilityState === 'visible')
  document.addEventListener('visibilitychange', look)
  // Safari can bring back a whole page without a visibility event.
  window.addEventListener('pagehide', () => clover.sync.setVisible(false))
  window.addEventListener('pageshow', look)
  window.addEventListener('online', () => void clover.sync.poke('hello'))
  look()
  await clover.open()
  return clover
}

export { ApiError, type ErrorCode, type PersonAccess } from './api.ts'
export type { StorageState } from './keep.ts'
export { canRun, childrenOf, isFeed, kinds, type SingleKind } from './kinds.ts'
export type { Held, SaveState, Seen, Waiting } from './model.ts'
export { membersOf } from './shared.ts'
export type { Clover, Outcome, Receipt, Refusal } from './store.ts'
export type { Access, Link, Records, SyncState } from './sync.ts'
export { civil, dayAt, dayBeside, dayNamed, fixedZone, phoneZoneSetting, typedTime, utcOf, type Day, type Zone } from './time.ts'
export { elapsedMinutes, maybeForgotten, minutesBetween, sideSeconds } from './timers.ts'
export type * from './types.ts'
export {
  american, metric, readLength, readTemperature, readVolume, readWeight, showLength, showTemperature, showVolume, showWeight,
  type Read, type Shown, type ShownTemperature, type Units,
} from './units.ts'
