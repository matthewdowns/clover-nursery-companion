// What the app says about Clover itself: how it's doing, what's inside it, and its Wi-Fi. Each sheet opens with a sentence that
// says what's true now, and then what to do.
import { showTemperature, type Room, type WifiResult } from '../core/index.ts'
import { stopped, waves, weakBelow, type Health, type Ill, type PartName } from '../screens/data/health.ts'
import { sentences } from './entries.ts'
import { clockTime, fullDate, long, many, when, type Local } from './time.ts'

export const number = (n: number, { language }: Pick<Local, 'language'>) => n.toLocaleString(/^en\b/.test(language) ? language : 'en-GB')
export const size = (bytes: number) => (bytes < 999_500 ? `${Math.max(1, Math.round(bytes / 1000))} kB` : `${(bytes / 1e6).toFixed(1)} MB`)
// "Wi-Fi", "Clover box" and the name of a file stay on one line.
export const unbroken = (words: string) => words.replace(/Clover box/g, 'Clover\u00a0box').replace(/Wi-Fi|clover-[\w-]+/g, (one) => one.replace(/-/g, '\u2060-\u2060'))
export const percent = (part: number) => `${Math.min(100, Math.floor(part * 100))}%`

// ---- How it's doing ----

export const cloverWords = {
  title: 'Clover box', working: 'The Clover box is working', fine: 'No problems found', wifi: 'Wi-Fi', inside: 'Technical details', front: 'Hide details',
  restart: 'Restart the box', restarting: 'Restarting…', restartMore: 'This takes about 10 seconds. Your entries stay.', restartKeeps: 'A restart takes about 10 seconds. Your entries stay.',
  deaf: 'The Clover box didn’t respond. Try again.', forHelp: 'If somebody helps you with a problem, copy these details and send them.', copy: 'Copy details', copied: 'Copied', update: 'How to update the box',
} as const
export const restartedAt = (utc: number, more: string, local: Local) => sentences(`Restarted at ${clockTime(utc, local)}.`, more)

export const updateWords = {
  title: 'Update the Clover box', who: 'The person who set up the box can do this on a computer.', cantTell: 'The app can’t check for a newer version.',
  steps: [
    'On the computer that was used to set up the box, open the Terminal app (PowerShell on Windows) in Clover’s folder. Type this to get the newest version:',
    'Then type this to send it to the box. It takes 1 to 2 minutes, and the box restarts.',
  ],
  commands: ['git pull', 'python3 tools/v2.py upload --wifi'],
  back: 'Your entries are kept. If the update fails, the box goes back to the version it has now.',
} as const
export const versionSay = (version: string | undefined) => `${updateWords.who} ${version ? `The box has version ${version}. ` : ''}${updateWords.cantTell}`

const partCalled: Record<PartName, string> = {
  pod: 'Air sensor', light: 'Light sensor', voc: 'Air quality sensor', clock: 'Clock',
}

interface About {
  health: Health | undefined
  heardAt: number | null
  now: number
  local: Local
  lit?: boolean // Not if it was built without lights
}
export const startingOver = { say: 'The Clover box is being reset', more: 'This takes a few minutes. Entries can’t be saved until then.' }
export const cantRead = { say: 'The Clover box can’t save', more: 'Some records are damaged. New entries stay on this phone. Download your data, then reset the box.' }

// `more` is what helps to know. `act` is what this phone can do about it.
export function illSay(ill: Ill, { health, heardAt, now, local, lit = true }: About): { say: string; more: string; act?: string } {
  switch (ill) {
    case 'away': return {
      say: 'The Clover box is offline', act: wifiWords.router,
      more: sentences(heardAt !== null && `Last connected ${when(heardAt, now, local)}.`, 'New entries stay on this phone and sync later. Check that the box is plugged in and this phone is on your home Wi-Fi.'),
    }
    case 'waking': return { say: 'The Clover box is starting up', more: 'This takes a few seconds. New entries sync after that.' }
    case 'erasing': return startingOver
    case 'older': return { say: 'Update the Clover box', more: 'New entries stay on this phone until then. The data on the box is from a newer version, so this one can’t add to it.', act: 'How to update' }
    case 'unreadable': return { ...cantRead, act: 'Your data' }
    case 'damaged': return { say: 'The Clover box can’t read its storage', more: 'New entries stay on this phone. Download this phone’s copy of your data, then restart the box.', act: 'Your data' }
    case 'full': return { say: 'Clover box storage is full', more: 'New entries stay on this phone, so other phones don’t show them. To free space, download a backup, then reset the box.', act: 'Your data' }
    case 'notSaving': return { say: 'The Clover box can’t save right now', more: 'New entries stay on this phone. Restart the box to sync them.', act: cloverWords.restart }
    case 'power': return {
      say: 'The Clover box has low power',
      more: sentences(health && health.power.millivolts >= weakBelow && 'The power drops at times.', `Entries are still saved${lit ? ', but the lights are dimmed' : ''}. Try another charger or cable.`),
    }
    case 'parts': {
      const [one, ...others] = health ? stopped(health) : []
      return {
        say: one && !others.length ? `${partCalled[one]} not responding` : 'Some sensors aren’t responding',
        more: 'Entries are still saved. Restart the box. If that doesn’t help, check the sensor’s plug and wires inside it.', act: cloverWords.restart,
      }
    }
    case 'wifi': return { say: 'Weak Wi-Fi at the Clover box', more: 'Entries may sync slowly. Move the router closer to the box.', act: 'Wi-Fi settings' }
    case 'time': return { say: 'The clock in the Clover box isn’t set', more: 'Entries from phones are still saved. Siri and stickers can’t log until the clock is set.', act: 'Set the clock from this phone' }
    case 'nearlyFull': return { say: `Clover box storage is ${percent(health!.storage.used / health!.storage.total)} full`, more: 'New entries are still saved until it’s full. To free space, download a backup, then reset the box.', act: 'Your data' }
    case 'lost': return { say: 'Some entries were lost', more: 'The storage in the Clover box had a fault. This phone may still have them.', act: 'Restore from this phone' }
  }
}

