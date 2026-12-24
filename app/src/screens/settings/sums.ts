// The small sums behind these pages

// "06:30", as a phone's own clock writes it, and minutes after midnight
export const minutesOf = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5))
export const clockOf = (minutes: number) => [Math.floor(minutes / 60), minutes % 60].map((one) => String(one).padStart(2, '0')).join(':')

// Clover keeps whole meters, and a few feet make the same one. A round number is most likely what someone typed, so a mile
// high is 5,280 feet, and not 5,279.
const foot = 0.3048
export const inMeters = (feet: number) => Math.round(feet * foot)
export function inFeet(meters: number): number {
  const feet = Math.round(meters / foot)
  return [feet - 2, feet - 1, feet + 1, feet + 2].find((one) => one % 10 === 0 && inMeters(one) === meters) ?? feet
}

export const inF = (celsius: number) => Math.round(celsius * 1.8 + 32)
export const inC = (fahrenheit: number) => Math.round((fahrenheit - 32) / 0.18) / 10

// What Clover adds to its thermometer, once another one beside it says `other`. It keeps tenths of a degree Celsius.
export const offsetFor = (offset: number, says: number, other: number) => Math.round((offset + other - says) * 10) / 10

// Hours after noon, so that a night is in one piece, and where quiet hours lie in such a day
export const afterNoon = (minutes: number) => ((minutes + 720) % 1440) / 60
export function quietIn(from: number, to: number): [from: number, to: number][] {
  const [start, end] = [afterNoon(from), afterNoon(to) || 24]
  return start < end ? [[start, end]] : [[0, end], [start, 24]]
}

// What logs from outside the app, for a sticker on an Android phone and for a script
const at = (address: string, path: string) => `http://${address}/api/v2/${path}`
export const logAt = (address: string) => at(address, 'log')
export const askAt = (address: string, about: string) => at(address, `say?about=${about}`)
const curl = (url: string, key: string, body?: string) => `curl ${url} -H "Authorization: ${key || 'YOUR KEY'}"${body ? ` -d '${body}'` : ''}`
export const stickerCommand = (address: string, key: string) => curl(logAt(address), key, '{"what": "{{what}}", "source": "nfc"}')
export const scriptCommand = (address: string, key: string, word: string) => curl(logAt(address), key, JSON.stringify({ what: word, ...(word === 'note' ? { text: 'Hello' } : {}) }).replace(/([:,])/g, '$1 '))
export const readCommand = (address: string, key: string) => curl(at(address, 'now'), key)

const same = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other)
export const includes = <T>(list: readonly T[], one: T) => list.some((is) => same(is, one))
// Another phone may have changed the list meanwhile. So a change says which one it's about, and not where that stood.
export function swapped<T>(list: readonly T[], was: T | undefined, is?: T): T[] {
  const at = list.findIndex((one) => same(one, was))
  if (at >= 0) return [...list.slice(0, at), ...(is ? [is] : []), ...list.slice(at + 1)]
  return is && !includes(list, is) ? [...list, is] : [...list]
}
export const putBackAt = <T>(list: readonly T[], at: number, one: T): T[] => (includes(list, one) ? [...list] : [...list.slice(0, at), one, ...list.slice(at)])
