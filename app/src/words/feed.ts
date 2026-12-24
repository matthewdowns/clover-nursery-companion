// The first feed, and how much was in the bottle

export const feedAsk = {
  how: (name = '') => (name ? `Feed ${name}` : 'Feed'),
  left: 'Start left side', right: 'Start right side', bottle: 'Log bottle', tube: 'Log tube feed',
} as const

export const amountAsk = {
  bottle: (name = '') => (name ? `Bottle for ${name}` : 'Bottle'),
  tube: (name = '', several = false) => (several ? `Tube feed for ${name}` : 'Tube feed'),
  change: (amount: string) => `Change ${amount}`, fix: (time: string, what: string) => `Change the ${time} ${what}`, lately: 'Earlier amounts',
  save: (amount = '') => `Save ${amount}`.trim(),
  // In place of Save
  tooHigh: (what: string) => `This number is too high for one ${what}. Check it.`, tooFine: 'Use tenths or quarters, such as 3.1 or 3.25',
} as const
