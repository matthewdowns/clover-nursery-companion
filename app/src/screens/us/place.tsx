// The page Family: what one parent sends to the other, the letters, and what the family wrote down about itself
import { useEffect, useMemo } from 'preact/hooks'
import { contactsOf, howToOf } from '../../core/index.ts'
import { arrived, isFor, lettersOf } from '../../day/letters.ts'
import { between } from '../../day/us.ts'
import { children, clover, entries, family, local, me, nameOf, night, now, personAt } from '../../state.ts'
import { Card, Main, Row } from '../../ui/kit.tsx'
import { open, place } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { cardsSay, contactsSay, familySay, pages, together as few } from '../../words/settings.ts'
import { arrivedWords, betweenWords, heart as heartWords, heartFor, letter, sentWords, together, turn, us, whoIsIn } from '../../words/us.ts'
import { Helplines } from '../care/hard.tsx'
import { inHere } from '../settings/who.ts'
import { isGone, leave } from '../today/notes.ts'
import { useHeart } from './acts.ts'
import { begun } from './letter.tsx'
import { Letters } from './letters.tsx'
import { askWho, helpers, isHere, others, writeTo } from './who.ts'

export const Us = ({ id }: { id: string }) => (id === 'letters' ? <Letters /> : id === 'helplines' ? <Helplines /> : <Home />)

// What passed between you last. A heart is read here as well as on its own page.
function Latest({ to }: { to: string }) {
  const one = between(entries.value, me.value, now.value)
  const { id } = one ? (one.is === 'heart' ? one.heart : one.turn) : { id: '' }
  const isNew = useMemo(() => one?.is === 'heart' && !isGone(`heart:${id}`), [id])
  useEffect(() => { if (isNew) leave(`heart:${id}`) }, [id])
  if (!one) return null
  const { big, small } = betweenWords(one, clover.entries.value.get(id)?.save, nameOf, to, me.value, now.value, local.value, isNew)
  return <Row name={big} note={small} onClick={() => open(`${one.is === 'heart' ? 'heart' : 'turn'}/${id}`)} />
}

// What needs a second person is only there with one.
function Them() {
  const { sent, send } = useHeart(others.value)
  const them = others.value.map((one) => one.name)
  const to = together(them)
  const { entry, save } = clover.entries.value.get(sent?.id ?? '') ?? {}
  const is = sent && sentWords({ ...sent, night: night.value }, save, to, entry?.kind === 'heart' ? entry.d.text : '')
  return (
    <Card kind="them" title={<>{to}{others.value.some((one) => isHere(one.number)) && <small> {us.here}</small>}</>}>
      <div class="sends">
        <Main onClick={() => void send()}>{heartFor(them)}</Main>
        {!is && <p class="note">{heartWords.will(to, night.value)}</p>}
      </div>
      <div class="last-between" role="status">
        {is ? <Row name={is.big} note={is.small} {...(sent.id ? { act: is.more ? heartWords.hint : heartWords.open, onClick: () => open(`heart/${sent.id}`) } : {})} /> : <Latest to={to} />}
      </div>
      <Row name={turn.tell(to)} note={us.sums(to)} onClick={() => open('turn')} />
    </Card>
  )
}

function Home() {
  useEffect(() => {
    void clover.loadKinds('letter')
    const again = setInterval(askWho, 15_000)
    return () => clearInterval(again)
  }, [])
  const { folded, read } = lettersOf(entries.value, personAt(me.value), now.value)
  const unread = folded.find((one) => arrived(one, now.value) && isFor(one, writeTo.value))
  const arrives = unread && arrivedWords(unread, nameOf(unread.by), !children.value.some(({ name }) => name === unread.d.to), now.value, local.value)
  const draft = place.value && begun() // Looks again once the letter closes
  const small = arrives ? `${arrives.big}, ${arrives.small}` : draft ? letter.goOn[1] : folded.length + read.length ? '' : letter.forWhom([...new Set([...children.value, ...others.value].map((one) => one.name).filter(Boolean))])
  const isIn = whoIsIn(helpers.value.map((one) => ({ name: nameOf(one.person ?? undefined) || one.name, ends: one.ends })), now.value, local.value)
  return (
    <Sheet page title={us.title} kind="us">
      {others.value.length > 0 && <Them />}
      <Card><Row name={letter.all} note={small} icon="letter" onClick={() => open('us/letters')} /></Card>
      <Card>
        <Row name={pages.people} note={isIn.includes(' until ') ? isIn : few(inHere.value.map((one) => one.name))} onClick={() => open('settings/people')} />
        <Row name={pages.family} note={familySay(children.value, family.value.paused, now.value, local.value)} onClick={() => open('settings/family')} />
        <Row name={pages.contacts} note={contactsSay(contactsOf(clover.single('contacts')))} onClick={() => open('settings/contacts')} />
        <Row name={pages.how} note={cardsSay(howToOf(clover.single('howTo')))} onClick={() => open('settings/how')} />
      </Card>
    </Sheet>
  )
}
