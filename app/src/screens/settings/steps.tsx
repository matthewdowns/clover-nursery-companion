// What to do with a key: the steps in Shortcuts, on an Android phone, or for a script. What gets pasted there has a button
// to copy it here.
import { signal } from '@preact/signals'
import { Fragment } from 'preact'
import { useState } from 'preact/hooks'
import { address, child, family } from '../../state.ts'
import { copyWords } from '../../ui/copy.ts'
import { Choice } from '../../ui/kit.tsx'
import { upper } from '../../words/entries.ts'
import { keyWords } from '../../words/settings.ts'
import { alsoText, askWords, forAndroid, forScripts, forShortcuts, forStickers, logWords, more, nextOne, nextSticker, olderPhones, readsAll, stepWords as words, type Step, type Word } from '../../words/steps.ts'
import { Kept } from './line.tsx'
import { askAt, logAt, readCommand, scriptCommand, stickerCommand } from './sums.ts'

export const [siri, stickers, home] = keyWords.things
export const thingOf = (name: string) => keyWords.things.find((one) => name.includes(one)) // Also when it's called "Siri in the kitchen"
export const inSteps = (name: string) => [siri, stickers].includes(thingOf(name) as typeof siri)

// Keys made since the app was opened, by the phone they stand for. Clover never says one again.
export const fresh = signal<ReadonlyMap<number, string>>(new Map())

const Marked = ({ say }: { say: string }) => <>{say.split('*').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}</>

function Paste({ what }: { what: string }) {
  const [went, setWent] = useState<boolean>()
  return (
    <>
      <button class="paste" onClick={() => setWent(copyWords(what))}><code>{what.split(/(?<=\/)(?=\w)/).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>)}</code> <span>{went ? words.copied : words.copy}</span></button>
      <span class="unseen" role="status">{went && words.copied}</span>
      {went === false && <p class="aside">{words.cantCopy}</p>}
    </>
  )
}

const List = ({ all }: { all: Step[] }) => <ol class="way">{all.map(({ say, paste }) => <li key={say}><Marked say={say} />{paste && <Paste what={paste} />}</li>)}</ol>

// What a key can do with the steps: what it may log, or for one that only reads, what it may ask. A sticker doesn't ask.
export function examples(of: string, may: readonly string[]): { asks: boolean; all: Word[] } {
  const isSticker = thingOf(of) === stickers
  const all = logWords(may, family.value.feeds).filter(([word]) => word !== 'note' || !isSticker)
  return all.length || isSticker ? { asks: false, all } : { asks: true, all: askWords(may, child.value?.name ?? '') }
}

// `sent` is the key itself, or nothing if nobody knows it anymore.
export function Steps({ of, sent, may, onRenew }: { of: string; sent: string; may: readonly string[]; onRenew?: () => void }) {
  const [on, setOn] = useState<string>(words.phones[/Android/.test(navigator.userAgent) ? 1 : 0]!)
  const { asks, all: [first, ...others] } = examples(of, may)
  if (!inSteps(of)) {
    const step = first && !asks ? forScripts(scriptCommand(address, sent, first[0]), first[1]) : may.some((one) => ['care', 'room', 'lights'].includes(one)) ? forScripts(readCommand(address, sent), readsAll) : []
    return <><List all={step} /><p class="aside">{more}</p></>
  }
  if (!first) return null
  const isSticker = thingOf(of) === stickers
  const android = isSticker && on === words.phones[1]
  return (
    <>
      {!sent && <><p class="aside">{words.gone}</p><Kept of="key" /><button class="wide" onClick={onRenew}>{words.renew}</button></>}
      {isSticker && <Choice options={words.phones.map((one) => ({ value: one, name: one }))} value={on} onChange={setOn} />}
      <List all={android ? forAndroid(stickerCommand(address, sent), first).slice(sent ? 0 : 2) // Without the key, there's nothing to import.
        : [...forShortcuts(asks ? askAt(address, first[0]) : logAt(address), sent, isSticker, first, asks), ...(isSticker ? forStickers : [])]} />
      {isSticker && !android && <p class="aside"><Marked say={olderPhones} /></p>}
      {others.length > 0 && (
        <>
          <p class="aside"><Marked say={(android ? nextSticker : (word: string) => nextOne(isSticker, word))(first[0])} /></p>
          <dl class="sayings">{others.map(([word, does]) => <div key={word}><dt>{word}</dt><dd><Marked say={upper(does) + alsoText(word)} /></dd></div>)}</dl>
        </>
      )}
    </>
  )
}
