// All three looks on the same made-up day, to tap through before the real screens are built.
import { effect, signal } from '@preact/signals'
import { render, type FunctionComponent } from 'preact'
import { still } from '../src/look/canvas.ts'
import { paints } from '../src/look/hills.ts'
import { BlocksToday } from './blocks.tsx'
import { BloomToday } from './bloom.tsx'
import { BlocksDays, BloomDays, forget, HillsDays } from './days.tsx'
import { More, Tabs } from './dock.tsx'
import { HillsToday } from './hills.tsx'
import { Icon } from './icons.tsx'
import { begin, finish, look, night, now, quick, setClock, tab, type LookName } from './state.ts'
import { clockSays, receiptWords } from './words.ts'

const looks: Record<LookName, { title: string; today: FunctionComponent; days: FunctionComponent }> = {
  hills: { title: 'Hills', today: HillsToday, days: HillsDays },
  bloom: { title: 'Bloom', today: BloomToday, days: BloomDays },
  blocks: { title: 'Blocks', today: BlocksToday, days: BlocksDays },
}
const names = Object.keys(looks) as LookName[]

const Book = () => (
  <main class="page book">
    <h1>Book</h1>
    <p>Letters, firsts, photos and little hearts will be kept here. This page isn’t in this version yet.</p>
  </main>
)

function Phone({ name }: { name: LookName }) {
  const Page = tab.value === 'today' ? looks[name].today : tab.value === 'days' ? looks[name].days : Book
  return (
    <div class="phone" data-look={name} data-tab={tab.value} data-night={night.value ? '' : undefined}>
      <Page key={tab.value} />
      <Tabs />
      <More />
    </div>
  )
}

function choose(name: LookName, button: HTMLElement) {
  if (name === look.value) return
  const swap = () => {
    look.value = name
    return new Promise<void>((done) => setTimeout(done))
  }
  if (still() || !document.startViewTransition) return void swap()
  const box = button.getBoundingClientRect()
  const [x, y] = [box.left + box.width / 2, box.top + box.height / 2]
  const { style, clientWidth, clientHeight } = document.documentElement
  style.setProperty('--x', `${x}px`)
  style.setProperty('--y', `${y}px`)
  style.setProperty('--far', `${Math.hypot(Math.max(x, clientWidth - x), Math.max(y, clientHeight - y))}px`)
  document.startViewTransition(swap)
}

const setting = signal(false)
const sky = `linear-gradient(90deg, ${Array.from({ length: 25 }, (_, i) => paints((i + 6) % 24).sky[3]).join()})`

const Bar = () => (
  <div class="bar">
    {setting.value
      ? <>
          <input
            id="clock" type="range" min={360} max={1800} step={5} value={Math.round(now.value * 12) * 5} aria-label="Time of day" aria-valuetext={clockSays.value}
            style={{ '--sky': sky }} onInput={(e) => setClock(+e.currentTarget.value / 60)} ref={(one) => one?.focus({ preventScroll: true })}
          />
          <output for="clock">{clockSays}</output>
          <button class="time" onClick={() => (setting.value = false)}>Done</button>
        </>
      : <>
          <div class="looks" role="group" aria-label="Look">
            {names.map((name) => <button key={name} aria-pressed={look.value === name} onClick={(e) => choose(name, e.currentTarget)}>{looks[name].title}</button>)}
          </div>
          <button class="time" aria-label={`${clockSays.value}. Change the time`} onClick={() => (setting.value = true)}>
            <Icon name={quick.value ? 'quick' : night.value ? 'moon' : 'sun'} size={19} />{clockSays}
          </button>
        </>}
  </div>
)

const room = matchMedia('(min-width: 1160px)')
const three = signal(room.matches)
room.addEventListener('change', () => (three.value = room.matches))

const App = () => (
  <>
    <Bar />
    <div class={`phones ${three.value ? 'three' : ''}`}>
      {(three.value ? names : [look.value]).map((name) => <Phone key={name} name={name} />)}
    </div>
    <p class="unseen" role="status">{receiptWords.value.title && `${receiptWords.value.title}, ${receiptWords.value.small}`}</p>
  </>
)

// The look someone picked is only remembered on this device.
try {
  const kept = localStorage.getItem('look')
  if (kept && kept in looks) look.value = kept as LookName
} catch { /* A private window may not allow it. */ }
effect(() => {
  const name = look.value
  try { localStorage.setItem('look', name) } catch { /* Then it starts with Hills. */ }
})
effect(() => { if (tab.value === 'days') forget() })

// Every look's letters load now, so a change of look never waits for them.
for (const font of ['400 80px "Instrument Serif"', '600 40px Nunito', '700 40px "Bricolage Grotesque"']) void document.fonts.load(font)

addEventListener('pointerdown', finish, { capture: true })
addEventListener('keydown', finish, { capture: true })
render(<App />, document.getElementById('app')!)
begin(1100)
