// A reading as a thermometer shows it. Nothing here says what it means.
export type Scale = 'C' | 'F'

const wholes = (typed: string, unit: Scale) => (unit === 'F' && typed.startsWith('1') ? 3 : 2)

// "986" is 98.6 and "1004" is 100.4, so nobody has to look for the point.
export function pointed(typed: string, unit: Scale): string {
  const whole = wholes(typed, unit)
  return typed.includes('.') || typed.length <= whole ? typed : `${typed.slice(0, whole)}.${typed.slice(whole)}`
}

export const fits: Record<Scale, RegExp> = { C: /^(\d{0,3}|\d{1,2}\.\d?)$/, F: /^(1\d{0,3}|[02-9]?\d{0,2}|\d{1,3}\.\d?)$/ }

// What a thermometer can show. It only catches a slip of the finger.
export const range: Record<Scale, readonly [number, number]> = { C: [30, 45], F: [86, 110] }
export const inRange = (value: number, unit: Scale) => value >= range[unit][0] && value <= range[unit][1]
export const isWhole = (typed: string, unit: Scale) => typed.includes('.') || typed.length >= wholes(typed, unit)
