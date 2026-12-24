// Every route the app uses, with its limits and errors. Nothing here keeps anything.
import type {
  AccessList, Change, ChangesPage, ChangesReply, Cue, Doses, Entry, EntriesPage, Hello, HistoryPage, JoinReply, Kind, LetIn, Lights,
  LightsWish, Now, RestoreReply, RoomHistory, Settings, Shift, TimeQuality, Wifi, WifiNetworks,
  WifiWish, ZoneSetting,
} from './types.ts'

// Codes from Clover, and three of the app's own: `away` (no answer), `late` (none in time) and
// `strange` (an answer that isn't Clover's, such as a router's sign-in page).
export type ErrorCode =
  | 'bad_request' | 'not_joined' | 'ended' | 'wrong_page' | 'not_allowed' | 'wrong_code' | 'refused' | 'not_found'
  | 'too_slow' | 'full' | 'joined' | 'last_parent' | 'too_large' | 'too_many' | 'wrong_name' | 'wait' | 'no_memory'
  | 'starting' | 'damaged' | 'erasing' | 'wrong_token' | 'live_full' | 'not_saved' | 'no_time'
  | 'hold_button'
  | 'away' | 'late' | 'strange'

export class ApiError extends Error {
  readonly code: ErrorCode
  readonly status: number // 0 without an answer
  readonly say: string // Clover's words for people. Text, never HTML.
  readonly retryAfter: number | undefined // Seconds
  constructor(code: ErrorCode, status: number, say: string, retryAfter?: number) {
    super(`${code}: ${say}`)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.say = say
    this.retryAfter = retryAfter
  }
  // Nobody can tell whether Clover did what was asked.
  get unanswered() {
    return this.code === 'away' || this.code === 'late' || this.code === 'strange'
  }
}

// How long to leave Clover alone, in seconds, when it doesn't say so with Retry-After
const waits: Partial<Record<ErrorCode, number>> = { wait: 60, starting: 2, erasing: 5, live_full: 10 }

export interface ApiOptions {
  origin?: string // Such as http://clover.local. The page's own if it's left out.
  fetch?: typeof fetch
  getTimeout?: number // Milliseconds
  postTimeout?: number
}

export interface PersonAccess {
  person?: number
  role?: 'parent' | 'helper'
  may?: string[]
  ends?: number | null
  name?: string
}

type Query = Record<string, string | number | undefined>

export class Api {
  #origin: string
  #fetch: typeof fetch
  #getTimeout: number
  #postTimeout: number

  constructor(options: ApiOptions = {}) {
    this.#origin = options.origin ?? ''
    this.#fetch = options.fetch ?? ((input, init) => fetch(input, init))
    this.#getTimeout = options.getTimeout ?? 10_000
    this.#postTimeout = options.postTimeout ?? 20_000 // Clover gives a full batch 18 s to arrive.
  }

  url(path: string, query: Query = {}) {
    const parts = Object.entries(query).filter(([, value]) => value !== undefined)
    const words = parts.map(([name, value]) => `${name}=${encodeURIComponent(String(value))}`).join('&')
    return `${this.#origin}/api/v2/${path}${words && `?${words}`}`
  }

  async #ask<T>(path: string, query?: Query, body?: unknown): Promise<T> {
    const stop = new AbortController()
    const timer = setTimeout(() => stop.abort(), body === undefined ? this.#getTimeout : this.#postTimeout)
    let reply: Response
    let text: string
    try {
      const init: RequestInit = { signal: stop.signal, cache: 'no-store', credentials: 'same-origin' }
      if (body !== undefined) {
        init.method = 'POST'
        init.headers = { 'Content-Type': 'application/json', 'X-Clover': '1' }
        init.body = JSON.stringify(body)
      }
      reply = await this.#fetch(this.url(path, query), init)
      text = await reply.text() // The timer covers the whole answer, not only its start.
    } catch {
      if (stop.signal.aborted) throw new ApiError('late', 0, "Clover didn't answer in time.")
      throw new ApiError('away', 0, "Can't reach Clover.")
    } finally {
      clearTimeout(timer)
    }
    let json: unknown
    try {
      json = JSON.parse(text)
    } catch {
      json = undefined
    }
    const isObject = typeof json === 'object' && json !== null && !Array.isArray(json)
    if (reply.ok && isObject) return json as T
    const error = isObject ? (json as { error?: { code?: unknown; say?: unknown } }).error : undefined
    if (reply.ok || typeof error?.code !== 'string') {
      throw new ApiError('strange', reply.status, "Something answered, but it wasn't Clover.")
    }
    const code = error.code as ErrorCode
    const told = Number(reply.headers.get('Retry-After') ?? NaN)
    throw new ApiError(code, reply.status, typeof error.say === 'string' ? error.say : '', told > 0 ? told : waits[code])
  }

