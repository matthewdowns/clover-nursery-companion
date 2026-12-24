// The first feed, and how much was in the bottle

export const feedAsk = {
  how: (name = '') => (name ? `Feed ${name}` : 'Feed'),
  left: 'Start left side', right: 'Start right side', bottle: 'Log bottle', tube: 'Log tube feed',
} as const

export const amountAsk = {
  bottle: (name = '') => (name ? `Bottle for ${name}` : 'Bottle'),
  tube: (name = '', several = false) => (several ? `Tube feed for ${name}` : 'Tube feed'),
  // These save at once. The button below waits for digits.
  lately: (logged: boolean) => (logged ? 'Change to an earlier amount' : 'Log an amount again'),
  save: (amount = '') => `Save ${amount}`.trim(),
} as const
