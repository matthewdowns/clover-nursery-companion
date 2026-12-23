// Everything the page says. The rules are the app's: docs/v2/app.md#words
import type { Found, Kind, Side } from './state.ts'

export const places = ['Cable', 'Clover', 'Lights', 'Wi-Fi', 'Home']
export const placeWords = (nth: number, of: number) => `Step ${nth} of ${of}`

// ---- Without Web Serial ----

export const otherBrowser = 'This page needs Chrome or Edge.'
export const otherBrowserWhy = 'It talks to Clover through a USB cable, and those two browsers can. Open it there, on a computer.'
export const onPhone = 'This part needs a computer.'
export const onPhoneWhy = 'A new board gets Clover through a USB cable. Open this page in Chrome or Edge on a computer. Your phone’s turn comes at the end.'
export const copyAddress = 'Copy this page’s address'
export const copied = 'Copied'
export const byHand = 'There’s a way without this page too: a few commands, in step 1 of the wiring guide.'
export const guide = 'Open the guide'

// ---- The cable ----

export const hello = 'Hello. Let’s wake up your Clover.'
export const helloWhy = 'It takes a few minutes, and most of it is watching.'
export const needs = {
  board: ['The board', 'Seeed Studio XIAO ESP32-C5, with its antenna on'],
  cable: ['A USB-C cable', 'One that carries data, like a phone’s'],
  computer: ['This computer', 'With Chrome or Edge'],
} as const
export const plugIn = 'Plug the board into this computer.'
export const pluggedIn = 'It’s plugged in'

export const list = 'Now show me which one it is.'
export const listWhy = 'Your browser opens a list of what’s plugged in. The name of Clover’s board begins like this. Pick it, then press Connect.'
export const boardName = 'USB JTAG/serial debug unit'
export const wantsTo = (host: string) => `${host} wants to connect to a serial port`
export const [connect, cancel] = ['Connect', 'Cancel']
export const openList = 'Open the list'
export const notThere = 'It isn’t in the list'

export const helps = {
  list: 'Not in the list? Try these.',
  silent: 'The board doesn’t answer.',
  stopped: 'Something got in the way.',
}
export const helpsWhy = {
  list: 'One after the other, and look at the list again after each.',
  silent: 'Nothing is broken. One of these brings it back.',
  stopped: 'Nothing is broken. Try again, and if it happens twice, one of these helps.',
}
export const anotherCable = ['Another cable.', 'Many USB-C cables only charge. One that came with a phone or a drive is a good bet.'] as const
export const straightIn = ['Straight into the computer.', 'Leave out hubs and docks for now.'] as const
export const bootButton = ['The Boot button.', 'Unplug the board and hold down this tiny button. Keep holding while you plug it in again, then let go.'] as const
export const bootPlace = 'With the USB jack at the bottom, it’s at the top left.'
export const lookAgain = 'Look again'
export const tryAgain = 'Try again'
export const details = 'Details, for someone who helps'

export const busy = 'Something else is talking to the board.'
export const busyWhy = 'Close other tabs and programs that use it, such as Arduino, then try again.'
export const busyLinux = 'On Linux, your user also has to be in the group dialout, or uucp on some systems. Add it, then sign out and in once.'

export const looking = 'Looking at your board…'
export const lookingWhy = 'A few seconds. Nothing on it changes yet.'

export const wrongBoard = 'That’s another board.'
export const wrongBoardWhy = (chip: string) => `It has an ${chip} inside. Clover needs the Seeed Studio XIAO ESP32-C5. Nothing on this one was changed.`
export const smallBoard = 'This board is too small.'
export const smallBoardWhy = (megabytes: number) => `It has ${megabytes ? `${megabytes} MB of` : 'no'} flash that this page can find, and Clover needs 8. Nothing on it was changed.`
export const anotherBoard = 'Try another board'

export const lost = 'The cable came out.'
export const lostWhy = 'Nothing is broken. Plug it in again, and this page goes on by itself.'

// ---- Clover ----

export const found: Record<Found['is'], string> = {
  new: 'That’s the one.',
  clover: 'Clover lives here already.',
  newer: 'This Clover is newer than this page.',
  moved: 'This Clover keeps its things in other places.',
  damaged: 'Clover can’t read what it wrote down.',
}
export const foundWhy = {
  new: 'Whatever is on it now makes room for Clover.',
  clover: (has: string | undefined, now: string) => has
    ? `It has version ${has}. This page brings ${now}.`
    : `It isn’t answering right now. If you held its Boot button, unplug it and plug it in again. If not, putting version ${now} on it often helps.`,
  newer: (has: string, now: string) => `It has version ${has}, and this page brings ${now}. So everything stays as it is.`,
  moved: 'This page can’t update it and keep what your family wrote down. Download everything in the app first, under Settings, Your data. Then come back and start fresh.',
  damaged: 'Part of its storage is damaged. If the app opens, download everything there first, under Settings, Your data. Starting fresh puts it right, and erases what’s left.',
}
export const putOn = 'Put Clover on it'
export const updateIt = 'Update it. Everything stays.'
export const startFresh = 'Start fresh instead'
export const leaveIt = 'Leave it as it is'
export const goOn = 'Go on'

export const fresh = 'Start fresh?'
export const freshWhy = 'This erases everything on this Clover, and nobody can bring it back:'
export const freshLoses = ['Every feed, diaper, sleep and visit', 'The Book, with its letters and firsts', 'The phones it knows, its Wi-Fi and its lights']
export const freshFirst = 'To keep a copy, download everything in the app first, under Settings, Your data.'
export const keepAll = 'Keep everything'
export const eraseAll = 'Erase it and start fresh'

