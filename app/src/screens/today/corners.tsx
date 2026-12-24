// Who this is about, the room, and whatever else Today says. Each opens its sheet.
import type { ComponentChildren } from 'preact'
import { useRef } from 'preact/hooks'
import { nameInView, shelved } from '../../children.ts'
import type { Entry } from '../../core/index.ts'
import { baby, back, clover, flowers, lit, local, night, now, said, say } from '../../state.ts'
import { Flower } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { title } from '../../words/entries.ts'
import { when } from '../../words/time.ts'
import { afterName } from '../../words/shelf.ts'
import { lightsOn, room, type Corner } from '../../words/today.ts'
import { inPicture } from './picture.tsx'

const Words = ({ before, bold, rest, sign }: Corner & { sign?: ComponentChildren }) => (
  <>{(before || sign) && <span class="before">{sign}{before}</span>} {bold && <b>{bold}</b>} {rest && <span>{rest}</span>}</>
)

export const Baby = () => <button class="baby" aria-haspopup="dialog" onClick={() => open('us')}><Words {...baby.value} /></button>
// Stuffy air can wait until the morning.
const air = said(() => room(clover.state.value.now, now.value, local.value, night.value))
// The flower has its place there as long as there are any on the wall, so nothing moves as they go on.
export const Room = () => air.value && (
  <button class={lit.value ? 'room lit' : 'room'} aria-haspopup="dialog" onClick={() => open('room')}>
    <Words {...air.value} sign={!!flowers.value.length && <Flower shape="round" />} />{lit.value && <span class="unseen">, {lightsOn}</span>}
  </button>
)
export const Corners = () => <header><Baby /><Room /></header>

// "Fed", or "Wren fed" over the shelves
export function Lead() {
  const name = shelved.value ? nameInView.value : ''
  const words = name ? afterName(say.value, back.value > 0.01) : say.value.lead
  return name || words ? <span class="lead">{name && <b>{name}</b>}{words}</span> : null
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
  ? <button class="opens" aria-haspopup="dialog" aria-label={`${title(of)}, ${when(of.at, now.value, local.value)}`} onClick={() => open(`entry/${of.id}`)} />
  : null
