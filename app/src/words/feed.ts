// The first feed, and how much was in the bottle
import { of } from './children.ts'

export const feedAsk = {
  how: (name = '') => `How is ${name || 'the baby'} feeding?`,
  left: 'Left side', right: 'Right side', bottle: 'Bottle', tube: 'Tube',
  remembers: 'Clover remembers it for the next one.',
} as const

export const amountAsk = {
  bottle: 'How much in the bottle?', tube: 'How much in the tube?',
  whose: (name: string, kind: 'bottle' | 'tube') => `How much in ${of(name)} ${kind}?`, lately: 'Lately', done: 'Done',
  save: (amount: string) => `Save ${amount}`,
} as const
