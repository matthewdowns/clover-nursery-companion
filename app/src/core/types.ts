// What Clover sends and takes. docs/v2/api.md is the contract.

export type Side = 'left' | 'right'
export interface SideSpell {
  side: Side
  at: number
  end?: number // Missing while it's open
}

interface Milk {
  ml?: number
  contents?: 'unknown' | 'milk' | 'formula' | 'mixed' | 'donor'
  from?: string
}
interface Json {
  json?: string
}
interface Numbered extends Json {
  number?: number // Clover's own
}

// The fields in `d` for each kind. A field nobody noted is left out, never zero.
export interface Details {
  breast: { sides?: SideSpell[]; latch?: string }
  bottle: Milk
  tube: Milk
  solids: { foods?: string; liked?: 'unknown' | 'liked' | 'unsure' | 'not today'; reaction?: string }
  pump: { leftMl?: number; rightMl?: number; kept?: boolean }
  diaper: {
    what?: 'unknown' | 'wet' | 'dirty' | 'both'
    colour?: 'unknown' | 'yellow' | 'brown' | 'green' | 'orange' | 'black' | 'red' | 'white' | 'grey'
    size?: 'unknown' | 'small' | 'medium' | 'large'
    rash?: boolean
  }
  sleep: { place?: string }
  medicine: { name?: string; amount?: string; unit?: string; reason?: string; givenBy?: number; unsent?: boolean }
  temperature: {
    value?: number // As typed, in `unit`
    unit?: 'C' | 'F'
    how?: 'unknown' | 'underarm' | 'ear' | 'forehead' | 'rectal' | 'mouth'
  }
  bath: Record<never, never>
  tummy: Record<never, never>
  note: { question?: boolean; pinned?: boolean }
  custom: { what?: string; value?: number }
  growth: {
    grams?: number
    lengthMm?: number
    headMm?: number
    where?: 'home' | 'visit'
    percentile?: string
    visit?: string
  }
  letter: { text?: string; opens?: number; to?: string; openedAt?: number }
  first: { title?: string; timeUnknown?: boolean }
  heart: { on?: string; text?: string }
  pressed: { on?: string; text?: string }
  month: { month?: string; text?: string }
  turn: { text?: string; takenAt?: number; takenBy?: number }
  visit: { said?: string; next?: number; with?: string }
  photo: { on?: string; text?: string; file?: string }
  milk: {
    ml?: number
    where?: 'unknown' | 'fridge' | 'freezer'
    state?: 'ready' | 'used' | 'gone'
    from?: string
    until?: number
  }
  item: { name?: string; symbol?: string; unit?: string; timed?: boolean }
  person: Numbered
  child: Numbered
  family: Json
  units: Json
  howTo: Json
  contacts: Json
  display: Json
}
export type Kind = keyof Details

interface Given {
  at: number
  end?: number
  running?: boolean
  zone: number // Minutes from UTC when it happened
  child?: number[] // Missing means child 1
  note?: string
  assumed?: string[] // Fields the app filled in without being told
}
interface Stamps {
  id: string
  loggedAt?: number
  source?: 'app' | 'nfc' | 'shortcut' | 'import' | 'api'
  by?: number // Missing when a helper reads somebody else's entry
  phone?: number
  timeQuality?: TimeQuality
  rev: number // 0 until Clover has it
  seq?: number // Only in a reply to `changes` or a history
  editedAt?: number
  editedBy?: number
  editedPhone?: number
  removed?: boolean
  removedAt?: number
  textDropped?: boolean // Removed so long ago that Clover has erased its note and details
  short?: boolean // Its long texts were cut
  raw?: unknown // What newer firmware wrote and this one can't name
}

export type Entry<K extends Kind = Kind> = { [P in K]: Given & Stamps & { kind: P; d: Details[P] } }[K]

// What a create sends
export type NewEntry<K extends Kind = Kind> = {
  [P in K]: Partial<Given> & Pick<Stamps, 'source'> & { kind: P; d?: Details[P] }
}[K]

// What an edit sets. A null takes a field away.
export type EntrySet<K extends Kind = Kind> = {
  [P in keyof Given]?: P extends 'at' | 'zone' ? Given[P] : Given[P] | null
} & { d?: { [P in K]: { [F in keyof Details[P]]?: Details[P][F] | null } }[K] }

export type Change =
  | { op: 'create'; entry: Record<string, unknown> & { id: string; kind: Kind } }
  | { op: 'edit'; id: string; base: number; set: EntrySet }
  | { op: 'remove'; id: string; base: number }
  | { op: 'putBack'; id: string; base: number }
  | { op: 'stop'; id: string; base: number; end: number }
  | { op: 'switch'; id: string; side: Side; at: number }

export interface ChangeResult {
  id?: string
  result: 'saved' | 'same' | 'conflict' | 'running' | 'refused' | 'skipped' | 'unknown' | 'full'
  seq?: number
  field?: string
  entry?: Entry
}
export interface ChangesReply {
  seq: number
  results: ChangeResult[]
}

export interface RestoreResult {
  id?: string
  result: 'saved' | 'same' | 'kept' | 'running' | 'refused' | 'full'
  field?: string
  entry?: Entry // `kept`: what's here. `running`: the one in the way.
}
export interface RestoreReply {
  seq: number
  results: RestoreResult[]
}

