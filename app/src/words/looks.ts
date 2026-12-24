// What each look is called. A look without words here doesn't compile.
import type { LookName } from '../ui/choices.ts'

export const lookWords: Record<LookName, { name: string; note: string }> = {
  hills: { name: 'Hills', note: 'The day as a landscape. Each light is a feed.' },
  bloom: { name: 'Bloom', note: 'The day as a clock face. Each petal is a feed.' },
  blocks: { name: 'Blocks', note: 'Large tiles and large text.' },
}
