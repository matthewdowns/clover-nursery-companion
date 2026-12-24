// What to do in another app, so that Siri, a sticker or a script can log. docs/v2/connect.md has the same steps with more
// around them. *Stars* are around what stands on that app's buttons, or gets typed there.
import type { Kind } from '../core/index.ts'

export interface Step {
  say: string
  paste?: string // What's copied here and pasted there
}
export const stepWords = {
  again: 'How to set it up', copy: 'Copy', copied: 'Copied', phones: ['iPhone', 'Android phone'],
  stay: 'Leave this page open until it works. The key in it is shown this once, but you can make a new one at any time.',
  cantCopy: 'This browser can’t copy. Press on the words to select them.',
} as const

export const forShortcuts = (url: string, key: string, sticker: boolean): Step[] => [
  { say: `In *Shortcuts*, tap *+*, then *New Shortcut* at the top, and rename it${sticker ? '' : ' to what you’ll say'}, for example to *Wet diaper*.` },
  { say: 'Add the action *Get Contents of URL*, with this as its URL:', paste: url },
  { say: 'Tap *Show More*. As the method, choose *POST*.' },
  { say: `Add a header. On the left, type *Authorization*. On the right goes ${key ? 'the key:' : 'the key, which your first shortcut has.'}`, ...(key ? { paste: key } : {}) },
  { say: 'As the request body, choose *JSON*. Add a text with *what* on the left and *wet* on the right.' },
  { say: `Add the action *Show Content*, so that ${sticker ? 'you see' : 'Siri reads out'} what Clover answers.` },
  { say: 'Tap the play button and allow both things the iPhone asks. Now a wet diaper is in the log.' },
]
export const forStickers: Step[] = [
  { say: 'For a sticker, tap *Edit* in the shortcut, then *Automation*, and choose *NFC*. Tap *Scan* and hold the top of the iPhone to the sticker.' },
  { say: 'Tap the *i*, then *Privacy*, and turn on *Allow Running When Locked*.' },
]
export const olderPhones = 'Before iOS 27, stickers are in the tab *Automation* of Shortcuts: *+*, *NFC*, *Scan*, *Run Immediately*, and then the shortcut.'
export const forAndroid = (command: string): Step[] => [
  { say: 'Get the free app *HTTP Shortcuts*. There, tap *+*, then *Import from cURL command*, and paste this:', paste: command },
  { say: 'Tap *Import* and name it *clover*, in small letters. Under *Response Handling*, choose *Toast Popup*, so that Clover’s answer shows for a moment.' },
  { say: 'With a free app such as *NFC Tools*, write this to a sticker, as a custom URL:', paste: 'http-shortcuts://clover?what=wet' },
  { say: 'Unlock the phone, tap the sticker, and let the app reach your network. Now a wet diaper is in the log.' },
]
export const forScripts = (command: string): Step[] => [{ say: 'A script sends the key along. This logs a wet diaper:', paste: command }]
export const more = 'docs/v2/connect.md in Clover’s folder has more to say, and docs/v2/api.md has all of it.'

// The words that a key with these ticks may send
const known: readonly (readonly [Kind[], string])[] = [
  [['diaper'], 'wet, dirty, both'], [['breast', 'bottle', 'tube'], 'feed'], [['breast'], 'left, right, stop'], [['bottle'], 'bottle'],
  [['sleep'], 'sleep, asleep, awake'], [['pump'], 'pump'], [['bath'], 'bath'], [['tummy'], 'tummy'],
]
export const others = (may: readonly string[]) => known.flatMap(([kinds, words]) => (kinds.some((kind) => may.includes(kind)) ? words.split(', ') : [])).filter((one) => one !== 'wet')
export const nextOne = (may: readonly string[], sticker: boolean) => `For another ${sticker ? 'sticker' : 'one'}, duplicate the shortcut and type another word in place of *wet*: ${others(may).join(', ')}.`
export const nextSticker = (may: readonly string[]) => `For another sticker, write another word in place of *wet*: ${others(may).join(', ')}.`