// ---- Inside ----

export const strength = (signal: number | null) => ['Not connected', 'Weak', 'Fair', 'Strong'][waves(signal)]!

const fitted = { ok: 'Working', starting: 'Starting', faulty: 'Not responding', absent: 'Not connected' } as const
const startedBy: Record<string, string> = {
  'power on': 'powered on', 'reset pin': 'reset button', restart: 'restarted', crash: 'crashed',
  watchdog: 'stopped responding', brownout: 'power dropped', USB: 'USB', 'deep sleep': 'deep sleep',
}
const timeFrom = { synced: 'Set from the internet', clock: 'Set from the battery clock', phone: 'Set from a phone', unknown: 'Not set' } as const

export interface Fact {
  name: string
  part?: string // What it says on the part
  value: string
  note?: string
}
const minus = (n: number) => String(n).replace('-', '−')

// The parts from top to bottom, as they sit in the case, each with what it reads right now. The drawing has their numbers.
export function partsInside({ parts, power, wifi, timeQuality }: Health, room: Room | undefined, now: number, local: Local, lit = true): Fact[] {
  const sensor = (name: PartName, reading: string | false | undefined, note?: string) => {
    const { state, errors } = parts[name]
    return state === 'ok' && reading ? { value: reading, ...(note ? { note } : {}) } : { value: fitted[state], ...(errors ? { note: `${many(errors, 'error')} since it started` } : {}) }
  }
  const read = (one: Exclude<keyof Room, 'stuffy' | 'airedAt'>) => room?.[one].value ?? undefined
  const [warm, damp, co2, voc, nox, lux] = [read('temperatureC'), read('humidityPercent'), read('co2Ppm'), read('vocIndex'), read('noxIndex'), read('lux')]
  const degrees = warm === undefined ? undefined : showTemperature({ value: warm, unit: 'C' }, local.units)
  return [
    { name: 'Antenna', value: wifi.signalDbm === null ? 'Not connected' : `${minus(wifi.signalDbm)} dBm`, note: `${strength(wifi.signalDbm)}. Below\u00a0−75\u00a0is\u00a0weak.` },
    { name: 'Light', part: 'VEML7700', ...sensor('light', lux !== undefined && `${lux < 10 ? lux.toFixed(1) : Math.round(lux)} lux`) },
    { name: 'Board', part: 'XIAO ESP32-C5', value: fitted.ok },
    { name: 'Air sensor', part: 'SEN0678', ...sensor('pod', co2 !== undefined && `CO₂ ${Math.round(co2)} ppm`, degrees && damp !== undefined ? `${degrees.text} ${degrees.unit}, humidity\u00a0${Math.round(damp)}%` : undefined) },
    { name: 'Clock', part: 'DS3231', ...sensor('clock', timeQuality !== 'unknown' && clockTime(now, local), timeFrom[timeQuality]) },
    { name: 'Air quality', part: 'SGP41', ...sensor('voc', !!voc && `VOC ${Math.round(voc)}`, nox ? `NOx ${Math.round(nox)}` : undefined) }, // Both begin at 1.
    power.millivolts < 1000
      ? { name: 'Charger', value: 'Not measured', ...(lit ? { note: 'Lights limited to 50%' } : {}) }
      : { name: 'Charger', value: `${(power.millivolts / 1000).toFixed(2)} V`, note: sentences('Below 4.6 V is low.', lit && power.lightCapPercent < 100 && `Lights limited to ${power.lightCapPercent}%.`) },
  ]
}

