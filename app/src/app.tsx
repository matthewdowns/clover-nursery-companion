// The whole app: which part of it this phone sees, the look someone picked, the tabs, and the sheets on top
import '@preact/signals'
import { computed, effect, untracked } from '@preact/signals'
import { render } from 'preact'
import { comeBackToShelves } from './children.ts'
import { phoneZoneSetting, type Clover } from './core/index.ts'
import { late } from './screens/helper/late.ts'
import { Opening } from './screens/opening.tsx'
import { SheetNamed } from './screens/sheets.tsx'
import { announced, forgetReceipts } from './screens/today/acts.ts'
import { asked, troubled } from './screens/today/slot.tsx'
import { BlocksToday } from './screens/today/blocks.tsx'
import { BloomToday } from './screens/today/bloom.tsx'
import { HillsToday } from './screens/today/hills.tsx'
import { rememberNotes } from './screens/today/notes.ts'
import { Passing } from './screens/today/slot.tsx'
import { answering, begin, clover, emptied, line, look, stage } from './state.ts'
import { showChoices } from './ui/choices.ts'
import { columns, followColumns } from './ui/columns.ts'
import { colourEdges } from './ui/edges.ts'
import { keepFocus } from './ui/focus.ts'
import { arrived, followPage } from './ui/fresh.ts'
import { followFingers } from './ui/press.ts'
import { fetchPart, followRest, here, pageNamed, whenIdle } from './ui/rest.ts'
import { follow, go, place } from './ui/route.ts'
import { Sheets } from './ui/sheet.tsx'
import { followTextSize } from './ui/size.ts'
import { keepTimesWhole } from './ui/whole.ts'
import { Tabs } from './ui/tabs.tsx'
import { followVisits } from './visit.ts'
import { asking, followAsking } from './screens/join/asking.ts'
import { places } from './words/frame.ts'

const todays = { hills: HillsToday, bloom: BloomToday, blocks: BlocksToday }

function Home() {
  const { tab } = place.value
  const Today = todays[look.value]
  const Beside = here.value.rest?.[tab === 'book' ? 'Book' : 'Days']
  const Third = here.value.rest?.RoomColumn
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
// A helper whose time is over still has the baby, and can read what their phone kept for that.
const keeps = computed(() => stage.value === 'Join' && !!late.value && place.value.over.every((one) => one === 'signs' || one === 'howto'))
// Whoever has emptied Clover is in, though, and another phone may ask them to let it in.
const letsIn = computed(() => stage.value === 'OtherClover' && emptied.value && clover.state.value.records !== 'other' && place.value.over.at(-1) === 'join')

function App() {
  const which = stage.value
  const Page = which === 'home' ? Home : which === 'opening' ? Opening : pageNamed(which) ?? Opening
  return (
    <div class="app" data-tab={place.value.tab}>
      <Page />
      {(!outside.value || letsIn.value || keeps.value) && <Sheets Sheet={SheetNamed} Passing={Passing} />}
      <p class="unseen" role="status">{announced}</p>
      <p class="unseen" role="status">{asked}</p>
      <p class="unseen" role="status">{!outside.value && troubled.value}</p>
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

// A new Clover runs on UTC until a phone tells it where it is.
function giveZone(clover: Clover) {
  const lost = computed(() => {
    const { records, you, zone } = clover.state.value
    return answering.value && records === 'fine' && you?.role === 'parent' && zone?.name === ''
  })
  effect(() => {
    const zone = lost.value && phoneZoneSetting()
    if (zone) void clover.api.setSettings({ zone }).catch(() => {}) // Then the next time that Clover answers
  })
}

export function start(clover: Clover, where: Element) {
  begin(clover)
  keepTimesWhole()
  showChoices()
  followTextSize()
  followColumns()
  follow()
  forgetReceipts()
  comeBackToShelves()
  followVisits()
  followAsking()
  effect(() => { if (asking.value.length) void fetchPart('seldom') }) // The next tap is on it.
  rememberNotes()
  effect(() => { if (outside.value && !keeps.value) untracked(() => { if (place.value.over.length) go('today') }) })
  colourEdges()
  effect(() => { document.title = place.value.tab === 'today' ? 'Clover' : `${places[place.value.tab]} \u00b7 Clover` })
  where.replaceChildren()
  render(<App />, where)
  arrived()
  followRest()
  followPage()
  followFingers()
  keepFocus()
  tidyPhotos(clover)
  giveZone(clover)
}
