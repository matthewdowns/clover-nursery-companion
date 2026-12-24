// Everything the page says. The rules are the app's: docs/v2/app.md#words
import type { Found, Kind, Side } from './state.ts'

export const places = ['Connect', 'Install', 'Lights', 'Wi-Fi', 'Done']
export const placeWords = (nth: number, of: number) => `Step ${nth} of ${of}`

// ---- Without Web Serial ----

export const otherBrowser = 'This browser isn’t supported'
export const otherBrowserWhy = 'Clover is installed over USB. Open this page in Chrome or Edge on a computer.'
export const onPhone = 'Continue on a computer'
export const onPhoneWhy = 'Clover is installed over USB. Open this page in Chrome or Edge on a computer. You can add your phone at the end.'
export const copyAddress = 'Copy link'
export const copied = 'Link copied'
export const byHand = 'You can also install Clover from the command line. See step 1 of the wiring guide.'
export const guide = 'Open the guide'

// ---- The cable ----

export const hello = 'Install Clover'
export const helloWhy = 'Install or update Clover, then connect it to Wi-Fi. This takes a few minutes.'
export const needs = {
  board: ['Board', 'Seeed Studio XIAO ESP32-C5, with its antenna attached'],
  cable: ['USB-C cable', 'It has to carry data. Some cables only charge.'],
  computer: ['Computer', 'With Chrome or Edge'],
} as const
export const plugIn = 'Plug the board into this computer.'
export const goOn = 'Continue'

export const list = 'Select the board'
export const boardName = 'USB JTAG/serial debug unit'
export const listWhy = `Your browser shows a list of devices. Select the one that starts with “${boardName}”, then click Connect.`
export const wantsTo = (host: string) => `${host} wants to connect to a serial port`
export const [connect, cancel] = ['Connect', 'Cancel']
export const openList = 'Open list'
export const notThere = 'Board not listed'

export const helps = {
  list: notThere,
  silent: 'The board isn’t responding',
  stopped: 'Something went wrong',
}
export const helpsWhy = {
  list: 'Try these steps in order. Open the list again after each one.',
  silent: 'Try these steps in order.',
  stopped: 'Try again. If it happens again, try these steps in order.',
}
export const anotherCable = ['Use another cable.', 'Many USB-C cables only charge. Try one that came with a phone or a drive.'] as const
export const straightIn = ['Connect directly to the computer.', 'Remove any hub or dock.'] as const
export const bootButton = ['Use the Boot button.', 'Unplug the board. Hold this small button while you plug it in again, then release it.'] as const
export const bootPlace = 'Top left, with the USB jack at the bottom'
export const openAgain = 'Open list again'
export const tryAgain = 'Try again'
export const details = 'Technical details'

export const busy = 'The board is in use'
export const busyWhy = 'Another tab or program is using it, for example Arduino. Close it, then try again.'
export const busyLinux = 'On Linux, your user must also be in the group dialout, or uucp on some systems. Add it, then sign out and in again.'

export const looking = 'Checking the board…'
export const lookingWhy = 'This takes a few seconds.'

export const wrongBoard = 'Wrong board'
export const wrongBoardWhy = (chip: string) => `This board has an ${chip}. Clover needs the Seeed Studio XIAO ESP32-C5. Nothing was changed on this board.`
export const smallBoard = 'Not enough memory'
export const smallBoardWhy = (megabytes: number) => `${megabytes ? `This board has ${megabytes} MB of flash memory.` : 'No flash memory was found on this board.'} Clover needs 8 MB. Nothing was changed on this board.`
export const anotherBoard = 'Use another board'

export const lost = 'Cable disconnected'
export const lostWhy = 'Plug it in again. This page continues automatically.'

// ---- Clover ----

export const found: Record<Found['is'], string> = {
  new: 'Board found',
  clover: 'Clover is already installed',
  newer: 'A newer version is installed',
  moved: 'This Clover can’t be updated here',
  damaged: 'Clover can’t read its storage',
}
const download = 'download a backup in the Clover app, under Settings, Your data. Then erase and reinstall.'
export const foundWhy = {
  new: 'Installing Clover erases everything on this board.',
  clover: (has: string | undefined, now: string) => has
    ? `Version ${has} is installed. Version ${now} is available. An update keeps your data.`
    : `It isn’t responding. If you held the Boot button, unplug the board and plug it in again. If that doesn’t help, update to version ${now}. An update keeps your data.`,
  newer: (has: string, now: string) => `Version ${has} is installed. This page has version ${now}. Nothing was changed.`,
  moved: `Its storage layout is different, so an update would lose your data. To install this version, first ${download}`,
  damaged: `Part of the storage is damaged. If the app still opens, first ${download}`,
}
export const putOn = 'Install'
export const updateIt = 'Update'
export const startFresh = 'Erase and reinstall'
export const leaveIt = { moved: 'Cancel', damaged: 'Continue without erasing' }

export const fresh = 'Erase this Clover?'
export const freshWhy = 'This can’t be undone. It erases:'
export const freshLoses = ['All entries, including letters and milestones', 'Access for all phones', 'Wi-Fi and light settings']
export const freshFirst = 'To keep a copy, first download a backup in the Clover app, under Settings, Your data.'