export function numbersInside({ version, upSeconds, restartReason, slowestLoopMicros, wifi, storage, memory }: Health, now: number, local: Local, address: string): Fact[] {
  const { badBytes, lostFiles, missing } = storage
  const on = Math.floor(upSeconds / 60)
  const started = startedBy[restartReason] ?? ''
  return [
    { name: 'Software version', value: version },
    { name: 'Address', value: address, ...(wifi.address ? { note: wifi.address } : {}) },
    { name: 'Uptime', value: on < 2880 ? long(on) : many(Math.floor(on / 1440), 'day'), note: `Since ${on < 1440 ? when(now - upSeconds, now, local) : fullDate(now - upSeconds, local)}${started && `, ${started}`}` },
    { name: 'Log', value: `${size(storage.used)} of ${size(storage.total)}`, note: `${number(storage.entries, local)} entries, with names and\u00a0settings` },
    ...(missing || badBytes || lostFiles ? [{ name: 'Damaged', value: missing ? `About ${number(missing, local)}` : size(badBytes), note: `${number(badBytes, local)} bytes, ${many(lostFiles, 'file')}` }] : []),
    { name: 'Flash', value: `${size(storage.flashUsed)} of ${size(storage.flashTotal)}` },
    { name: 'Memory free', value: size(memory.free), note: `Plus ${size(memory.freePsram)} of PSRAM` },
    { name: 'Slowest loop', value: `${(slowestLoopMicros / 1000).toFixed(1)} ms` },
  ]
}

// ---- Its Wi-Fi ----

export const wifiWords = {
  title: 'Wi-Fi', nowhere: 'Not connected to Wi-Fi', router: 'Connect the box to new Wi-Fi', change: 'Choose another Wi-Fi now', gone: 'The old Wi-Fi is gone', goneNote: 'After a move, or with a new router or password', here: 'Connected', open: 'No password',
  looking: 'Searching for networks…', nothing: 'No networks found', again: 'Search again', other: 'Other network',
  name: 'Network name', password: 'Password', nameFirst: 'Type the network name first', passwordFirst: 'Type the password first', hide: 'Hide password', length: 'The password must be 8 to 63 characters',
  join: 'Connect', retry: 'Try again', done: 'Done', bands: 'Wi-Fi band', bandsWhy: 'Keep both if the connection works. 2.4 GHz reaches farther.', band: { auto: 'Both', '2.4': '2.4 GHz', '5': '5 GHz' },
  trying: 'This can take 30 seconds. The app may disconnect during that time.',
  heard: 'Clover sends your entries over this Wi-Fi without encryption, so anyone who has the password could read them. Give it only to people you trust.',
  phonesToo: 'Your phones have to use this Wi-Fi, too, to connect to Clover.', anyone: 'It has no password, so anyone nearby could read your entries.',
} as const
export const isOn = (ssid: string) => `Connected to ${ssid}`
export const isTrying = (ssid: string) => `Connecting to ${ssid}…`
export const putOn = (ssid: string) => `Connect to ${ssid}`
export const canSee = (n: number) => `${many(n, 'network')} found`
export const signalSay = (signal: number | null) => ['', 'Weak signal. Move the router closer to the box.', 'Fair signal', 'Strong signal'][waves(signal)]!

// It doesn't answer, so it may be on the new network, where this phone isn't.
export const maybeThere = (ssid: string, was = '') => ({
  say: `Connect this phone to ${ssid}`,
  more: `The Clover box is switching to this network. If it can’t connect, it goes back to ${was || 'the old network'}.`,
})

// Why it couldn't join. It has gone back to the network it was on by then.
export function notJoined(result: Exclude<WifiResult, 'joining' | 'joined'>, ssid: string, was = '', band = 'auto'): { say: string; more: string } {
  const still = was && `The box is still on ${was}.`
  switch (result) {
    case 'wrong_password': return { say: 'Wrong password', more: sentences('Passwords are case-sensitive.', still) }
    case 'not_found': return { say: `The box can’t find ${ssid}`, more: sentences(band === 'auto' ? 'It may be out of range.' : `The box is set to ${band} GHz.`, still) }
    case 'no_address': return { say: `No IP address from ${ssid}`, more: sentences('Restart the router, then try again.', still) }
    case 'refused': return { say: `${ssid} refused the connection`, more: sentences('If your router uses a list of allowed devices, add the Clover box to it.', still) }
    case 'not_saved': return { say: 'Connected, but the network couldn’t be saved', more: sentences(still) }
  }
}

export const buttonWords = {
  title: 'Connect the box to new Wi-Fi', why: 'After a move, or when the name or password of your Wi-Fi has changed, the box can’t connect by itself. Your entries stay on it. Plug it in, then:',
  steps: [
    'Loosen the small screw underneath, left of the cable. The base slides down.',
    'Hold the BOOT pad for 10\u00a0seconds. One light turns blue first: keep holding.',
    'Release it when both lights are blue.',
  ],
  then: 'On this phone, open the Wi-Fi settings and connect to Clover’s own network. Its name and password are on the printed setup card. If you don’t have it, ask the person who built the box. The setup page opens by itself. If\u00a0it\u00a0doesn’t:',
  same: 'Then connect your phones to the same Wi-Fi as the box',
  page: '192.168.71.1', open: 'Open 192.168.71.1', pad: 'BOOT',
} as const
