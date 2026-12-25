// The one line that may stand in the slot when nothing else does. It leaves once it has been opened, and at most
// three come in a day.
import { batch, computed, effect, signal } from '@preact/signals'
import { nameInView, whose } from '../../children.ts'
import { dayAt, type Entry } from '../../core/index.ts'
import { isCounted, namesOne, newsOf, givesWay, noteOf, stays, type News } from '../../day/news.ts'
import { child, children, clover, entries, family, items, keep, local, me, nameOf, night, now, people, quiet, recall } from '../../state.ts'
import { whenIdle } from '../../ui/rest.ts'
import { visit } from '../../visit.ts'
import { nameFor, together } from '../../words/children.ts'
import { newsWords, type NewsWords } from '../../words/news.ts'
import { access, know, newPhone } from '../join/asking.ts'
import { isNew, receipt } from './acts.ts'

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
export const leave = (id: string) => remember({ gone: [...told.peek().gone, id].filter((one, i, all) => i >= all.length - 80 || /^picture/.test(one)) }) // The picture explains itself once.
export const isGone = (id: string) => told.peek().gone.includes(id)

// Until the phone has caught up, half of what a note says could be missing.
const heard = computed(() => {
  const { link, caughtUp, settings } = clover.state.value
  return link === 'away' || (caughtUp && !!settings)
})

const all = computed((): News[] => {
  if (!heard.value) return []
  const { used = 0, total = 0 } = clover.state.value.now?.storage ?? {}
  return newsOf({
    entries: entries.value, visit: visit.value, now: now.value, me: me.value, people: people.value, night: night.value, quiet: quiet.value,
    zone: clover.zone.value, child: child.value, paused: !!family.value.paused, filled: total && used / total, newPhone: newPhone.value,
  })
})
const news = computed((): News | undefined => {
  const { gone, day, shown, named, sleepy } = told.value
  const again = (one: News) => one.is === 'sleepy' && one.id === sleepy?.id && one.feed !== sleepy.feed
  const one = noteOf(all.value.filter((it) => !again(it)), gone, day === today.value ? shown : [], night.value)
  return one?.is === 'slept' && !namesOne(one, named) ? { ...one, by: undefined } : one
})

// Those who were born on the same day as whoever is in the picture have their months together.
const sameDay = computed(() => {
  const all = children.value.filter(({ born }) => born && born === child.value?.born)
  return all.length > 1 ? together(all.map(nameFor)) : ''
})

export interface Note extends NewsWords {
  id: string
  stays: boolean
  givesWay: boolean
}
const itemOf = (one: Entry) => (one.kind === 'custom' && items.value.find(({ id }) => id === one.d.what)?.name) || ''
export const note = computed((): Note | undefined => {
  const one = news.value
  if (!one) return undefined
  return { id: one.id, stays: stays(one), givesWay: givesWay(one), ...newsWords(one, { nameOf, me: me.value, itemOf, baby: nameInView.value || 'the baby', whose, ...(sameDay.value ? { both: sameDay.value } : {}), now: now.value, local: local.value, country: family.value.country }) }
})
// Something from somebody else waits in More. What has only been worked out from the log doesn't call anyone there.
export const hasNews = computed(() => /^(turn|taken|heart|letter|written|phone)/.test(note.value?.id ?? ''))
export function opened(one: Note) {
  if (one.id.startsWith('phone:')) know(access.value?.phones ?? [])
  else if (!one.stays) leave(one.id)
}

// What notes can be about, and may be older than the days that Today needs
const older = ['first', 'letter', 'heart', 'turn', 'pressed', 'month', 'photo', 'growth', 'note'] as const

// A note has had its turn once somebody saw it in More. Until then only a dot says that there's one.
export const seen = signal('')

// For a minute after a tap, what was just logged stands in its place.
const covered = () => isNew.value && !!receipt.value

export function rememberNotes() {
  whenIdle(() => void clover.loadKinds(...older))
  // What has nothing behind it was read, and that was all.
  const pinned = () => all.value.some((one) => one.is === 'pinned')
  const hide = () => {
    const one = note.value
    if (one && one.id === seen.value && ((one.givesWay && pinned()) || (!one.open && !one.book))) leave(one.id)
  }
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && hide())
  window.addEventListener('pagehide', hide)
  // A tablet on a wall is never put away.
  const which = computed(() => !!note.value && note.value.id === seen.value)
  effect(() => {
    if (!which.value) return
    const timer = setTimeout(hide, 600_000)
    return () => clearTimeout(timer)
  })

  effect(() => {
    const one = news.value
    if (!one || covered()) return
    batch(() => {
      const { day, shown, named } = told.peek()
      const before = day === today.value ? shown : []
      if (isCounted(one) && !before.includes(one.id)) remember({ day: today.value, shown: [...before, one.id] })
      if (one.is === 'slept' && one.by && named !== one.to) remember({ named: one.to }) // Once, or it would go round for ever.
      if (one.is === 'sleepy' && told.peek().sleepy?.feed !== one.feed) remember({ sleepy: { id: one.id, feed: one.feed } })
    })
  })
}
