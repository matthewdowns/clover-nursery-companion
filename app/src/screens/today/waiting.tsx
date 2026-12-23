// What there is to do while a family still waits for the baby
import { Icon } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'

const letter = () => open('letter')
const room = () => open('room')
const born = () => open('born')

export const WaitingDock = () => (
  <div class="dock">
    <div class="feed">
      <button class="main" onClick={letter}><span class="disc" aria-hidden="true"><Icon name="note" /></span><span class="text"><b>Write a letter</b></span></button>
    </div>
    <div class="pair"><button onClick={room}>The room</button><button onClick={born}>They’re here</button></div>
  </div>
)

export const WaitingButtons = () => (
  <div class="buttons"><button class="main" onClick={letter}>Write a letter</button><button onClick={room}>The room</button><button onClick={born}>They’re here</button></div>
)
