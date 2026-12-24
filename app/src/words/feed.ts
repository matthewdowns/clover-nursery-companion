// The first feed, and how much was in the bottle

export const feedAsk = {
  how: (name = '') => (name ? `Feed ${name}` : 'Feed'),
  left: 'Left side', right: 'Right side', bottle: 'Bottle', tube: 'Tube',
} as const

export const amountAsk = {
  bottle: (name = '') => (name ? `Bottle for ${name}` : 'Bottle'),
  tube: (name = '', several = false) => (several ? `Tube feed for ${name}` : 'Tube feed'), lately: 'Recent', done: 'Done',
  save: (amount: string) => `Save ${amount}`,
} as const
