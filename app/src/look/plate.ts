// What the Book's pictures are drawn from: a single day, a month or a whole year. Each one is drawn a day at a time, so
// that whoever draws a long one can stop for a breath in between.
import type { Shape } from './bloom.ts'
import type { Span } from './day.ts'

// Hours count from the day's own start. What was logged shortly before and after it is here too, for hills that reach over.
export interface PlateDay {
  start: number // The hour on the clock when the day begins
  until: number // Nothing is known after this hour.
  feeds: readonly { t: number; to: number; shape: Shape }[]
  sleeps: readonly Span[]
}

// 0 to 1 for each day, as they come one after another
export type Come = (i: number) => number
export const allHere: Come = () => 1

export type Drawing = Generator<void, void>
export const wholly = (drawing: Drawing) => { for (const _ of drawing); }

export const inside = ({ sleeps, until }: PlateDay): Span[] =>
  sleeps.flatMap(([from, to]) => (from < until && to > 0 ? [[Math.max(0, from), Math.min(until, to)] as const] : []))
export const fedOn = ({ feeds, until }: PlateDay) => feeds.filter(({ t }) => t >= 0 && t < until)
