// What to do with a key: the steps in Shortcuts, on an Android phone, or for a script. What gets pasted there has a button
// to copy it here.
import { signal } from '@preact/signals'
import { Fragment } from 'preact'
import { useState } from 'preact/hooks'
import { address } from '../../state.ts'
import { copyWords } from '../../ui/copy.ts'
import { Choice } from '../../ui/kit.tsx'
import { keyWords } from '../../words/settings.ts'
import { forAndroid, forScripts, forShortcuts, forStickers, more, nextOne, nextSticker, olderPhones, others, stepWords as words, type Step } from '../../words/steps.ts'
import { logAt, scriptCommand, stickerCommand } from './sums.ts'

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

// `sent` is the key itself, or nothing if nobody knows it anymore.
export function Steps({ of, sent, may }: { of: string; sent: string; may: readonly string[] }) {
  const thing = thingOf(of)
  const [on, setOn] = useState<string>(words.phones[/Android/.test(navigator.userAgent) ? 1 : 0]!)
  const android = thing === stickers && on === words.phones[1]
  if (!inSteps(of)) return <><List all={forScripts(scriptCommand(address, sent))} /><p class="aside">{more}</p></>
  return (
    <>
      {thing === stickers && <Choice options={words.phones.map((one) => ({ value: one, name: one }))} value={on} onChange={setOn} />}
      <List all={android ? forAndroid(stickerCommand(address, sent)) : [...forShortcuts(logAt(address), sent, thing === stickers), ...(thing === stickers ? forStickers : [])]} />
      {thing === stickers && !android && <p class="aside"><Marked say={olderPhones} /></p>}
      {others(may).length > 0 && (
        <>
          <p class="aside"><Marked say={android ? nextSticker : nextOne(thing === stickers)} /></p>
          <dl class="sayings">{others(may).map(([word, logs]) => <div key={word}><dt>{word}</dt><dd>{logs}</dd></div>)}</dl>
        </>
      )}
    </>
  )
}
