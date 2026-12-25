// Everything else there is to log, and the doors to the other places
import { useEffect } from 'preact/hooks'
import { nameChosen, names, several, unshelved, whose as whoseItIs } from '../children.ts'
import type { Kind } from '../core/index.ts'
import { baby, bare, child, cries, expecting, items, local, night, now, off, roomNow } from '../state.ts'
import { Icon, type IconName } from '../ui/icons.tsx'
import { turnNight } from '../ui/looks.ts'
import { go, shut, swap } from '../ui/route.ts'
import { Sheet } from '../ui/sheet.tsx'
import { InView } from '../ui/whose.tsx'
import { together } from '../words/children.ts'
import { crying, doorWords, handOff, heartFor, more, openNames, ownTap, savesFor } from '../words/more.ts'
import { ageAt } from '../words/time.ts'
import { ofBabies, ownTapOf, tapOf, things, type Tap, type Thing } from './things.ts'
import { note, opened, seen } from './today/notes.ts'
import { cry, diaper, fallAsleep } from './today/acts.ts'
import { askWho, known, others } from './us/who.ts'

const daily: readonly { kind: Kind; icon: IconName; tone: Thing['tone']; name: string; act: () => void }[] = [
  { kind: 'bottle', icon: 'bottle', tone: 'fed', name: more.feed, act: () => swap('log/feed') },
  { kind: 'diaper', icon: 'drop', tone: 'changed', name: more.wet, act: () => { void diaper('wet'); shut() } },
  { kind: 'diaper', icon: 'drop', tone: 'changed', name: more.dirty, act: () => { void diaper('dirty'); shut() } },
  { kind: 'sleep', icon: 'moon', tone: 'slept', name: more.asleep, act: () => { void fallAsleep(); shut() } },
]

const words = (corner: { bold?: string; rest: string } | undefined) => corner && [corner.bold, corner.rest].filter(Boolean).join(' ')

// What saves at once says for whom.
const Name = ({ name, whose }: { name: string; whose?: string | undefined }) => <span>{name}{whose && <small> {savesFor(whose)}</small>}</span>
const Tile = ({ icon, tone, tap: { name, sheet, act, ends }, whose }: Pick<Thing, 'icon' | 'tone'> & { tap: Tap; whose?: string | undefined }) => (
  <button class={tone} onClick={() => (sheet ? swap(sheet) : (act!(), shut()))}><Icon name={icon} size={26} /><Name name={name} whose={sheet ? '' : ends && whose ? whoseItIs(ends) : whose} /></button>
)

// What the other parent sent, a pinned note, and whatever else there's to say. Opened, most of it goes.
function News() {
  const one = note.value
  useEffect(() => { if (one) seen.value = one.id }, [one?.id])
  if (!one) return null
  const { words, open: sheet, book } = one
  if (!sheet && !book) return <p class="news">{words}</p>
  return <button class="news" onClick={() => { opened(one); if (sheet) swap(sheet); else go('book') }}><span>{one.pin && <Icon name="pin" size={18} />}{words}</span><Icon name="later" size={18} /></button>
}

export function More() {
  const born = child.value?.born
  const isNew = !!born && ageAt(born, now.value, local.value).days < 14 // As long as Today says it, too
  const whoseIf = (kind: Kind) => (several.value ? nameChosen(kind) : '')
  const doors = [
    ...(bare.value ? [] : [{ sheet: 'room', ...doorWords.room, small: words(roomNow.value) }]),
    { sheet: 'us', ...doorWords.us, small: several.value ? names.value : words(baby.value) },
    { sheet: 'doctor', ...doorWords.doctor },
    { sheet: 'hard', ...doorWords.hard },
    ...(isNew ? [{ sheet: 'expect', ...doorWords.expect }] : []),
    { sheet: 'settings', ...doorWords.settings },
  ]
  useEffect(() => void askWho(), [])
  const to = known.value ? others.value.flatMap(({ name }) => name || []) : []
  const older = unshelved.value // They have everything here. The first thing that's logged gives them a shelf.
  const shown = things.filter((one) => one.kind !== 'heart' && !off.value.has(one.kind) && !(expecting.value && one.kind !== 'note' && one.kind !== 'photo') && !(older && ofBabies.has(one.kind)))
  const owns = !expecting.value && !off.value.has('custom')
  const own = owns ? items.value.filter((one) => one.symbol !== 'crying') : []
  const cried = items.value.find((one) => one.symbol === 'crying')
  return (
    <Sheet
      title={more.title}
      tools={(
        <button class="shut named" onClick={() => turnNight(!night.value, shut)}>
          <Icon name={night.value ? 'sun' : 'moon'} />{night.value ? more.leaveNight : more.night}
        </button>
      )}
    >
      <News />
      <InView both={!older} />
      <div class="also kinds">
        {shown.map((one) => <Tile key={one.kind} {...one} tap={tapOf(one)} whose={one.kind === 'pump' ? '' : whoseIf(one.kind)} />)}
        {!expecting.value && !off.value.has('growth') && <Tile icon="growth" tone="changed" tap={{ name: openNames.growth, sheet: 'growth/new' }} />}
        {older && daily.map(({ kind, icon, tone, name, act }) => !off.value.has(kind) && <button key={name} class={tone} onClick={act}><Icon name={icon} size={26} /><Name name={name} whose={kind === 'bottle' ? '' : whoseIf(kind)} /></button>)}
        {!expecting.value && !older && cries.value && <Tile icon="cry" tone="slept" tap={cried ? ownTapOf(cried) : { name: ownTap(crying, true, false), act: () => void cry() }} whose={whoseIf('custom')} />}
        {own.map((one) => <Tile key={one.id} icon={one.timed ? 'own' : 'tag'} tone="slept" tap={ownTapOf(one)} whose={whoseIf('custom')} />)}
      </div>
      <div class="also">
        {!expecting.value && <button onClick={() => swap('past')}><Icon name="past" size={24} />{more.earlier}</button>}
        {!!others.value.length && !expecting.value && <button onClick={() => swap('turn')}><Icon name="switch" size={24} />{handOff(together(to))}</button>}
        {!off.value.has('heart') && <button onClick={() => swap('heart')}><Icon name="heart" size={24} />{heartFor(to)}</button>}
        {!expecting.value && <button onClick={() => swap('signs')}><Icon name="call" size={24} />{more.signs}</button>}
      </div>
      <div class="doors" role="group" aria-label={more.places}>
        {doors.map(({ name, small, sheet }) => (
          <button key={name} onClick={() => swap(sheet)}><b>{name}</b> {small && <small>{small}</small>}</button>
        ))}
      </div>
    </Sheet>
  )
}
