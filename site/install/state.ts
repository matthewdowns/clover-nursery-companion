// Where the page is. It keeps nothing between visits: after a reload, the board says where things stand.
import { signal } from '@preact/signals'

export type Side = 'left' | 'right'
export type Kind = 'white' | 'colors' | 'none'
export interface Network { ssid: string; bytes?: string; signal?: number; open?: boolean }

// What stands on a board, and what to do about it
export type Found =
  | { is: 'new' }
  | { is: 'clover'; version?: string } // An older one, or one that doesn't answer and so has no version to tell
  | { is: 'newer'; version: string }
  | { is: 'moved' } // Its things lie in other places than this version's.
  | { is: 'damaged' }

export type View =
  | { at: 'hello' | 'list' | 'busy' | 'files' | 'looking' | 'lost' | 'back' | 'kinds' | 'home' }
  | { at: 'help'; why: 'list' | 'silent' | 'stopped' }
  | { at: 'wrong'; chip: string; megabytes?: number | undefined }
  | { at: 'found'; found: Found }
  | { at: 'fresh'; before: View }
  | { at: 'writing'; update: boolean }
  | { at: 'waking'; replug: boolean; place: number }
  | { at: 'flower'; side: Side; swapped: boolean } // Swapped: lit as the other kind than the one that was picked
  | { at: 'wires'; side: Side }
  | { at: 'networks'; missed?: string } // A network it knows, and can't join from here
  | { at: 'password'; network: Network | null; problem?: string } // null is one that isn't listed.
  | { at: 'joining'; ssid: string }

export const view = signal<View>({ at: 'hello' })
export const written = signal({ part: 0, left: 0 }) // How much of it is there, from 0 to 1, and about how many seconds are left
export const unplugged = signal(false) // Clover is home, and off the cable.
export const version = signal('') // The one that comes with this page

// The way from the cable to home has five places: the cable, Clover itself, the lights, Wi-Fi and home.
export const places = 5
const done = {
  hello: 0, list: 0, help: 0, busy: 0, looking: 0, wrong: 0, lost: 0,
  files: 1, found: 1, fresh: 1, writing: 1, back: 1, kinds: 2, flower: 2, wires: 2, networks: 3, password: 3, joining: 3, home: 5,
}
export const placeOf = (view: View) => (view.at === 'waking' ? view.place : done[view.at])