export const movingIn = 'Installing Clover'
export const newVersion = 'Installing the update'
export const timeLeft = (seconds: number, part: number) =>
  part > 0.96 || (part > 0.1 && seconds < 8) ? 'Almost done' : part < 0.08 || seconds > 50 ? 'About 1 minute left' : `About ${Math.max(10, Math.round(seconds / 10) * 10)} seconds left`
export const leaveCable = 'Don’t unplug the board.'
export const percent = (part: number) => `${Math.floor(part * 100)} percent`

export const waking = 'Clover is starting up…'
export const wakingWhy = 'This takes a few seconds.'
export const replug = 'Unplug the board'
export const replugWhy = 'Wait 3 seconds, then plug it in again. This page continues automatically.'

export const wentBack = 'The update failed'
export const wentBackWhy = 'The new version didn’t start, so Clover went back to the previous one. Your data is kept.'

export const files = 'Download failed'
export const filesWhy = 'Check your internet connection, then try again. Nothing was changed on the board.'

// ---- Lights ----

export const which = 'Select your lights'
export const whichWhy = 'To tell them apart, look closely at one of the small LEDs.'
export const kinds: Record<Kind, readonly [name: string, about: string]> = {
  white: ['Color and white (RGBW)', 'Half of each LED is yellow. Adafruit 2858, 2859 or 2860.'],
  colors: ['Color only (RGB)', 'Each LED is clear. Adafruit 2226, or a round board with 7 WS2812B.'],
  none: ['No lights', 'You can add them later.'],
}
export const notYet = 'Not connected yet'

export const didIt = (side: Side) => `Did the ${side} flower light up?`
export const didItWhy: Record<Side, string> = {
  left: 'It’s amber, as shown here, and dim in a dark room. The left flower is the one wired to the main board.',
  right: 'It’s amber, as shown here, and dim in a dark room.',
}
export const swapped = 'Clover now uses the other type of lights.'
export const yes = 'Yes'
export const different = 'It looks different'
export const dark = 'No'

export const wires = 'Check the wires'
export const wiresWhy: Record<Side, readonly string[]> = {
  left: ['The blue wire goes from A13 to IN on the left flower, not to OUT.', 'Orange is on PWR, and black is on GND.', 'On the main board, the chip’s notch points left. It says AHCT.'],
  right: ['The blue wire between the flowers goes from OUT on the left one to IN on the right one.', 'Orange joins PWR to PWR, and black joins GND to GND.'],
}
export const wiresThen = 'Unplug the board before you touch the wires. Then plug it in to test the lights again.'
export const wiresAgain = 'Test again'
export const wiresSkip = 'Continue without lights'

// ---- Wi-Fi: as on the setup page, firmware/setup-page ----

export const whichNetwork = 'Connect Clover to Wi-Fi'
export const whichNetworkWhy = 'Choose your home network, then enter its password.'
export const missed = (ssid: string) => `Clover can’t connect to ${ssid}. Choose a network.`
export const searching = 'Searching for networks…'
export const nearby = (count: number) => `${count} ${count === 1 ? 'network' : 'networks'} found`
export const noNetworks = 'No networks found. Check the antenna, or move Clover closer to the router. Then search again.'
export const strength = (dbm: number) => (dbm >= -60 ? 'Strong' : dbm >= -75 ? 'Fair' : 'Weak')
export const open = 'no password'
export const unlisted = 'Other network'
export const searchAgain = 'Search again'
export const networkName = 'Network name'
export const password = 'Password'
export const hide = 'Hide password'
export const joinIt = 'Join'
export const another = 'Choose another network'
export const wrongName = 'The network name must be 1 to 32 characters.'
export const wrongLength = 'The password must be 8 to 63 characters.'
export const joining = 'Connecting…'
export const joiningWhy = (ssid: string) => `Clover is connecting to ${ssid}. This can take 30 seconds.`
export const reasons = {
  wrong_password: 'Wrong password. Passwords are case-sensitive.',
  not_found: 'Clover can’t find {it}. It may be out of range.',
  no_address: 'No IP address from {it}. Restart the router, then try again.',
  not_saved: 'Connected, but the network couldn’t be saved. Try again.',
  refused: '{it} refused the connection. If your router uses a list of allowed devices, add Clover to it.',
  silent: 'Clover isn’t responding. Try again.',
}

// ---- Done ----

export const home = 'Clover is ready'
export const makingCode = 'Creating a code…'
export const scanIt = 'To open Clover on your phone, connect the phone to your home Wi-Fi, then scan this code.'
export const familyWhy = 'Phones with access reconnect automatically. A new phone asks to join, and a parent approves it.'
export const phoneIn = 'Your phone has joined. You can add others in the app. You can now unplug Clover and move it to the nursery.'
export const offCable = 'Clover is unplugged. It starts when you plug it in.'
export const newCode = 'The code has expired. For a new one, plug Clover into this computer again.'
export const codeFor = (address: string) => `QR code for ${address}`
export const openIt = 'Open Clover'
export const orHere = 'Open on this computer'
export const address = (at: string) => `If ${at} doesn’t open, use`
export const print = 'Print setup card'
export const printWhy = 'It has the name and password of Clover’s own Wi-Fi. You need them to connect Clover to a new router.'
export const changeLights = 'Change lights'
export const changeNetwork = 'Change network'
