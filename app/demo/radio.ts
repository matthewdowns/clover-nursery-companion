// Clover's Wi-Fi: what's around it, and how joining a network goes. Both take a moment, as they do on a real one.
import type { Wifi, WifiName, WifiNetworks, WifiResult } from '../src/core/types.ts'

const around: WifiNetworks['networks'] = [
  { ssid: 'Oak House', signal: -55, open: false },
  { ssid: 'Oak House guests', signal: -58, open: true },
  { ssid: 'Caf\ufffd', bytes: 'Q2Fm6Q==', signal: -71, open: false }, // Its name isn't plain text.
  { ssid: 'Blackbird', signal: -78, open: false },
  { ssid: 'Upstairs neighbors', signal: -84, open: false },
]
const scanTakes = 2000
const tryTakes = 4000
const freshFor = 15 // Seconds

const size = (text: string) => new TextEncoder().encode(text).length

export class Radio {
  network: WifiName | null = { ssid: 'Oak House' }
  #try: Wifi['try'] = null
  #scanning = false
  #scannedAt: number | null = null
  #now: () => number
  #later: (ms: number, act: () => void) => void

  constructor(now: () => number, later: (ms: number, act: () => void) => void) {
    this.#now = now
    this.#later = later
  }

  // It leaves its old network for a try.
  get trying() {
    return this.#try?.result === 'joining'
  }

  read(hotspot: Wifi['hotspot']): Wifi {
    const connected = !this.trying
    const network = this.network && { ...this.network, connected, signal: connected ? -55 : null, address: connected ? '192.168.1.50' : null }
    return { network, try: this.#try, hotspot }
  }

  networks(): WifiNetworks {
    const age = this.#scannedAt === null ? null : this.#now() - this.#scannedAt
    if (!this.#scanning && !this.trying && (age === null || age > freshFor)) {
      this.#scanning = true
      this.#later(scanTakes, () => {
        this.#scanning = false
        this.#scannedAt = this.#now()
      })
    }
    return { scanning: this.#scanning, age, networks: age === null ? [] : around }
  }

  // Clover's words for what can't be used, or null once the try is under way
  join({ ssid, bytes, password }: { ssid?: unknown; bytes?: unknown; password?: unknown }): string | null {
    const name = bytes ?? ssid
    if (typeof name !== 'string' || !name || (bytes === undefined && size(name) > 32)) return 'The network name must be 1 to 32 characters.'
    if (password !== undefined && (typeof password !== 'string' || size(password) < 8 || size(password) > 63)) {
      return 'The password must be 8 to 63 characters.'
    }
    const found = around.find((one) => (one.bytes ?? one.ssid) === name)
    const network: WifiName = { ssid: found?.ssid ?? (bytes === undefined ? name : '?'), ...(bytes === undefined ? {} : { bytes: name }) }
    // Any password will do, unless it says that it's wrong.
    const result: WifiResult = !found ? 'not_found' : found.open || (password && !/wrong/i.test(password)) ? 'joined' : 'wrong_password'
    const attempt = (this.#try = { ...network, result: 'joining' as WifiResult })
    this.#later(tryTakes, () => {
      if (this.#try !== attempt) return
      this.#try = { ...network, result }
      if (result === 'joined') this.network = network
    })
    return null
  }

  restarted() {
    this.#try = null
    this.#scannedAt = null
  }
}