  hello = () => this.#ask<Hello>('hello')

  joinWithCode = (code: string, name?: string) => this.#ask<LetIn>('join', {}, { code, name })
  askToJoin = (name: string) => this.#ask<JoinReply>('join', {}, { name })
  checkJoin = (request: number, secret: string) => this.#ask<LetIn | { waiting: true }>('join', {}, { request, secret })
  cancelJoin = (request: number, secret: string) => this.#ask<unknown>('join', {}, { request, secret, cancel: true })

  access = () => this.#ask<AccessList>('access')
  allow = (request: number, person: number, more: Omit<PersonAccess, 'person'> = {}) =>
    this.#ask<AccessList>('access/allow', {}, { ...more, request, person })
  refuse = (request: number) => this.#ask<AccessList>('access/refuse', {}, { request })
  invite = (wish: { name: string; person: number; may: string[]; ends?: number | null }) =>
    this.#ask<{ phone: number; code: string }>('access/invite', {}, wish)
  makeKey = (wish: { name: string; may: string[]; person?: number; ends?: number | null }) =>
    this.#ask<{ phone: number; key: string }>('access/key', {}, wish)
  changePhone = (phone: number, wish: Omit<PersonAccess, 'role'>) =>
    this.#ask<AccessList>('access/change', {}, { ...wish, phone })
  removePhone = (phone: number) => this.#ask<AccessList>('access/remove', {}, { phone })

  now = () => this.#ask<Now>('now')
  doses = () => this.#ask<Doses>('doses')
  shift = () => this.#ask<Shift>('shift')
  health = () => this.#ask<Record<string, unknown>>('health')

  changes = (since: number, limit = 200) => this.#ask<ChangesPage>('changes', { since, limit })
  // Every version there is, for a backup
  versions = (since: number, limit = 500) => this.#ask<ChangesPage>('changes', { since, limit, versions: 'all' })
  restore = (entries: Entry[]) => this.#ask<RestoreReply>('restore', {}, { entries })
  // Nothing is erased until the token comes back, within `seconds`.
  askToErase = () => this.#ask<{ token: string; seconds: number }>('erase', {}, {})
  erase = (token: string) => this.#ask<{ state: 'erasing' }>('erase', {}, { token })
  save = (changes: Change[]) => this.#ask<ChangesReply>('changes', {}, { changes })
  entries = (query: {
    from?: number; to?: number; kind?: Kind; child?: number; text?: string; limit?: number; before?: string | number
  }) => this.#ask<EntriesPage>('entries', query)
  history = (id: string, since?: number) => this.#ask<HistoryPage>(`entries/${id}/history`, { since })
  roomHistory = (query: { from?: number; to?: number; step?: 60 | 900 }) =>
    this.#ask<RoomHistory>('room/history', query)

  lights = () => this.#ask<Lights>('lights')
  setLights = (wish: LightsWish) => this.#ask<Lights>('lights', {}, wish)
  cue = (cue: Cue) => this.#ask<{ shown: boolean; why?: 'dark_room' | 'quiet_hours' }>('lights/cue', {}, cue)

  settings = () => this.#ask<Settings>('settings')
  setSettings = (wish: Partial<Settings>) => this.#ask<Settings>('settings', {}, wish)
  clock = (utc?: number, zone?: ZoneSetting) =>
    this.#ask<{ timeQuality: TimeQuality }>('clock', {}, { utc, zone })

  wifi = () => this.#ask<Wifi>('wifi')
  networks = () => this.#ask<WifiNetworks>('wifi/networks')
  // Its answer only says that the try has begun. Ask `wifi` each second for how it went. This phone may lose
  // Clover meanwhile.
  joinNetwork = (wish: WifiWish) => this.#ask<Wifi>('wifi', {}, wish)
  restart = () => this.#ask<{ restarting: true }>('restart', {}, {})
  // Over the setup hotspot only: the code that lets this phone in at home
  handover = () => this.#ask<{ code: string; link: string; left: number }>('handover', {}, {})
}
