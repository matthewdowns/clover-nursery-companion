// Who this is about, and the room. Each opens its sheet.
import { baby, roomNow } from '../../state.ts'
import { open } from '../../ui/route.ts'
import type { Corner } from '../../words/today.ts'

const Words = ({ bold, rest }: Corner) => <>{bold && <b>{bold}</b>} <span>{rest}</span></>

export const Baby = () => <button class="baby" aria-haspopup="dialog" onClick={() => open('us')}><Words {...baby.value} /></button>
export const Room = () => roomNow.value && <button class="room" aria-haspopup="dialog" onClick={() => open('room')}><Words {...roomNow.value} /></button>
export const Corners = () => <header><Baby /><Room /></header>
