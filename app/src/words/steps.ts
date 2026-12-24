// What to do in another app, so that Siri, a sticker or a script can log. docs/v2/connect.md has the same steps with more
// around them. *Stars* are around what stands on that app's buttons, or gets typed there.
import type { Kind, WayToFeed } from '../core/index.ts'

export interface Step {
  say: string
  paste?: string // What's copied here and pasted there
}
export const stepWords = {
  again: 'Setup instructions', copy: 'Copy', copied: 'Copied', phones: ['iPhone', 'Android phone'],
  stay: 'You can go to the other app and come back here. The key in these steps is shown until you close Clover on this phone.',
  cantCopy: 'This browser can’t copy. Select the text instead.',
  gone: 'This key can’t be shown again. If you need it for these steps, create a new one. What already uses the old key keeps working.', renew: 'Create a new key',
} as const

// ---- What a key can say to Clover ----

// Each word that Clover takes, and what it does. The first one of a kind can be the example in the steps, so it has a name.
export type Word = readonly [word: string, does: string, name?: string]
const log: readonly (readonly [Kind, readonly Word[]])[] = [
  ['diaper', [['wet', 'logs a wet diaper', 'Wet diaper'], ['dirty', 'logs a dirty diaper'], ['both', 'logs a wet and dirty diaper']]],
  ['breast', [['feed', 'starts or ends a feed', 'Feed'], ['left', 'starts a feed on the left, or switches to it'], ['right', 'starts a feed on the right, or switches to it'], ['stop', 'ends the feed']]],
  ['bottle', [['bottle', 'logs a bottle with the same amount as last time', 'Bottle']]],
  ['tube', [['feed', 'logs a tube feed with the same amount as last time', 'Feed']]],
  ['sleep', [['sleep', 'starts or ends sleep', 'Sleep'], ['asleep', 'starts sleep'], ['awake', 'ends sleep']]],
  ['pump', [['pump', 'starts or ends pumping', 'Pump']]], ['bath', [['bath', 'logs a bath', 'Bath']]],
  ['tummy', [['tummy', 'logs tummy time', 'Tummy time']]], ['note', [['note', 'logs a note', 'Tell Clover']]],
]
// `feed` logs what this family feeds by. For a bottle, that's the same as `bottle`: a sticker for the start and the end would log two.
export const logWords = (may: readonly string[], feeds: WayToFeed | undefined): Word[] => log.flatMap(([kind, words]) =>
  (may.includes(kind) ? words.filter(([word]) => word !== 'feed' || (feeds !== 'bottle' && (kind === 'tube') === (feeds === 'tube'))) : []))
export const askWords = (may: readonly string[], name: string): Word[] => [
  ...(may.includes('care') ? [['feed', 'says when the last feed was', `When did ${name || 'my baby'} last eat`], ['diaper', 'says when the last diaper was'],
    ['sleep', 'says whether your baby is asleep, and since when'], ['medicine', 'lists the medicine of the last 24 hours'], ['day', 'sums up the day so far']] as const : []),
  ...(may.includes('room') ? [['room', 'says the temperature, and whether the air is fresh', 'How is the nursery']] as const : []),
]
export const alsoText = (word: string) => (word === 'note' ? '. Add another *Text* field, with *text* on the left and the note on the right.' : '')

// ---- The steps ----

export const forShortcuts = (url: string, key: string, sticker: boolean, [word, does, name]: Word, asks = false): Step[] => [
  { say: `Open Apple’s app *Shortcuts* on this iPhone. Tap *+*, then *New Shortcut* at the top, and name it${sticker ? '' : ' what you want to say to Siri'}, for example *${name}*.` },
  { say: 'Add the action *Get Contents of URL* with this URL:', paste: url },
  { say: `Tap *Show More*.${asks ? '' : ' As the method, choose *POST*.'}` },
  { say: `Add a header. On the left, type *Authorization*. On the right, paste the key${key ? ':' : ' from your first shortcut.'}`, ...(key ? { paste: key } : {}) },
  ...(asks ? [] : [{ say: `As the request body, choose *JSON*. Add a *Text* field with *what* on the left and *${word}* on the right${alsoText(word) || '.'}` }]),
  { say: `Add the action *Show Content*. ${sticker ? 'The iPhone then shows' : 'Siri then reads out'} Clover’s answer.` },
  { say: `Tap the play button and allow both requests. This ${does}.` },
]
export const forStickers: Step[] = [
  { say: 'For a sticker, tap *Edit* in the shortcut, then *Automation*, and choose *NFC*. Tap *Scan* and hold the top of the iPhone to the sticker.' },
  { say: 'Tap the *i*, then *Privacy*, and turn on *Allow Running When Locked*.' },
]
export const olderPhones = 'On iOS 26 and earlier, open the *Automation* tab in Shortcuts, tap *+* and *NFC*, scan the sticker, choose *Run Immediately*, then choose the shortcut'
export const forAndroid = (command: string, [word, does]: Word): Step[] => [
  { say: 'Get the free app *HTTP Shortcuts*. There, tap *+*, then *Import from cURL command*, and paste this:', paste: command },
  { say: 'Tap *Import* and name it *clover*, in lowercase. Under *Response Handling*, choose *Toast Popup* to see Clover’s response.' },
  { say: 'With a free app such as *NFC Tools*, write this to a sticker, as a custom URL:', paste: `http-shortcuts://clover?what=${word}` },
  { say: `Unlock the phone, tap the sticker, and allow the app to use your local network. This ${does}.` },
]
export const forScripts = (command: string, does: string): Step[] => [{ say: `Send the key with each request. This ${does}:`, paste: command }]
export const readsAll = 'gets what the key can read'
export const more = 'More: docs/v2/connect.md and docs/v2/api.md in Clover’s source code'

export const nextOne = (sticker: boolean, word: string) => `For another ${sticker ? 'sticker' : 'shortcut'}, duplicate this one and replace *${word}* with one of these:`
export const nextSticker = (word: string) => `For another sticker, replace *${word}* with one of these:`
