// What each look is called. A look without words here doesn't compile.
import type { LookName } from '../ui/choices.ts'

export const lookWords: Record<LookName, { name: string; note: string }> = {
  hills: { name: 'Hills', note: 'The day as a landscape. Each glowing dot is a feed.' },
  bloom: { name: 'Bloom', note: 'The day as a clock face. Each petal is a feed.' },
  blocks: { name: 'Blocks', note: 'Large tiles and large text' },
}

// The pictures to choose from show made-up numbers.
export const exampleWords = { awake: 'Awake', diaper: 'Diaper', note: 'The pictures show an example day' }

// What Today's picture shows. It stands over the picture while a finger is on it, and is a note the first time.
export type Mark = 'up' | 'down' | 'dot' | 'petal' | 'arc' | 'bar' | 'line'
export const pictureWords: Record<LookName, { marks: readonly (readonly [Mark, string])[]; note: string }> = {
  hills: { marks: [['up', 'Awake'], ['down', 'Asleep'], ['dot', 'Feed']], note: 'Front row: the last 24 hours. High is awake, low is asleep, lights are feeds, and the white dot is now' },
  bloom: { marks: [['petal', 'Feed'], ['arc', 'Sleep'], ['dot', 'Diaper']], note: 'The flower shows the last 12 hours: petals are feeds, arcs are sleep, dots are diapers' },
  blocks: { marks: [['bar', 'Sleep'], ['line', 'Feed']], note: 'The strip shows the last 24 hours: bars are sleep, lines are feeds' },
}
