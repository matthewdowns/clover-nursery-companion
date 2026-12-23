// What each look is called. A look without words here doesn't compile.
import type { LookName } from '../ui/choices.ts'

export const lookWords: Record<LookName, { name: string; note: string }> = {
  hills: { name: 'Hills', note: 'The day as a landscape. Each feed leaves a light on the hills.' },
  bloom: { name: 'Bloom', note: 'The day as a flower. Each feed opens a petal.' },
  blocks: { name: 'Blocks', note: 'The day in big blocks, with the largest words.' },
}
