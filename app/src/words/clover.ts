// What the app says about Clover itself: how it's doing, what's inside it, and its Wi-Fi. Each sheet opens with a sentence that
// says what's true now, and then what to do.
import { showTemperature, type Room, type WifiResult } from '../core/index.ts'
import { stopped, waves, weakBelow, type Health, type Ill, type PartName } from '../screens/data/health.ts'
import { clockTime, fullDate, long, many, when, type Local } from './time.ts'

export const number = (n: number, { language }: Pick<Local, 'language'>) => n.toLocaleString(/^en\b/.test(language) ? language : 'en-GB')
export const size = (bytes: number) => (bytes < 999_500 ? `${Math.max(1, Math.round(bytes / 1000))} kB` : `${(bytes / 1e6).toFixed(1)} MB`)
// "Wi-Fi" stays on one line.
export const unbroken = (words: string) => words.replace(/Wi-Fi/g, 'Wi\u2060-\u2060Fi')
export const percent = (part: number) => `${Math.min(100, Math.floor(part * 100))}%`

// ---- How it's doing ----

export const cloverWords = {
  title: 'Clover itself', fine: 'Everything is working.', wifi: 'Wi-Fi', inside: 'Look inside', front: 'Put the front back',
  restart: 'Restart Clover', restarting: 'Clover is restarting.', restartMore: 'Nothing is lost. It takes about ten seconds.',
  deaf: 'Clover didn’t hear that. Try again.', copy: 'Copy these numbers', copied: 'Copied', update: 'Update Clover',
} as const

export const updateWords = {
  title: 'A new version comes from the computer that Clover was built on.',
  steps: ['Get the latest files. In Clover’s folder:', 'Send them to Clover. It takes a minute or two, and then it restarts:'],
  commands: ['git pull', 'python3 tools/v2.py upload --wifi'],
  back: 'Nothing you’ve logged is touched. If the new version doesn’t work, Clover goes back to this one by itself.',
} as const

const partCalled: Record<PartName, string> = {
  pod: 'The CO₂ sensor', light: 'The light sensor', voc: 'The air quality sensor', clock: 'Clover’s clock',
}

interface About {
  health: Health | undefined
  heardAt: number | null
  now: number
  local: Local
  lit?: boolean // Not if it was built without lights
}
export const startingOver = { say: 'Clover is starting over.', more: 'It takes a few minutes.' }
export const cantRead = { say: 'Clover can’t save.', more: 'Some of its records are damaged. Download everything, and then start over. What you log waits on this phone.' }

// `more` is what helps to know. `act` is what this phone can do about it.
export function illSay(ill: Ill, { health, heardAt, now, local, lit = true }: About): { say: string; more: string; act?: string } {
  switch (ill) {
    case 'away': return {
      say: 'Can’t reach Clover.', act: wifiWords.router,
      more: `Is it plugged in, and is this phone on your home Wi-Fi?${heardAt ? ` It last answered at ${when(heardAt, now, local)}.` : ''}`,
    }
    case 'waking': return { say: 'Clover is waking up.', more: 'It takes a few seconds.' }
    case 'erasing': return startingOver
    case 'older': return { say: 'Clover can’t save. Update it.', more: 'It runs an older version than the one that wrote its log, so it only reads. Nothing is lost.', act: 'How to update' }
    case 'unreadable': return { ...cantRead, act: 'Your data' }
    case 'damaged': return { say: 'Clover can’t read its storage.', more: 'This phone has a copy. Download it first, and then restart Clover.', act: 'Your data' }
    case 'full': return { say: 'Clover is full.', more: 'Nothing new is saved. What you log waits on this phone.', act: 'See what to do' }
    case 'notSaving': return { say: 'Clover can’t save right now. Restart it.', more: 'What you logged is on this phone, and goes to Clover when it can.', act: cloverWords.restart }
    case 'power': return {
      say: 'Clover’s charger is weak. Try another one.',
      more: `Or another cable.${health && health.power.millivolts >= weakBelow ? ' It still dips now and then.' : ''}${lit ? ' The flowers stay dimmer until then, and everything else works.' : ''}`,
    }
    case 'parts': {
      const [one, ...others] = health ? stopped(health) : []
      return {
        say: one && !others.length ? `${partCalled[one]} has stopped. Restart Clover.` : 'Some of Clover’s sensors have stopped. Restart it.',
        more: 'If it stops again, its plug or a wire may be loose.', act: cloverWords.restart,
      }
    }
    case 'wifi': return { say: 'Clover’s Wi-Fi is weak. Bring the router closer.', more: 'Nothing is lost. It only takes longer.', act: 'See its Wi-Fi' }
    case 'time': return { say: 'Clover doesn’t know what time it is.', more: 'This phone does.', act: 'Set it from this phone' }
    case 'nearlyFull': return { say: `Clover is ${percent(health!.storage.used / health!.storage.total)} full.`, more: 'Everything still works.', act: 'See what to do' }
    case 'lost': return { say: 'Clover lost some records.', more: 'Its storage had a fault. This phone may still have them.', act: 'Look for them' }
  }
}

