// What can be wrong with Clover, and which of it comes first. It only reads what Clover says about itself.
import type { SyncState, TimeQuality } from '../../core/index.ts'
import { nearly } from '../../day/news.ts'

export const partNames = ['pod', 'light', 'voc', 'clock'] as const
export type PartName = (typeof partNames)[number]
type PartState = 'absent' | 'starting' | 'ok' | 'faulty' // Absent: it was never there.

// What `GET health` answers
export interface Health {
  version: string
  upSeconds: number
  restartReason: string
  slowestLoopMicros: number
  timeQuality: TimeQuality
  parts: Record<PartName, { state: PartState; errors: number }>
  power: { millivolts: number; lightCapPercent: number }
  wifi: { address: string | null; signalDbm: number | null }
  storage: {
    state: 'starting' | 'ready' | 'damaged' | 'erasing'
    readOnly: 'no' | 'newer' | 'unreadable'
    entries: number
    used: number
    total: number
    badBytes: number
    lostFiles: number
    missing: number | null
    flashUsed: number
    flashTotal: number
  }
  memory: { free: number; freePsram: number }
}

export type Ill =
  | 'away' | 'waking' | 'erasing' // Nothing else can be known until these are over.
  | 'older' | 'unreadable' | 'damaged' | 'full' | 'notSaving' // Nothing new is saved.
  | 'power' | 'parts' | 'wifi' | 'time' | 'nearlyFull' | 'lost'

export const weakBelow = 4600 // Millivolts, as the firmware judges it
const unmeasured = 1000 // Clover couldn't run on this, so the wire that measures it isn't there.
export const faintBelow = -75 // dBm

export const stopped = ({ parts }: Health) => partNames.filter((one) => parts[one]?.state === 'faulty')

// The most important first. None means that everything is working, and nothing at all that Clover hasn't said yet.
export function ills({ link, records, timeQuality }: Pick<SyncState, 'link' | 'records' | 'timeQuality'>, health: Health | undefined): Ill[] | undefined {
  if (link === 'away') return ['away']
  if (records === 'erasing') return ['erasing']
  if (link === 'waking') return ['waking']
  if (!health) return records === 'damaged' ? ['damaged'] : undefined
  const { storage, power, wifi } = health
  const part = storage.total ? storage.used / storage.total : 0
  const all: [Ill, boolean][] = [
    ['older', storage.readOnly === 'newer'],
    ['unreadable', storage.readOnly === 'unreadable'],
    ['damaged', storage.readOnly === 'no' && (records === 'damaged' || storage.state === 'damaged')],
    ['full', records === 'full'],
    ['notSaving', records === 'notSaving'],
    ['power', power.lightCapPercent < 100 && power.millivolts >= unmeasured],
    ['parts', stopped(health).length > 0],
    ['wifi', wifi.signalDbm !== null && wifi.signalDbm < faintBelow],
    ['time', timeQuality === 'unknown'],
    ['nearlyFull', records !== 'full' && part >= nearly],
    ['lost', !!storage.missing || storage.badBytes > 0 || storage.lostFiles > 0],
  ]
  return all.flatMap(([ill, is]) => (is ? [ill] : []))
}

// How many of three waves a network gets, as in "Strong", "Fair" and "Weak"
export const waves = (signal: number | null) => (signal === null ? 0 : signal >= -60 ? 3 : signal >= faintBelow ? 2 : 1)

// How long until Clover is full, in days, if it goes on filling as it has. Undefined while that's anyone's guess.
export function daysLeft({ used, total }: { used: number; total: number }, days: number): number | undefined {
  return days < 14 || !used ? undefined : Math.floor(((total - used) / used) * days)
}
