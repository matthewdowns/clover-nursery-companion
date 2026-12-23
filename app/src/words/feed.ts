// The first feed, and how much was in the bottle
import { of } from './children.ts'

export const feedAsk = {
  how: (name = '') => `How is ${name || 'the baby'} feeding?`,
  left: 'Left side', right: 'Right side', bottle: 'Bottle', tube: 'Tube',
  remembers: 'Clover remembers it for the next one.',
} as const

export const amountAsk = {
  bottle: (name = '') => (name ? `How much did ${name} drink?` : 'How much was it?'),
  tube: (name = '', several = false) => (several ? `How much in ${of(name)} tube?` : 'How much in the tube?'), lately: 'Lately', done: 'Done',
  save: (amount: string) => `Save ${amount}`,
} as const
