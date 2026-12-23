// The one line that may stand in the slot when nothing else does. It leaves once it has been opened, and at most
// three come in a day.
import { batch, computed, effect, signal } from '@preact/signals'
import { dayAt } from '../../core/index.ts'
import { newsOf, stayedComfortable, type News, type Visit } from '../../day/news.ts'
import { child, clover, entries, family, keep, local, me, nameOf, night, now, quiet, recall } from '../../state.ts'
import { newsWords, type NewsWords } from '../../words/news.ts'
import { receipt } from './acts.ts'

// ---- This visit, and the one before ----

const sameVisit = 600 // Seconds out of sight that still count as one visit
interface Seen extends Visit {
  last: number
}
const seen = recall<Seen>('clover.visit')
export const visit = signal<Visit>({ from: 0, at: 0 })
const visitNow = (before: Seen | undefined): Visit => {
  const at = clover.now()
  return before && at - before.last < sameVisit ? { from: before.from, at: before.at } : { from: before?.last ?? 0, at }
}

// ---- What this phone told already ----

interface Told {
  gone: string[] // Opened, or read and left
  day: string
  shown: string[] // That day
}
const told = signal<Told>(recall<Told>('clover.told') ?? { gone: [], day: '', shown: [] })
const remember = (next: Told) => {
  told.value = next
  keep('clover.told', next)
}
const today = computed(() => dayAt(now.value, clover.zone.value, clover.dayStart.value).date)
const leave = (id: string) => remember({ ...told.peek(), gone: [...told.peek().gone, id].slice(-80) })

// Until the phone has caught up, half of what a note says could be missing.
const heard = computed(() => {
  const { link, caughtUp, settings } = clover.state.value
  return link === 'away' || (caughtUp && !!settings)
})

const mostInDay = 3
const news = computed((): News | undefined => {
  if (!heard.value) return undefined
  const all = newsOf({
    entries: entries.value, visit: visit.value, now: now.value, me: me.value, night: night.value, quiet: quiet.value, zone: clover.zone.value,
    child: child.value, paused: !!family.value.paused,
  })
  const { gone, day, shown } = told.value
  const before = day === today.value ? shown : []
  return all.find(({ id, is }) => !gone.includes(id) && (night.value || is === 'turn' || before.includes(id) || before.length < mostInDay))
})

// Asked once, on the first visit after a night
const comfortable = signal(false)
let asked = ''
async function askRoom({ id, from, to }: News & { is: 'slept' }) {
  if (asked === id) return
  asked = id
  try {
    comfortable.value = stayedComfortable(await clover.api.roomHistory({ from, to, step: 900 }), family.value.room)
  } catch {
    // Then nothing is said about it.
  }
}

export interface Note extends NewsWords {
  id: string
}
export const note = computed((): Note | undefined => {
  const one = news.value
  if (!one) return undefined
  return { id: one.id, ...newsWords(one, { nameOf, baby: child.value?.name || 'the baby', local: local.value, comfortable: comfortable.value }) }
})
export const opened = (one: Note) => leave(one.id)

export function keepSeen() {
  visit.value = visitNow(seen)
  const write = () => keep('clover.visit', { ...visit.value, last: clover.now() })
  write()
  const hide = () => {
    write()
    // What has nothing behind it was read, and that was all.
    const one = note.value
    if (one && !one.open && !one.book && !receipt.value) leave(one.id)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hide()
    else visit.value = visitNow(recall<Seen>('clover.visit'))
  })
  window.addEventListener('pagehide', hide)

  effect(() => {
    const one = news.value
    if (!one || receipt.value) return
    batch(() => {
      const { gone, day, shown } = told.peek()
      const before = day === today.value ? shown : []
      if (!before.includes(one.id)) remember({ gone, day: today.value, shown: [...before, one.id] })
    })
    if (one.is === 'slept') void askRoom(one)
  })
}
