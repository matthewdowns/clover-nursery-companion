// A heart: sending one, with a few words if you like, and opening one
import { useState } from 'preact/hooks'
import { names } from '../../children.ts'
import type { Entry } from '../../core/index.ts'
import { isTheirs } from '../../day/log.ts'
import { clover, entries, local, me, nameOf, now, personAt } from '../../state.ts'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { shortDate, when } from '../../words/time.ts'
import { heart as say, heartFor, quoted, sentSmall, together, us } from '../../words/us.ts'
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

// Yours, before and after it has left. Words can come later too.
function Mine({ id: known }: { id: string }) {
  const { sent = known ? { id: known, late: true } : undefined, lit, send } = useHeart(others.value)
  const one = sent && heartAt(sent.id)
  const [words, type] = useState(one?.entry.d.text)
  const you = personAt(me.value)
  const text = words ?? one?.entry.d.text ?? ''
  const to = together(others.value.map((each) => each.name)) || names.value
  const more = one && text.trim() !== (one.entry.d.text ?? '') // Words that haven't left yet
  const save = () => { if (more) void clover.edit(one.entry.id, { d: { text: text.trim() || null } }) }
  const cells = others.value.length ? others.value.map((who) => ({ who, to: true })) : you ? [{ who: you, to: true }] : []
  return (
    <Sheet title={say.to(to)} kind="us heart">
      <Scene
        cells={cells} lit={lit}
        words={<Write name={say.words} hint={say.hint} value={text} most={most} small={sent && sentSmall(sent, one?.save, others.value.length ? to : '')} onType={type} onDone={save} />}
        acts={sent?.id
          ? [{ name: more ? us.send : one?.save === 'saved' ? say.sent : say.leaving, icon: 'check', go: shut }, { name: say.back, icon: 'close', go: () => { void clover.remove(sent.id); shut() } }]
          : [{ name: heartFor(others.value.map((each) => each.name)), icon: 'heart', go: (button) => void send(button, text.trim()) }]}
      />
    </Sheet>
  )
}

function Theirs({ heart }: { heart: Entry<'heart'> }) {
  const who = personAt(heart.by)
  const { sent, lit, send } = useHeart(who ? [who] : [])
  const at = when(heart.at, now.value, local.value)
  const name = nameOf(heart.by)
  return (
    <Sheet title={say.from(name)} kind="us heart">
      <Scene
        cells={who ? [{ who, to: true }] : []} lit={lit}
        words={sent ? <OnItsWay sent={sent} to={name} /> : <Said lines={{ big: heart.d.text ? quoted(heart.d.text) : say.plain, small: at }} />}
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