export type TimeQuality = 'unknown' | 'phone' | 'clock' | 'synced'
export type Role = 'parent' | 'helper' | 'key'
export interface You {
  role: Role
  person: number
  phone: number
  may?: string[]
  ends?: number | null
}
export interface Hello {
  api: number
  version: string
  // These are null while the records are being opened or erased.
  storeId: string | null
  storeOrigin: 'new' | 'erased' | null
  previousStoreId: string | null // The set that was erased to make this one
  claimed: boolean | null
  state: 'starting' | 'ready' | 'damaged' | 'erasing'
  utc: number | null
  timeQuality: TimeQuality
  addresses: string[]
  you: You | null
  ended?: boolean
  ends?: number | null // Of a helper's access that has ended
}
export interface LetIn {
  waiting?: undefined
  role: Role
  person: number
  phone: number
}
// To a phone that asks. All three are only sent this once, and collecting the answer takes the first two.
export type JoinReply = { waiting: true; request: number; secret: string; phrase: string } | LetIn

export interface Reading {
  value: number | null
  quality: 'missing' | 'warming' | 'good' | 'reduced'
  age: number | null
}
type RoomMeasure = 'co2Ppm' | 'temperatureC' | 'humidityPercent' | 'vocIndex' | 'noxIndex' | 'lux'
export type Room = Record<RoomMeasure, Reading> & { stuffy: boolean; airedAt: number | null }

export type FlowerName = 'left' | 'right'
export interface Flower {
  scene: 'off' | 'night' | 'steady' | 'breathing'
  colour: [number, number, number, number]
  level: number
  offInSeconds: number | null
  showing: number
  why?: 'cue' | 'feeding'
}
export interface Lights {
  flowers: { left: Flower; right?: Flower }
  limitedBy: 'night' | 'cap' | 'supply' | null
}
export interface LightsWish {
  flower?: FlowerName | 'both'
  scene?: Flower['scene']
  colour?: Flower['colour']
  level?: number
  offInMinutes?: number | null
}
export interface Cue {
  colour: Flower['colour']
  flower?: FlowerName | 'both'
  level?: number
  seconds?: number
  atNight?: boolean
}

// What a phone may see depends on its role, so most of it can be missing. The entries in it are shortened.
export interface Now {
  seq: number
  utc: number | null
  timeQuality?: TimeQuality
  zone?: ZoneSetting
  room?: Room
  running?: Entry[]
  last?: Partial<Record<'feed' | 'diaper' | 'sleep' | 'pump', Entry | null>>
  also?: Entry[] // With more than one child: the last of each that `last` doesn't have
  night: { on: boolean; why?: string }
  lights?: Lights
  entries?: number
  storage?: { used: number; total: number }
}
export interface Doses {
  utc: number | null
  doses: Entry<'medicine'>[]
}
// All that a helper's phone learns of what the parents set
export interface Told { country: string | null; colour?: string | null; quietStartMinute: number; quietEndMinute: number }
export interface Shift extends Told {
  seq: number
  shared: Entry[]
  entries: Entry[]
}
export interface ChangesPage {
  storeId: string
  entries: Entry[]
  next: number
  more: boolean
}
export interface EntriesPage {
  entries: Entry[]
  next: string | number | null
}
export interface HistoryPage {
  versions: Entry[]
  next: number
  more: boolean
}
export type RoomHistory = Record<RoomMeasure, (number | null)[]> & { from: number; step: 60 | 900; next: number | null }

export interface ZoneSetting {
  name: string
  rule: string
}
export interface Settings {
  zone: ZoneSetting
  quietStartMinute: number
  quietEndMinute: number
  darkLux: number
  lightLux: number
  altitudeM: number
  temperatureOffsetC: number
  nightLimitPercent: number
  wifiBand: 'auto' | '2.4' | '5'
  airedAt: number
  nightLight: 'off' | 'on'
  nightLightLevel: number
  feedingGlow: 'off' | 'on'
}

// A network's name can be any 32 bytes. If it isn't plain text, `bytes` has the real one in base64: send that back.
export interface WifiName {
  ssid: string
  bytes?: string
}
export type WifiResult = 'joining' | 'joined' | 'wrong_password' | 'not_found' | 'no_address' | 'refused' | 'not_saved'
export interface Wifi {
  network: (WifiName & { connected: boolean; signal: number | null; address: string | null }) | null
  try: (WifiName & { result: WifiResult }) | null // The last new network since Clover started
  hotspot: { held: boolean; left: number | null } | null
}
export interface WifiNetworks {
  scanning: boolean // Ask again each second while it is.
  age: number | null
  networks: (WifiName & { signal: number; open: boolean })[]
}
export type WifiWish = ({ ssid: string } | { bytes: string }) & { password?: string }

export interface PhoneInList {
  phone: number
  role: Role
  person?: number | null
  name: string
  may?: string[]
  ends?: number | null
  waiting?: boolean
  ended?: boolean
  seen: number | null
}
export interface AccessList {
  phones: PhoneInList[]
  most: number
  requests: { request: number; name: string; phrase: string; age: number }[]
}

export type LiveEvent = 'change' | 'settings' | 'room' | 'health' | 'access' | 'lights' | 'store'
