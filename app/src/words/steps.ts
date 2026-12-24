// What to do in another app, so that Siri, a sticker or a script can log. docs/v2/connect.md has the same steps with more
// around them. *Stars* are around what stands on that app's buttons, or gets typed there.
import type { Kind } from '../core/index.ts'

export interface Step {
  say: string
  paste?: string // What's copied here and pasted there
}
export const stepWords = {
  again: 'Setup instructions', copy: 'Copy', copied: 'Copied', phones: ['iPhone', 'Android phone'],
  stay: 'Keep this page open until setup is finished. The key won’t be shown again.',
  cantCopy: 'This browser can’t copy. Select the text instead.',
} as const

export const forShortcuts = (url: string, key: string, sticker: boolean): Step[] => [
  { say: `In *Shortcuts*, tap *+*, then *New Shortcut* at the top, and name it${sticker ? '' : '. You’ll say this name to Siri'}, for example *Wet diaper*.` },
  { say: 'Add the action *Get Contents of URL* with this URL:', paste: url },
  { say: 'Tap *Show More*. As the method, choose *POST*.' },
  { say: `Add a header. On the left, type *Authorization*. On the right, paste the key${key ? ':' : ' from your first shortcut.'}`, ...(key ? { paste: key } : {}) },
  { say: 'As the request body, choose *JSON*. Add a *Text* field with *what* on the left and *wet* on the right.' },
  { say: `Add the action *Show Content* to ${sticker ? 'see' : 'hear'} Clover’s response.` },
  { say: 'Tap the play button and allow both requests. This logs a wet diaper.' },
]
export const forStickers: Step[] = [
  { say: 'For a sticker, tap *Edit* in the shortcut, then *Automation*, and choose *NFC*. Tap *Scan* and hold the top of the iPhone to the sticker.' },
  { say: 'Tap the *i*, then *Privacy*, and turn on *Allow Running When Locked*.' },
]
export const olderPhones = 'On iOS 26 and earlier, open the *Automation* tab in Shortcuts, tap *+* and *NFC*, scan the sticker, choose *Run Immediately*, then choose the shortcut'
export const forAndroid = (command: string): Step[] => [
  { say: 'Get the free app *HTTP Shortcuts*. There, tap *+*, then *Import from cURL command*, and paste this:', paste: command },
  { say: 'Tap *Import* and name it *clover*, in lowercase. Under *Response Handling*, choose *Toast Popup* to see Clover’s response.' },
  { say: 'With a free app such as *NFC Tools*, write this to a sticker, as a custom URL:', paste: 'http-shortcuts://clover?what=wet' },
  { say: 'Unlock the phone, tap the sticker, and allow the app to use your local network. This logs a wet diaper.' },
]
export const forScripts = (command: string): Step[] => [{ say: 'Send the key with each request. This logs a wet diaper:', paste: command }]
export const more = 'More: docs/v2/connect.md and docs/v2/api.md in Clover’s source code'

// The words that a key with these ticks may send
const known: readonly (readonly [Kind[], string])[] = [
  [['diaper'], 'wet, dirty, both'], [['breast', 'bottle', 'tube'], 'feed'], [['breast'], 'left, right, stop'], [['bottle'], 'bottle'],
  [['sleep'], 'sleep, asleep, awake'], [['pump'], 'pump'], [['bath'], 'bath'], [['tummy'], 'tummy'],
]
export const others = (may: readonly string[]) => known.flatMap(([kinds, words]) => (kinds.some((kind) => may.includes(kind)) ? words.split(', ') : [])).filter((one) => one !== 'wet')
const swap = (may: readonly string[]) => (others(may).length > 1 ? `replace *wet* with one of these: ${others(may).join(', ')}` : `replace *wet* with *${others(may).join('')}*`)
export const nextOne = (may: readonly string[], sticker: boolean) => `For another ${sticker ? 'sticker' : 'shortcut'}, duplicate this one and ${swap(may)}`
export const nextSticker = (may: readonly string[]) => `For another sticker, ${swap(may)}`