// ---- Inside ----

export const strength = (signal: number | null) => ['Not connected', 'Weak', 'Fair', 'Strong'][waves(signal)]!

const fitted = { ok: 'Working', starting: 'Starting', faulty: 'Stopped', absent: 'Not there' } as const
const startedBy: Record<string, string> = {
  'power on': 'when it got power', 'reset pin': 'with its reset button', restart: 'after a restart', crash: 'after a crash',
  watchdog: 'after it hung', brownout: 'after its power dipped', USB: 'over USB', 'deep sleep': 'from deep sleep',
}
const timeFrom = { synced: 'the internet', clock: 'itself', phone: 'a phone', unknown: 'nobody yet' } as const

export interface Fact {
  name: string
  part?: string // What it says on the part
  value: string
  note?: string
}
const minus = (n: number) => String(n).replace('-', '−')

// The parts from top to bottom, as they sit in the case, each with what it reads right now. The drawing has their numbers.
export function partsInside({ version, parts, power, wifi, timeQuality }: Health, room: Room | undefined, now: number, local: Local, lit = true): Fact[] {
  const sensor = (name: PartName, reading: string | false | undefined, note?: string) => {
    const { state, errors } = parts[name]
    return state === 'ok' && reading ? { value: reading, ...(note ? { note } : {}) } : { value: fitted[state], ...(errors ? { note: `${many(errors, 'error')} since it started` } : {}) }
  }
  const read = (one: Exclude<keyof Room, 'stuffy' | 'airedAt'>) => room?.[one].value ?? undefined
  const [warm, damp, co2, voc, nox, lux] = [read('temperatureC'), read('humidityPercent'), read('co2Ppm'), read('vocIndex'), read('noxIndex'), read('lux')]
  const degrees = warm === undefined ? undefined : showTemperature({ value: warm, unit: 'C' }, local.units)
  return [
    { name: 'Antenna', value: wifi.signalDbm === null ? 'Not connected' : `${minus(wifi.signalDbm)} dBm`, note: `${strength(wifi.signalDbm)}. Below −75 is weak.` },
    { name: 'Light', part: 'VEML7700', ...sensor('light', lux !== undefined && `${lux < 10 ? lux.toFixed(1) : Math.round(lux)} lux`) },
    { name: 'Computer', part: 'XIAO ESP32-C5', value: version, note: 'Its version' },
    { name: 'CO₂ and climate', part: 'SEN0678', ...sensor('pod', co2 !== undefined && `${Math.round(co2)} ppm`, degrees && damp !== undefined ? `${degrees.text} ${degrees.unit}, ${Math.round(damp)}%` : undefined) },
    { name: 'Clock', part: 'DS3231', ...sensor('clock', timeQuality !== 'unknown' && clockTime(now, local), `Set by ${timeFrom[timeQuality]}`) },
    { name: 'Air quality', part: 'SGP41', ...sensor('voc', voc !== undefined && `VOC ${Math.round(voc)}`, nox === undefined ? undefined : `NOx ${Math.round(nox)}`) },
    power.millivolts < 1000
      ? { name: 'Charger', value: 'Not measured', ...(lit ? { note: 'So the lights stay at half.' } : {}) }
      : { name: 'Charger', value: `${(power.millivolts / 1000).toFixed(2)} V`, note: `Below 4.6 is weak.${lit && power.lightCapPercent < 100 ? ` The lights stay under ${power.lightCapPercent}%.` : ''}` },
  ]
}

