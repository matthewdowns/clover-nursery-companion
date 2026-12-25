// Where someone is in the app. The phone's own back button closes the sheet on top, and then leaves the tab.
import { signal } from '@preact/signals'

export type Tab = 'today' | 'days' | 'book' | 'more'
export interface Place {
  tab: Tab
  day?: string | undefined // YYYY-MM-DD in Days. Without one it's today.
  over: readonly string[] // The open sheets, such as 'signs' or 'entry/00000000000000a1'. The last one is on top.
}
interface Step {
  place: Place
  added: boolean // Going back stays in the app.
  deep?: number | undefined // So many steps back is Today, with nothing open on it.
}

const tabs: readonly Tab[] = ['today', 'days', 'book', 'more']
const isDay = (words: string | undefined) => !!words && /^\d{4}-\d\d-\d\d$/.test(words)

export function placeOf(hash: string): Place {
  const words = hash.replace(/^#?\/?/, '')
  const [first = '', then] = words.split('/')
  if (first === 'days') return { tab: 'days', day: isDay(then) ? then : undefined, over: [] }
  if (!first || tabs.includes(first as Tab)) return { tab: (first as Tab) || 'today', over: [] }
  return { tab: 'today', over: /^[a-z]+(\/[\w-]+)*$/.test(words) ? [words] : [] }
}
export const hashOf = ({ tab, day, over }: Place) => `#/${over.at(-1) ?? (tab === 'today' ? '' : tab === 'days' && day ? `days/${day}` : tab)}`

const step = () => history.state as Step | null
export const place = signal<Place>(step()?.place ?? placeOf(location.hash))

const isHome = ({ tab, over }: Place) => tab === 'today' && !over.length
function show(next: Place, add: boolean) {
  const was = isHome(place.value) ? 0 : step()?.deep
  const deep = isHome(next) ? 0 : was !== undefined && add ? was + 1 : was || undefined
  const state: Step = { place: next, added: add || !!step()?.added, deep }
  history[add ? 'pushState' : 'replaceState'](state, '', hashOf(next))
  place.value = next
}

// Going back takes a moment. The second of two quick taps would go back once more then, and that can lead out of the app.
let leaving = -Infinity
export function back(steps = 1) {
  if (performance.now() - leaving < 500) return
  leaving = performance.now()
  history.go(-steps)
}
window.addEventListener('popstate', () => { leaving = -Infinity })

// Today is home, so the others are one step away from it, and never from each other. Only a day that the search found is
// further away, and Today doesn't lead back through the search.
export function go(tab: Tab, day?: string) {
  const was = place.value
  const deep = step()?.deep
  if (tab === 'today' && was.tab !== 'today' && deep && !was.over.length) back(deep)
  else show({ tab, day, over: [] }, was.tab === 'today' && tab !== 'today')
}

// To a day that something led to, such as the search. Back leads to that again.
export const goBeyond = (day: string) => show({ tab: 'days', day, over: [] }, true)

export const open = (sheet: string) => show({ ...place.value, over: [...place.value.over, sheet] }, true)

// Puts another sheet in place of the one on top.
export const swap = (sheet: string) => show({ ...place.value, over: [...place.value.over.slice(0, -1), sheet] }, false)

export function shut() {
  if (!place.value.over.length) return
  if (step()?.added) back()
  else show({ ...place.value, over: place.value.over.slice(0, -1) }, false)
}

export function follow() {
  const move = () => { place.value = step()?.place ?? placeOf(location.hash) }
  window.addEventListener('popstate', move)
}
