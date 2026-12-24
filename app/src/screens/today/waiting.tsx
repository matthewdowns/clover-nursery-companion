// What there is to do while a family still waits for the baby
import { nameInView } from '../../children.ts'
import { Icon } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { keys } from '../../words/today.ts'
import { Lines } from './shelves.tsx'

const letter = () => open('letter')
const room = () => open('room')
const born = () => open('born')

export const WaitingDock = () => (
  <div class="dock">
    <Lines />
    <div class="feed">
      <button class="main" onClick={letter}><span class="disc" aria-hidden="true"><Icon name="note" /></span><span class="text"><b>{keys.letter(nameInView.value)}</b></span></button>
    </div>
    <div class="pair"><button onClick={room}>{keys.room}</button><button onClick={born}>{keys.born}</button></div>
  </div>
)

export const WaitingButtons = () => (
  <div class="buttons"><button class="main" onClick={letter}>{keys.letter(nameInView.value)}</button><button onClick={room}>{keys.room}</button><button onClick={born}>{keys.born}</button></div>
)
