// Who this is about, the room, and whatever else Today says. Each opens its sheet.
import type { Entry } from '../../core/index.ts'
import { baby, local, now, roomNow } from '../../state.ts'
import { open } from '../../ui/route.ts'
import { title } from '../../words/entries.ts'
import { when } from '../../words/time.ts'
import type { Corner } from '../../words/today.ts'

const Words = ({ bold, rest }: Corner) => <>{bold && <b>{bold}</b>} <span>{rest}</span></>

export const Baby = () => <button class="baby" aria-haspopup="dialog" onClick={() => open('us')}><Words {...baby.value} /></button>
export const Room = () => roomNow.value && <button class="room" aria-haspopup="dialog" onClick={() => open('room')}><Words {...roomNow.value} /></button>
export const Corners = () => <header><Baby /><Room /></header>

// Lies over a fact, unseen, and opens the entry behind it.
export const Over = ({ of }: { of: Entry | undefined }) => of
  ? <button class="opens" aria-haspopup="dialog" aria-label={`${title(of)}, ${when(of.at, now.value, local.value)}`} onClick={() => open(`entry/${of.id}`)} />
  : null
