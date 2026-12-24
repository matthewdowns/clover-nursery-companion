// Who this is about, the room, and whatever else Today says. Each opens its sheet.
import { useRef } from 'preact/hooks'
import { nameInView, shelved, whose } from '../../children.ts'
import type { Entry } from '../../core/index.ts'
import { baby, clover, family, flowers, lit, local, look, night, now, said, say } from '../../state.ts'
import { Flower } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { title } from '../../words/entries.ts'
import { when } from '../../words/time.ts'
import { afterName } from '../../words/shelf.ts'
import { lightsOn, room, type Corner } from '../../words/today.ts'
import { inPicture } from './picture.tsx'

const Words = ({ before, bold, rest }: Corner) => (
  <>{before && <span class="before">{before}</span>} {bold && <b>{bold}</b>} {rest && <span>{rest}</span>}</>
)

export const Baby = () => <button class="baby" aria-haspopup="dialog" onClick={() => open('us')}><Words {...baby.value} /></button>
// Stuffy air can wait until the morning.
const air = said(() => room(clover.state.value.now, now.value, local.value, night.value, family.value.own ? family.value.room : undefined))
// The light is named before the room, which stays where it is as one goes on.
// Above the rows of twins Bloom keeps its place free at all times, so the flower doesn't change its size then.
export const Room = () => {
  const [on, keeps] = [lit.value.length > 0, look.value === 'bloom' && shelved.value]
  return air.value && (
    <button class="room" aria-haspopup="dialog" onClick={() => open('room')}>
      {(on || keeps) && <span class={`lighted ${nameInView.value.length > 11 ? 'under' : ''} ${on ? '' : 'unlit'}`}><Flower shape="round" />{lightsOn(lit.value, flowers.value.length)}</span>} <Words {...air.value} />
    </button>
  )
}
export const Corners = () => <header><Baby /><Room /></header>

// "Last feed started", and "Last feed" where there's little room
export const Began = ({ words }: { words: string }) => {
  const [, before, began] = /^(.*last feed)( started)$/i.exec(words) ?? []
  return <>{before ?? words}{began && <span class="began">{began}</span>}</>
}
export function Lead() {
  const name = shelved.value ? nameInView.value : ''
  const words = name ? afterName(say.value) : say.value.lead
  return name || words ? <span class="lead">{name && <b>{name}</b>}<Began words={words} /></span> : null
}

// The words come in from the same side as the picture does, once somebody has turned to another child.
export function useTurned(): { key?: number; class?: string; style?: Record<string, number> } {
  const was = useRef({ nth: inPicture.value, way: 0 })
  const nth = inPicture.value
  if (nth !== was.current.nth) was.current = { nth, way: Math.sign(nth - was.current.nth) }
  const { way } = was.current
  return way ? { key: nth, class: 'turned', style: { '--way': way } } : {}
}

// Lies over a fact, unseen, and opens the entry behind it.
export const Over = ({ of }: { of: Entry | undefined }) => of
  ? <button class="opens" aria-haspopup="dialog" aria-label={`${whose(of) && `${whose(of)}: `}${title(of)}, ${when(of.at, now.value, local.value)}`} onClick={() => open(`entry/${of.id}`)} />
  : null
