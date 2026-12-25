// The line on Today of an older child, or of somebody who isn't there yet
import type { Child } from '../core/index.ts'
import type { Log } from '../day/log.ts'
import { details, lower, title } from './entries.ts'
import { ago, monthAndDay, since, type Local } from './time.ts'
import { who } from './today.ts'

// How old they are, or what they had for being ill, as long as that matters
export function onLine(one: Child, { others }: Log, now: number, local: Local, paused = false): string {
  if (!one.born) return one.due ? `due ${monthAndDay(one.due, local)}` : 'not born yet'
  const had = others.findLast((two) => (two.kind === 'temperature' || two.kind === 'medicine') && two.at <= now && now - two.at < 86400)
  if (!had) return who(one, now, local, paused).rest
  return `${[lower(title(had)), details(had, now, local)].filter(Boolean).join(', ')}, ${ago(since(had.at, now) ?? 0)}`
}
