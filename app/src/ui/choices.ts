// What this phone chose for itself. Nobody else sees it, and Clover doesn't know.
import { effect, signal } from '@preact/signals'

export const looks = ['hills', 'bloom', 'blocks'] as const
export type LookName = (typeof looks)[number]

export interface Choices {
  look: LookName | null // Null until someone picks one, on the first visit
  clock: 'phone' | '12' | '24'
  hand: 'right' | 'left'
  night: 'amber' | 'red'
  text: 'phone' | 'larger' | 'largest'
}
const first: Choices = { look: null, clock: 'phone', hand: 'right', night: 'amber', text: 'phone' }
const place = 'clover.choices' // `first.ts` reads it too, before anything is drawn.

function read(): Choices {
  try {
    const kept = JSON.parse(localStorage.getItem(place) ?? '{}') as Partial<Choices>
    return { ...first, ...kept, look: looks.find((one) => one === kept.look) ?? null }
  } catch {
    return first
  }
}

export const choices = signal(read())

export function choose(change: Partial<Choices>) {
  choices.value = { ...choices.value, ...change }
  try {
    localStorage.setItem(place, JSON.stringify(choices.value))
  } catch {
    // Private windows may not keep it. It still holds until the page closes.
  }
}

const twelveHere = () => /h1[12]/.test(new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle ?? '')
export const twelveHours = ({ clock }: Choices) => (clock === 'phone' ? twelveHere() : clock === '12')

// The styles read them from the page itself.
export const showChoices = () => effect(() => {
  const { look, hand, night, text } = choices.value
  Object.assign(document.documentElement.dataset, { look: look ?? 'hills', hand, amber: night, text })
})
