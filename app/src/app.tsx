// The whole app: the look someone picked, the tabs, and the sheets on top
import '@preact/signals'
import { render } from 'preact'
import type { Clover } from './core/index.ts'
import { SheetNamed } from './screens/sheets.tsx'
import { announced, forgetReceipts } from './screens/today/acts.ts'
import { BlocksToday } from './screens/today/blocks.tsx'
import { BloomToday } from './screens/today/bloom.tsx'
import { HillsToday } from './screens/today/hills.tsx'
import { keepSeen } from './screens/today/notes.ts'
import { begin, line, look } from './state.ts'
import { showChoices } from './ui/choices.ts'
import { colourEdges } from './ui/edges.ts'
import { follow, place } from './ui/route.ts'
import { Sheets } from './ui/sheet.tsx'
import { followTextSize } from './ui/size.ts'
import { Tabs } from './ui/tabs.tsx'

const todays = { hills: HillsToday, bloom: BloomToday, blocks: BlocksToday }

function App() {
  const Today = todays[look.value]
  return (
    <div class="app" data-tab={place.value.tab}>
      {/* A new day starts a new picture. */}
      <div class="pane"><Today key={line.value.midnight} /></div>
      <Tabs />
      <Sheets Sheet={SheetNamed} />
      <p class="unseen" role="status">{announced}</p>
    </div>
  )
}

export function start(clover: Clover, where: Element) {
  begin(clover)
  showChoices()
  followTextSize()
  follow()
  forgetReceipts()
  keepSeen()
  colourEdges()
  where.replaceChildren()
  render(<App />, where)
}
