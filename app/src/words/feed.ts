// The first feed, and how much was in the bottle

export const feedAsk = {
  how: (name = '') => (name ? `Feed ${name}` : 'Feed'),
  left: 'Start left side', right: 'Start right side', bottle: 'Log bottle', tube: 'Log tube feed',
} as const

export const amountAsk = {
  bottle: (name = '') => (name ? `Bottle for ${name}` : 'Bottle'),
  tube: (name = '', several = false) => (several ? `Tube feed for ${name}` : 'Tube feed'),
  change: (amount: string) => `Change ${amount}`, lately: 'Earlier amounts', tooMuch: 'Too much for one feed',
  save: (amount = '') => `Save ${amount}`.trim(),
} as const
