// A heart: sending one, with a few words if you like, and opening one
import { useState } from 'preact/hooks'
import { names } from '../../children.ts'
import type { Entry } from '../../core/index.ts'
import { isTheirs } from '../../day/log.ts'
import { clover, entries, keep, local, me, nameOf, night, now, personAt, recall } from '../../state.ts'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { shortDate } from '../../words/time.ts'
import { heart as say, heartFor, heartWords, quoted, sentSmall, together, us } from '../../words/us.ts'
import { takeAway } from '../care/acts.ts'
import { useHeart } from './acts.ts'
import { Blossom } from './flowers.tsx'
import { Missing, useEntry } from './kept.tsx'
import { OnItsWay, Said, Write } from './said.tsx'
import { Scene } from './scene.tsx'
import { others, writerOf } from './who.ts'

const most = 80
const heartAt = (id: string) => {
  const seen = clover.entries.value.get(id)
  return seen?.entry.kind === 'heart' ? { entry: seen.entry, save: seen.save } : undefined
}

export function Heart({ id }: { id: string }) {
  const { one, looking } = useEntry(id, 'heart')
  if (looking) return null
  if (id && !one) return <Missing title={say.name} />
  return one && isTheirs(one, me.value) ? <Theirs heart={one} /> : <Mine id={id} />
}

// Yours, before and after it has left. Words can come later too. Only the button sends them: until then they're a draft
// on this phone, which the next heart has too.
const draft = 'clover.message'
function Mine({ id: known }: { id: string }) {
  const { sent = known ? { id: known, late: true } : undefined, lit, send } = useHeart(others.value)
  const one = sent && heartAt(sent.id)
  const had = one?.entry.d.text ?? ''
  const [typed, setTyped] = useState(() => recall<string>(draft))
  const type = (words?: string) => {
    setTyped(words)
    keep(draft, words?.trim() ? words : null)
  }
  const [text, you] = [typed ?? had, personAt(me.value)]
  const to = together(others.value.map((each) => each.name)) || names.value
  const waits = text.trim() !== had
  const [added, setAdded] = useState(false) // After the lights had their glow
  const add = async () => {
    if (!(await clover.edit(sent!.id, { d: { text: text.trim() || null } })).ok) return
    type()
    setAdded(true)
  }
  const cells = others.value.length ? others.value.map((who) => ({ who, to: true })) : you ? [{ who: you, to: true }] : []
  const small = sent?.wrong ? sent.wrong : waits ? (text.trim() ? say.draft(!!sent) : say.still) : !sent ? others.value.length ? say.will(to, night.value) : undefined : sentSmall({ ...sent, glows: !!sent.glows && !added, night: night.value }, one?.save, others.value.length ? to : '', had ? say.message : say.name)
  return (
    <Sheet title={say.to(to)} kind="us heart">
      <Scene
        cells={cells} lit={lit}
        words={<Write name={say.words} hint={sent?.id ? say.more : say.hint} value={text} most={most} small={small} onType={type} />}
        acts={sent?.id
          ? [waits ? { name: text.trim() ? us.send : say.unsay, icon: 'letter', go: () => void add() } : { name: say.done, icon: 'check', go: shut }, { name: say.back, icon: 'close', go: () => { if (one) void takeAway(one.entry); shut() } }]
          : [{ name: waits ? say.both : heartFor(others.value.map((each) => each.name)), icon: 'heart', go: (button) => void send(button, text.trim()).then((ok) => { if (ok) type() }) }]}
      />
    </Sheet>
  )
}

function Theirs({ heart }: { heart: Entry<'heart'> }) {
  const who = personAt(heart.by)
  const { sent, lit, send } = useHeart(who ? [who] : [])
  return (
    <Sheet title={say.name} kind="us heart">
      <Scene
        cells={who ? [{ who, to: true }] : []} lit={lit}
        words={sent ? <OnItsWay sent={sent} to={nameOf(heart.by)} /> : <Said lines={heartWords(heart, nameOf, now.value, local.value)} />}
        acts={[{ name: say.reply, icon: 'heart', go: (button) => void send(button) }]}
      />
      <Earlier than={heart} />
    </Sheet>
  )
}

// The words of the others are kept too.
function Earlier({ than }: { than: Entry }) {
  const all = entries.value.flatMap((one) => (one.kind === 'heart' && one.d.text && one.id !== than.id && one.at <= than.at ? [one] : []))
  if (!all.length) return null
  return (
    <section class="earlier-hearts">
      <h3>{say.earlier}</h3>
      <ul>
        {all.map((one) => {
          const who = writerOf(one)
          return <li key={one.id}>{who && <Blossom of={who} />}<p>{quoted(one.d.text!)}<small>{shortDate(one.at, local.value)}</small></p></li>
        })}
      </ul>
    </section>
  )
}
