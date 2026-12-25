// A heart: sending one, with a few words if you like, and opening one
import { useState } from 'preact/hooks'
import type { Entry } from '../../core/index.ts'
import { names } from '../../children.ts'
import { isTheirs } from '../../day/log.ts'
import { clover, entries, keep, local, me, nameOf, night, now, personAt, recall } from '../../state.ts'
import { Card, Field, Main, Row } from '../../ui/kit.tsx'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { shortDate } from '../../words/time.ts'
import { heart as say, heartFor, heartWords, quoted, sentSmall, sentWords, together, us } from '../../words/us.ts'
import { takeAway } from '../care/acts.ts'
import { useHeart } from './acts.ts'
import { Missing, useEntry } from './kept.tsx'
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
  const { sent = known ? { id: known, late: true } : undefined, send } = useHeart(others.value)
  const one = sent && heartAt(sent.id)
  const had = one?.entry.d.text ?? ''
  const [typed, setTyped] = useState(() => recall<string>(draft))
  const type = (words?: string) => {
    setTyped(words)
    keep(draft, words?.trim() ? words : null)
  }
  const text = typed ?? had
  const them = others.value.map((each) => each.name)
  const to = together(them) || names.value
  const waits = text.trim() !== had
  const [added, setAdded] = useState(false) // After the lights had their glow
  const add = async () => {
    if (!(await clover.edit(sent!.id, { d: { text: text.trim() || null } })).ok) return
    type()
    setAdded(true)
  }
  const small = sent?.wrong ? sent.wrong : waits ? (text.trim() ? say.draft(!!sent) : say.still) : !sent ? them.length ? say.will(to, night.value) : ''
    : sentSmall({ ...sent, glows: !!sent.glows && !added, night: night.value }, one?.save, them.length ? to : '', had ? say.message : say.name)
  return (
    <Sheet
      page title={say.to(to)} kind="us"
      foot={sent?.id
        ? <>
          {waits ? <Main onClick={add}>{text.trim() ? us.send : say.unsay}</Main> : <Main onClick={shut}>{say.done}</Main>}
          <button class="quiet" onClick={() => { if (one) void takeAway(one.entry); shut() }}>{say.back}</button>
        </>
        : <Main onClick={() => void send(text.trim()).then((ok) => { if (ok) type() })}>{waits ? say.both : heartFor(them)}</Main>}
    >
      <Card>
        <Field name={say.words} hint={say.hint} value={text} most={most} long onType={(words) => type(words.replace(/\n/g, ' '))} />
        <p role="status">{small}</p>
      </Card>
    </Sheet>
  )
}

function Theirs({ heart }: { heart: Entry<'heart'> }) {
  const who = personAt(heart.by)
  const { sent, send } = useHeart(who ? [who] : [])
  const seen = sent && heartAt(sent.id)
  const { big, small } = sent ? sentWords({ ...sent, night: night.value }, seen?.save, nameOf(heart.by), seen?.entry.d.text) : heartWords(heart, nameOf, now.value, local.value)
  return (
    <Sheet page title={say.from(nameOf(heart.by))} kind="us" foot={sent?.id ? <Main onClick={shut}>{say.done}</Main> : <Main onClick={() => void send()}>{say.reply}</Main>}>
      <Card kind="words"><div role="status"><p><b>{big}</b></p>{small && <p>{small}</p>}</div></Card>
      <Earlier than={heart} />
    </Sheet>
  )
}

// The words of the others are kept too.
function Earlier({ than }: { than: Entry }) {
  const all = entries.value.flatMap((one) => (one.kind === 'heart' && one.d.text && one.id !== than.id && one.at <= than.at ? [one] : []))
  if (!all.length) return null
  return <Card title={say.earlier}>{all.map((one) => <Row key={one.id} name={quoted(one.d.text!)} note={[writerOf(one)?.name, shortDate(one.at, local.value)].filter(Boolean).join(', ')} />)}</Card>
}
