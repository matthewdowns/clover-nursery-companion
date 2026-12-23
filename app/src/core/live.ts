// What a tab hears, from Clover and from the other tabs.
import { newId } from './id.ts'
import type { LiveEvent } from './types.ts'

const events: LiveEvent[] = ['change', 'settings', 'room', 'health', 'access', 'lights', 'store']

export type OpenStream = (url: string, heard: (event: LiveEvent) => void, lost: () => void) => { close(): void }

// EventSource gives up for good after some failures and not after others, so it's always closed here
// and opened again by whoever asked.
export const openStream: OpenStream = (url, heard, lost) => {
  const source = new EventSource(url)
  for (const name of events) source.addEventListener(name, () => heard(name))
  source.onerror = () => {
    source.close()
    lost()
  }
  return source
}

export interface Tabs {
  readonly tab: string // Up to 16 characters. Clover keeps a stream's place by it.
  tell(): void // Says that something kept on the phone has changed
  close(): void
}

export interface TabEvents {
  told(): void // Another tab changed something
  renamed(): void
}

export function openTabs(on: TabEvents, name = 'clover'): Tabs {
  let tab: string
  const keep = () => {
    try {
      sessionStorage.setItem('tab', tab)
    } catch {
      // It only means a new place in the live stream after a reload.
    }
  }
  try {
    tab = sessionStorage.getItem('tab') || newId()
  } catch {
    tab = newId()
  }
  keep()
  const page = newId()
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(name) : null
  const say = (what: string) => channel?.postMessage({ what, tab, page })
  if (channel) {
    channel.onmessage = ({ data }: MessageEvent<{ what: string; tab: string; page: string }>) => {
      if (data.what === 'changed') on.told()
      else if (data.tab === tab && data.page !== page) {
        // A tab that was duplicated has the first one's ID too. The one that came later takes a new one.
        if (data.what === 'opened') say('taken')
        else if (data.what === 'taken') {
          tab = newId()
          keep()
          on.renamed()
        }
      }
    }
  }
  say('opened')
  return {
    get tab() {
      return tab
    },
    tell: () => say('changed'),
    close: () => channel?.close(),
  }
}
