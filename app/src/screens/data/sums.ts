// What a backup comes down to for a family. The core counts names and settings as entries too, but nobody would call them
// that, so here they're kept apart. What's said before it starts then agrees with what's said while it goes and at the end.
import type { Entry, Ready, Restoring } from '../../core/index.ts'
import { isSetting } from './days.ts'

export interface Sums {
  fresh: number // Missing here
  newer: number // Here, but the backup goes on from there
  same: number // Here, and they stay as they are
  gone: number // Removed here, and they stay removed
  names: number // Names and settings that come along
  // As the core counts them, with everything
  adds: number
  updates: number
  leftOut: number
}

export function sumUp({ items, here, summary: { adds, updates, leftOut, gone } }: Pick<Ready, 'items' | 'here' | 'summary'>): { fresh: Entry[]; sums: Sums } {
  const fresh: Entry[] = []
  const sums = { newer: 0, same: 0, gone, names: 0, adds, updates, leftOut }
  for (const { id, kind, was, versions, mayWin } of items) {
    const last = versions[versions.length - 1]!
    const goesOn = !!was && (mayWin || (was < last.rev && versions.some(({ rev }) => rev === was || rev === was + 1)))
    if (kind && isSetting(kind)) sums.names += !was || goesOn ? 1 : 0
    else if (goesOn) sums.newer++
    else if (last.removed) continue
    else if (!was) fresh.push(last)
    else if (here.entries.get(id)?.removed) sums.gone++
    else sums.same++
  }
  return { fresh, sums: { ...sums, fresh: fresh.length } }
}

export interface Came {
  back: number
  newer: number
  stayed: number
  refused: number
  leftOut: number
}
// What has come of it, by what Clover said it took. How far it is through the file says little, since most of that may have
// been here before. Names and settings go first. Without the sums nobody knows which is which.
export function cameOf({ added, updated, here, kept, refused, leftOut }: Restoring['tally'], sums: Sums | undefined): Came {
  if (!sums) return { back: added, newer: updated, stayed: here + kept, refused, leftOut }
  const back = Math.max(0, added - (sums.adds - sums.fresh))
  const newer = Math.max(0, updated - (sums.updates - sums.newer))
  // Each one ends in one way, so once it's over the others all stayed.
  const stayed = Math.max(0, sums.fresh + sums.newer + sums.same - back - newer - refused - (leftOut - sums.leftOut))
  return { back, newer, stayed, refused, leftOut }
}
