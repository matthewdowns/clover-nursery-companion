// Clover's settings, as a new one has them, and what each may be
import { round } from '../src/core/kinds.ts'
import { posixZone } from '../src/core/time.ts'
import type { Settings } from '../src/core/types.ts'

export const firstSettings: Omit<Settings, 'zone'> = {
  quietStartMinute: 1140, quietEndMinute: 420, darkLux: 5, lightLux: 15, altitudeM: 0, temperatureOffsetC: 0, nightLimitPercent: 7,
  wifiBand: 'auto', airedAt: 0, nightLight: 'off', nightLightLevel: 16, feedingGlow: 'off',
}

type Check = (value: any) => boolean
const number = (low: number, high: number, decimals = 0): Check => (value) =>
  typeof value === 'number' && value >= low && value <= high && round(value, decimals) === value
const choice = (...of: string[]): Check => (value) => of.includes(value)
const text = (value: unknown, most: number) => typeof value === 'string' && new TextEncoder().encode(value).length <= most

const checks: Record<keyof Settings, Check> = {
  zone: (zone) => text(zone?.name, 47) && text(zone.rule, 63) && posixZone(zone.rule) !== null,
  quietStartMinute: number(0, 1439),
  quietEndMinute: number(0, 1439),
  darkLux: number(0.1, 1000, 1),
  lightLux: number(0.1, 1000, 1),
  altitudeM: number(-400, 5000),
  temperatureOffsetC: number(-10, 10, 1),
  nightLimitPercent: number(1, 7),
  wifiBand: choice('auto', '2.4', '5'),
  airedAt: number(0, 4000000000),
  nightLight: choice('off', 'on'),
  nightLightLevel: number(10, 100),
  feedingGlow: choice('off', 'on'),
}

// Clover's words for the first one it can't use, or null
export function wrongSetting(wish: object, settings: Omit<Settings, 'zone'>): string | null {
  const wrong = (name: string) => `That can't be used for "${name}".`
  for (const [name, value] of Object.entries(wish)) {
    const check = checks[name as keyof Settings]
    if (!check) return "There's no such setting."
    if (!check(value)) return wrong(name)
  }
  const { darkLux, lightLux } = { ...settings, ...wish }
  return darkLux < lightLux ? null : wrong('darkLux')
}
