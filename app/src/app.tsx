// The whole app: which part of it this phone sees, the look someone picked, the tabs, and the sheets on top
import '@preact/signals'
import { computed, effect, untracked } from '@preact/signals'
import { render } from 'preact'
import type { Clover } from './core/index.ts'
import { Opening } from './screens/opening.tsx'
import { SheetNamed } from './screens/sheets.tsx'
import { announced, forgetReceipts } from './screens/today/acts.ts'
import { BlocksToday } from './screens/today/blocks.tsx'
import { BloomToday } from './screens/today/bloom.tsx'
import { HillsToday } from './screens/today/hills.tsx'
import { rememberNotes } from './screens/today/notes.ts'
import { Passing } from './screens/today/slot.tsx'
import { begin, children, line, look, stage } from './state.ts'
import { BlocksTwo } from './sketch/blocks.tsx'
import { BloomTwo } from './sketch/bloom.tsx'
import { HillsTwo } from './sketch/hills.tsx'
import { idea } from './sketch/ones.ts'
import { showChoices } from './ui/choices.ts'
import { columns, followColumns } from './ui/columns.ts'
import { colourEdges } from './ui/edges.ts'
import { followPage } from './ui/fresh.ts'
import { followRest, rest, whenIdle } from './ui/rest.ts'
import { follow, go, place } from './ui/route.ts'
import { Sheets } from './ui/sheet.tsx'
import { followTextSize } from './ui/size.ts'
import { Tabs } from './ui/tabs.tsx'
import { followVisits } from './visit.ts'
import { followAsking } from './screens/join/asking.ts'
import { places } from './words/frame.ts'

const todays = { hills: HillsToday, bloom: BloomToday, blocks: BlocksToday }
const twos = { hills: HillsTwo, bloom: BloomTwo, blocks: BlocksTwo } // SKETCH

function Home() {
  const { tab } = place.value
  const Today = (idea && children.value.length > 1 ? twos : todays)[look.value]
  const Beside = rest.value?.[tab === 'book' ? 'Book' : 'Days']
  const Third = rest.value?.RoomColumn
  return (
    <>
      <main>
        {/* A new day starts a new picture. */}
        {(columns.value > 1 || tab === 'today') && <div class="pane first"><Today key={line.value.midnight} /></div>}
        {(columns.value > 1 || tab !== 'today') && <div class="pane second">{Beside && <Beside />}{columns.value === 1 && <Passing />}</div>}
        {columns.value > 2 && <div class="pane third">{Third && <Third />}</div>}
      </main>
      <Tabs />
    </>
  )
}

// Not in, or not in any longer: what was open is for those who are.
const outside = computed(() => stage.value === 'Join' || stage.value === 'OtherClover')

function App() {
  const which = stage.value
  const Page = which === 'home' ? Home : which === 'opening' ? Opening : rest.value?.[which] ?? Opening
  return (
    <div class="app" data-tab={place.value.tab}>
      <Page />
      {!outside.value && <Sheets Sheet={SheetNamed} />}
      <p class="unseen" role="status">{announced}</p>
    </div>
  )
}

// Photos that no entry holds any longer go, once on each visit. If it fails, the next one tries again.
function tidyPhotos(clover: Clover) {
  let tidied = false
  effect(() => {
    if (tidied || !clover.state.value.caughtUp) return
    tidied = true
    whenIdle(() => void clover.tidyPhotos().catch(() => {}))
  })
}

export function start(clover: Clover, where: Element) {
  begin(clover)
  showChoices()
  followTextSize()
  followColumns()
  follow()
  forgetReceipts()
  followVisits()
  followAsking()
  rememberNotes()
  effect(() => { if (outside.value) untracked(() => { if (place.value.over.length) go('today') }) })
  colourEdges()
  effect(() => { document.title = place.value.tab === 'today' ? 'Clover' : `${places[place.value.tab]} \u00b7 Clover` })
  where.replaceChildren()
  render(<App />, where)
  followRest()
  followPage()
  tidyPhotos(clover)
}