export function numbersInside({ upSeconds, restartReason, slowestLoopMicros, wifi, storage, memory }: Health, now: number, local: Local, address: string): Fact[] {
  const { badBytes, lostFiles, missing } = storage
  const on = Math.floor(upSeconds / 60)
  const started = startedBy[restartReason] ?? ''
  return [
    { name: 'Address', value: address, ...(wifi.address ? { note: wifi.address } : {}) },
    { name: 'On for', value: on < 2880 ? long(on) : many(Math.floor(on / 1440), 'day'), note: `Since ${on < 1440 ? when(now - upSeconds, now, local) : fullDate(now - upSeconds, local)}${started && `, ${started}`}` },
    { name: 'Log', value: `${size(storage.used)} of ${size(storage.total)}`, note: `${number(storage.entries, local)} entries` },
    ...(missing || badBytes || lostFiles ? [{ name: 'Damaged', value: missing ? `About ${number(missing, local)}` : size(badBytes), note: `${number(badBytes, local)} bytes, ${many(lostFiles, 'file')}` }] : []),
    { name: 'Flash', value: `${size(storage.flashUsed)} of ${size(storage.flashTotal)}` },
    { name: 'Memory free', value: size(memory.free), note: `And ${size(memory.freePsram)} of PSRAM` },
    { name: 'Slowest loop', value: `${(slowestLoopMicros / 1000).toFixed(1)} ms` },
  ]
}

// ---- Its Wi-Fi ----

export const wifiWords = {
  title: 'Clover’s Wi-Fi', nowhere: 'Clover isn’t on any Wi-Fi.', router: 'There’s a new router', change: 'Change the Wi-Fi', here: 'Clover is on this one', open: 'No password',
  looking: 'Looking for networks', nothing: 'Clover can’t see any network from here.', again: 'Look again', other: 'My network isn’t here',
  name: 'Its name, exactly as the router has it', password: 'Its password', hide: 'Hide it while I type', length: 'A Wi-Fi password is 8 to 63 characters.',
  join: 'Join', retry: 'Try again', done: 'Done', bands: 'It may use', band: { auto: 'Both bands', '2.4': '2.4 GHz', '5': '5 GHz' },
  trying: 'It can take half a minute. This phone may lose Clover until then.',
  plain: 'Clover uses your home Wi-Fi without encryption of its own. Someone able to read your network’s traffic could read this too.',
} as const
export const isOn = (ssid: string) => `Clover is on ${ssid}.`
export const isTrying = (ssid: string) => `Clover is trying ${ssid}.`
export const putOn = (ssid: string) => `Put Clover on ${ssid}.`
export const canSee = (n: number) => `Clover can see ${many(n, 'network')}.`
export const signalSay = (signal: number | null) => ['', 'The signal is weak. A router closer to it helps.', 'The signal is fair.', 'The signal is strong.'][waves(signal)]!

// It doesn't answer, so it may be on the new network, where this phone isn't.
export const maybeThere = (ssid: string, was = '') => ({
  say: `Is this phone on ${ssid} too?`,
  more: `Clover may be there by now, and only phones on the same Wi-Fi can reach it. If it couldn’t join, it goes back to ${was || 'its old network'} by itself.`,
})

// Why it couldn't join. It has gone back to the network it was on by then.
export function notJoined(result: Exclude<WifiResult, 'joining' | 'joined'>, ssid: string, was = '', band = 'auto'): { say: string; more: string } {
  const still = was ? ` It’s still on ${was}.` : ''
  switch (result) {
    case 'wrong_password': return { say: 'That password didn’t work.', more: `Capital letters count.${still}` }
    case 'not_found': return { say: `Clover can’t see ${ssid} from here.`, more: `${band === 'auto' ? 'A phone often sees networks that Clover can’t.' : `It only looks at ${band} GHz.`}${still}` }
    case 'no_address': return { say: `${ssid} gave Clover no address.`, more: `Restart the router, and then try again.${still}` }
    case 'refused': return { say: `${ssid} turned Clover away.`, more: `If the router only lets in devices it knows, add Clover there.${still}` }
    case 'not_saved': return { say: 'Clover joined, but couldn’t save the network.', more: still.trim() }
  }
}

export const buttonWords = {
  title: 'Put Clover on the new Wi-Fi.',
  steps: [
    'Loosen the small screw underneath, left of the cable. The planter slides down.',
    'Hold the pad by the word BOOT for ten seconds.',
    'Let go when Clover shines blue.',
  ],
  then: 'Now join Clover’s own Wi-Fi with this phone. Its name and password are on Clover’s card. The page to set it up opens by itself. If it doesn’t:',
  page: '192.168.71.1', open: 'Open 192.168.71.1', pad: 'BOOT',
} as const
