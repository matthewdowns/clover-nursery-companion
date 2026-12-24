// The one line that may stand in the slot when nothing else does. It leaves once it has been opened, and at most
// three come in a day.
import { batch, computed, effect, signal } from '@preact/signals'
import { nameInView, whose } from '../../children.ts'
import { dayAt, type Entry } from '../../core/index.ts'
import { isCounted, namesOne, newsOf, noteOf, stayedComfortable, type News } from '../../day/news.ts'
import { child, children, clover, entries, family, items, keep, local, me, nameOf, night, now, people, quiet, recall } from '../../state.ts'
import { whenIdle } from '../../ui/rest.ts'
import { visit } from '../../visit.ts'
import { nameFor, together } from '../../words/children.ts'
import { newsWords, type NewsWords } from '../../words/news.ts'
import { receipt } from './acts.ts'

// ---- What this phone told already ----

interface Told {
  gone: string[] // Opened, or read and left
  day: string
  shown: string[] // That day
  named?: number // The last morning it said who had been up alone
  sleepy?: { id: string; feed: string } // The feed of that night in which it said where not to fall asleep
}
const told = signal<Told>(recall<Told>('clover.told') ?? { gone: [], day: '', shown: [] })
const remember = (next: Partial<Told>) => {
  told.value = { ...told.peek(), ...next }
  keep('clover.told', told.peek())
}
const today = computed(() => dayAt(now.value, clover.zone.value, clover.dayStart.value).date)
const leave = (id: string) => remember({ gone: [...told.peek().gone, id].slice(-80) })

// Until the phone has caught up, half of what a note says could be missing.
const heard = computed(() => {
  const { link, caughtUp, settings } = clover.state.value
  return link === 'away' || (caughtUp && !!settings)
})

const news = computed((): News | undefined => {
  if (!heard.value) return undefined
  const { used = 0, total = 0 } = clover.state.value.now?.storage ?? {}
  const all = newsOf({
    entries: entries.value, visit: visit.value, now: now.value, me: me.value, people: people.value, night: night.value, quiet: quiet.value,
    zone: clover.zone.value, child: child.value, paused: !!family.value.paused, filled: total && used / total,
  })
  const { gone, day, shown, named, sleepy } = told.value
  const again = (one: News) => one.is === 'sleepy' && one.id === sleepy?.id && one.feed !== sleepy.feed
  const one = noteOf(all.filter((it) => !again(it)), gone, day === today.value ? shown : [], night.value)
  return one?.is === 'slept' && !namesOne(one, named) ? { ...one, by: undefined } : one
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

// Those who were born on the same day as whoever is in the picture have their months together.
const sameDay = computed(() => {
  const all = children.value.filter(({ born }) => born && born === child.value?.born)
  return all.length > 1 ? together(all.map(nameFor)) : ''
})

export interface Note extends NewsWords {
  id: string
}
const itemOf = (one: Entry) => (one.kind === 'custom' && items.value.find(({ id }) => id === one.d.what)?.name) || ''
export const note = computed((): Note | undefined => {
  const one = news.value
  if (!one) return undefined
  return { id: one.id, ...newsWords(one, { nameOf, itemOf, baby: nameInView.value || 'the baby', whose, ...(sameDay.value ? { both: sameDay.value } : {}), local: local.value, comfortable: comfortable.value, country: family.value.country }) }
})
// A turn stays until somebody has it.
export const opened = (one: Note) => { if (!one.id.startsWith('turn:')) leave(one.id) }

// What notes can be about, and may be older than the days that Today needs
const older = ['first', 'letter', 'heart', 'turn', 'pressed', 'month', 'photo', 'growth', 'note'] as const

export function rememberNotes() {
  whenIdle(() => void clover.loadKinds(...older))
  // What has nothing behind it was read, and that was all.
  const hide = () => {
    const one = note.value
    if (one && !one.open && !one.book && !receipt.value) leave(one.id)
  }
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && hide())
  window.addEventListener('pagehide', hide)

  effect(() => {
    const one = news.value
    if (!one || receipt.value) return
    batch(() => {
      const { day, shown, named } = told.peek()
      const before = day === today.value ? shown : []
      if (isCounted(one) && !before.includes(one.id)) remember({ day: today.value, shown: [...before, one.id] })
      if (one.is === 'slept' && one.by && named !== one.to) remember({ named: one.to }) // Once, or it would go round for ever.
      if (one.is === 'sleepy' && told.peek().sleepy?.feed !== one.feed) remember({ sleepy: { id: one.id, feed: one.feed } })
    })
    if (one.is === 'slept') void askRoom(one)
  })
}