export const movingIn = 'Clover is moving in'
export const newVersion = 'The new version is moving in'
export const timeLeft = (seconds: number, part: number) =>
  part > 0.96 || (part > 0.1 && seconds < 8) ? 'Nearly there' : part < 0.08 || seconds > 50 ? 'About a minute' : `About ${Math.max(10, Math.round(seconds / 10) * 10)} seconds`
export const leaveCable = 'Leave the cable where it is.'
export const percent = (part: number) => `${Math.floor(part * 100)} percent`

export const waking = 'Clover is waking up…'
export const wakingWhy = 'A few seconds.'
export const replug = 'Unplug it once.'
export const replugWhy = 'Pull out the cable, count to three, and plug it in again. This page goes on by itself.'

export const wentBack = 'Clover went back to the version before.'
export const wentBackWhy = 'The new one didn’t start on this board. Nothing is lost, and Clover works as it did.'

export const files = 'Clover’s files didn’t arrive.'
export const filesWhy = 'This computer may be offline, or they came damaged. Nothing was written.'

// ---- Lights ----

export const which = 'Which lights did you make?'
export const whichWhy = 'Look closely at one of the small LEDs.'
export const kinds: Record<Kind, readonly [name: string, about: string]> = {
  white: ['With white', 'Half of each LED is yellow. Adafruit 2858, 2859 or 2860.'],
  colors: ['Colors', 'Each LED is clear. Adafruit 2226, or a round board with 7 WS2812B.'],
  none: ['No lights', 'Clover works without them. You can add them any time.'],
}
export const notYet = 'They aren’t soldered on yet'
export const these = 'These are mine'

export const didIt = (side: Side) => `Did the ${side} flower light up?`
export const didItWhy: Record<Side, string> = {
  left: 'It glows amber, like this, and faintly in a dark room. It’s the one with wires to the main board.',
  right: 'The same amber, in the other one.',
}
export const swapped = 'Clover now treats them as the other kind.'
export const yes = 'Yes, like that'
export const different = 'It looks different'
export const dark = 'It stayed dark'

export const wires = 'Unplug it, then look at the wires.'
export const wiresWhy: Record<Side, readonly string[]> = {
  left: ['The blue wire goes from A13 to IN on the left flower, not to OUT.', 'Orange is on PWR, and black is on GND.', 'On the main board, the chip’s notch points left. It says AHCT.'],
  right: ['The blue wire between the flowers goes from OUT on the left one to IN on the right one.', 'Orange joins PWR to PWR, and black joins GND to GND.'],
}
export const wiresThen = 'Plug it in again when you’re done, and this page looks at the flowers once more.'
export const wiresSkip = 'Go on without the lights'

// ---- Wi-Fi: as on the setup page, firmware/setup-page ----

export const whichNetwork = 'Which network is yours?'
export const whichNetworkWhy = 'These are the ones Clover can see from here.'
export const missed = (ssid: string) => `Clover knows ${ssid}, and can’t reach it from here.`
export const searching = 'Looking for networks…'
export const nearby = (count: number) => `${count} ${count === 1 ? 'network' : 'networks'} nearby, strongest first.`
export const noNetworks = 'Clover sees no networks. Check that its antenna is on, or move it closer to your router. Then look again.'
export const strength = (dbm: number) => (dbm >= -60 ? 'Strong' : dbm >= -75 ? 'Fair' : 'Weak')
export const open = 'no password'
export const unlisted = 'My network isn’t here'
export const yourNetwork = 'Your network'
export const networkName = 'The network’s name, exactly as your router has it'
export const password = 'Its password'
export const hide = 'Hide it while I type'
export const joinIt = 'Join'
export const another = 'Pick another network'
export const wrongName = 'Type the network’s name. It has 32 characters at most.'
export const wrongLength = 'A Wi-Fi password is 8 to 63 characters.'
export const joining = 'Joining…'
export const joiningWhy = (ssid: string) => `Clover is trying ${ssid}. This can take half a minute.`
export const reasons = {
  wrong_password: 'That password didn’t work. Try it again.',
  not_found: 'Clover can’t see {it} anymore. Move it closer, or pick another.',
  no_address: 'Clover joined, but your router gave it no address. Restart the router and try again.',
  not_saved: 'Clover joined, but couldn’t save the network. Try again.',
  refused: 'Your router turned Clover away. If it only lets in devices it knows, add Clover there, then try again.',
  silent: 'Clover didn’t answer. Try again.',
}

// ---- Home ----

export const home = 'Clover is home.'
export const makingCode = 'Making a code for your phone…'
export const scanIt = 'Scan the code with your phone, on the same Wi-Fi. The rest is on its first page.'
export const familyWhy = 'The phones that know it find it by themselves. A new one asks to join, and a parent lets it in.'
export const phoneIn = 'A phone is in, and it can let in the others. You can unplug Clover now, and put it where it will live.'
export const offCable = 'Clover is off the cable. It starts by itself wherever you plug it in.'
export const newCode = 'The code was for that start. To scan a new one, plug it in here again.'
export const codeFor = (address: string) => `QR code for ${address}`
export const openIt = 'Open Clover'
export const orHere = 'Or open Clover here'
export const address = (at: string) => `If ${at} doesn’t open, use`
export const print = 'Print its card'
export const printWhy = 'With Clover’s own Wi-Fi and its password, for the day you get a new router.'
export const changeLights = 'Change its lights'
export const changeNetwork = 'Use another network'
