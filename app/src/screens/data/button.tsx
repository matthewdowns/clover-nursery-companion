// The button that lets a phone in when Clover can't be reached: where it is, and what the flowers do
import { buttonWords, unbroken } from '../../words/clover.ts'
import { Box, lamps } from './box.tsx'
import { boards } from './inside.tsx'
import { Telling } from './telling.tsx'

// What's behind the planter, just under the arch
const Behind = () => (
  <g class="behind">
    <path class="base" d="M-45.7 108h91.4v38a5 5 0 0 1-5 5h-81.4a5 5 0 0 1-5-5Z" />
    {boards.map(([name, d]) => name !== 'light' && <path key={name} class="board" d={d} />)}
    <path class="cable" d="M0 140V206" />
    <path class="plug" d="M-6.2 105H6.2v35.5a2 2 0 0 1-2 2h-8.4a2 2 0 0 1-2-2Z" />
    <path class="pad" d="M-15.4 105h6.1v11h-6.1Z" />
    <text x="-14.4" y="122.5">{buttonWords.pad}</text>
  </g>
)
const Driver = () => (
  <g class="driver"><path d="M-16.2 154h2v20h-2Z" /><rect x="-20.7" y="173" width="11" height="26" rx="4" /></g>
)

// What it lets in is a new Wi-Fi, or a phone without a code. Setup shows it outside of a sheet.
export const Steps = ({ last }: { last: string }) => (
  <div class="telling to-press">
    <ol class="shown">
      <li><Box view="-38 114 76 76"><Driver /></Box>{buttonWords.steps[0]}</li>
      <li><Box view="-31 101 40 41" planter={90} under={<Behind />}><circle class="press" cx="-12.4" cy="110.5" r="4" /></Box>{buttonWords.steps[1]}</li>
      {lamps().length > 0 && <li><Box view="-60 -12 120 120" glow="hotspot" />{buttonWords.steps[2]}</li>}
    </ol>
    <p class="tells">{unbroken(buttonWords.then)}</p>
    <a class="wide other" href={`http://${buttonWords.page}`} target="_blank" rel="noreferrer">{buttonWords.open}</a>
    <p class="tells">{unbroken(last)}</p>
  </div>
)
export const HoldButton = () => <Telling say={buttonWords.title} more={buttonWords.why}><Steps last={buttonWords.same} /></Telling>
