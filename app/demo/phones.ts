// Who may use the pretend Clover: the phones that are in, the codes that let one in, and the phones that ask
import type { PersonAccess } from '../src/core/api.ts'
import { earliestTime, kinds, latestTime } from '../src/core/kinds.ts'
import type { AccessList, You } from '../src/core/types.ts'
import type { Phone } from '../test/fake.ts'
import { no, yes } from './answers.ts'
import { chance, idFrom } from './chance.ts'

// A phone, or a place kept for one that hasn't used its code yet
export interface Place extends Phone {
  name: string
  may?: string[]
  ends?: number | null
  code?: { digits: string; until: number }
  seen: number | null
}

interface Asked {
  request: number
  secret: string
  phrase: string
  name: string
  at: number
  answer?: 'refused' | PersonAccess
}

const most = 16
const mostRequests = 4
const requestFor = 600
const codeFor = 7 * 86400
const mostGuesses = 5
const guessWait = 60

const firstWords = ['striped', 'sleepy', 'golden', 'mossy', 'quiet', 'silver', 'gentle', 'little']
const secondWords = ['basket', 'otter', 'kettle', 'lantern', 'acorn', 'teapot', 'mitten', 'pebble']

const mayLog = Object.keys(kinds).slice(0, Object.keys(kinds).indexOf('custom') + 1)
const rights = ['room', 'care', 'lights', ...mayLog]

const nameFits = (name: unknown) =>
  typeof name === 'string' && new TextEncoder().encode(name).length <= 60 && ![...name].some((one) => one < ' ' || one === '\x7f')

export class Phones {
  places: Place[] = []
  setupCode: string | null = null // Lets in the first phone.
  #asked: Asked[] = []
  #given = 0 // The highest number a phone ever had
  #made = 0
  #wrong = { guesses: 0, until: 0 }
  #handover = { code: '', until: 0 }

  add(...places: Place[]) {
    this.places.push(...places)
    this.#given = Math.max(this.#given, ...places.map((one) => one.phone))
  }

  get claimed() {
    return this.places.some((one) => one.in)
  }

  find = (phone: unknown) => this.places.find((one) => one.phone === phone)
  // A phone that isn't on the list anymore finds out when it next asks.
  isIn = (who: Place, utc: number) => who.in && this.places.includes(who) && !this.isOver(who, utc)
  isOver = ({ ends, code }: Place, utc: number) => (ends ? utc >= ends : false) || (code ? utc >= code.until : false)
  may = (who: Place, what: string) => who.role === 'parent' || (who.may ?? []).includes(what)

  you = (who: Place): You => ({
    role: who.role, person: who.person, phone: who.phone, ...(who.role === 'parent' ? {} : { may: who.may ?? [], ends: who.ends ?? null }),
  })

  list(utc: number): AccessList {
    return {
      phones: this.places.map((one) => ({
        ...this.you(one),
        name: one.name,
        ...(one.code ? { waiting: true } : {}),
        ...(this.isOver(one, utc) ? { ended: true } : {}),
        seen: one.seen === null ? null : Math.max(0, utc - one.seen),
      })),
      most,
      requests: this.#open(utc).map(({ request, name, phrase, at }) => ({ request, name, phrase, age: utc - at })),
    }
  }

  #open = (utc: number) => this.#asked.filter((one) => !one.answer && utc - one.at < requestFor)
  #token = () => idFrom(++this.#made, 50) + idFrom(this.#made, 51)
  #code = () => String(Math.floor(chance(++this.#made, 52) * 1e8)).padStart(8, '0')

  // ---- Joining ----

  // `who` is the phone that asks. It's changed in place once it's let in.
  join(who: Place, body: any, utc: number): Response {
    if (this.isIn(who, utc) && body.cancel !== true) return no('joined')
    if (body.name !== undefined && !nameFits(body.name)) return no('bad_request', "This name can't be used.")
    if (body.code !== undefined) return this.#useCode(who, body.code, body.name ?? '', utc)
    if (body.request !== undefined) return this.#collect(who, body, utc)
    return body.name ? this.#ask(body.name, utc) : no('bad_request', 'Enter a name for this phone.')
  }

  #enter(who: Place, place: Pick<Place, 'phone' | 'role' | 'person' | 'name'> & Partial<Place>): Response {
    const { phone, role, person, name, may, ends } = place
    Object.assign(who, { phone, role, person, name, may, ends, in: true, code: undefined })
    this.places = this.places.filter((one) => one.phone !== phone)
    this.add(who)
    return yes({ role, person, phone })
  }

  #useCode(who: Place, code: unknown, name: string, utc: number): Response {
    if (utc < this.#wrong.until) return no('wait')
    if (this.setupCode && code === this.setupCode) {
      this.setupCode = null
      return this.#enter(who, { role: 'parent', person: 1, phone: this.#given + 1, name })
    }
    if (utc < this.#handover.until && code === this.#handover.code) {
      if (this.places.length > most) return this.#full() // One more place is kept for this.
      this.#handover.until = 0
      return this.#enter(who, { role: 'parent', person: 1, phone: this.#given + 1, name })
    }
    const kept = this.places.find((one) => one.code?.digits === code && !this.isOver(one, utc))
    if (kept) return this.#enter(who, { ...kept, name: name || kept.name })
    if (++this.#wrong.guesses >= mostGuesses) this.#wrong = { guesses: 0, until: utc + guessWait }
    return no('wrong_code')
  }

  // The setup hotspot's code, which lets in one new parent within 10 minutes
  handover(utc: number) {
    if (utc >= this.#handover.until) this.#handover = { code: this.#code(), until: utc + requestFor }
    return { code: this.#handover.code, left: this.#handover.until - utc }
  }

  #ask(name: string, utc: number): Response {
    if (!this.claimed) return no('not_allowed', 'The first phone needs the setup code.')
    this.#asked = this.#asked.filter((one) => one.answer !== 'refused' && utc - one.at < requestFor)
    if (this.#asked.length >= mostRequests) return no('wait', 'Too many requests to join. Try again in a few minutes.')
    const secret = this.#token()
    const request = this.#made
    // No two that wait have the same phrase.
    const phrase = `${firstWords[request % 8]} ${secondWords[(request * 3) % 8]}`
    this.#asked.push({ request, secret, phrase, name, at: utc })
    return yes({ waiting: true, request, secret, phrase })
  }

  #collect(who: Place, { request, secret, cancel }: { request: unknown; secret: unknown; cancel?: unknown }, utc: number): Response {
    const asked = this.#asked.find((one) => one.request === request && one.secret === secret && utc - one.at < requestFor)
    if (!asked) return no('not_found', 'This request has expired. Ask again.')
    if (cancel === true) {
      this.#asked = this.#asked.filter((one) => one !== asked)
      return yes({})
    }
    if (!asked.answer) return yes({ waiting: true })
    if (asked.answer === 'refused') return no('refused')
    if (this.places.length >= most) return this.#full() // Somebody else was faster.
    const { role = 'parent', person = 1, name, may = [], ends = null } = asked.answer
    this.#asked = this.#asked.filter((one) => one !== asked)
    return this.#enter(who, { role, person, phone: this.#given + 1, name: name || asked.name, ...(role === 'helper' ? { may, ends } : {}) })
  }

  // ---- What a parent does about other phones ----

  letIn(does: string, body: any, utc: number, isPerson: (number: number) => boolean): Response {
    switch (does) {
      case 'allow': {
        if (body.role !== undefined && body.role !== 'parent' && body.role !== 'helper') {
          return no('bad_request', 'The role must be parent or helper.')
        }
        const wish = { role: body.role ?? 'parent', person: 0 }
        const wrong = grant(wish, body, utc, isPerson)
        if (wrong) return no('bad_request', wrong)
        const asked = this.#open(utc).find((one) => one.request === body.request)
        if (!asked) return no('not_found', 'This request has expired.')
        if (this.places.length >= most) return this.#full()
        Object.assign(asked, { answer: wish, at: utc })
        break
      }
      case 'refuse': {
        const asked = this.#open(utc).find((one) => one.request === body.request)
        if (!asked) return no('not_found', 'This request has expired.')
        asked.answer = 'refused'
        break
      }
      case 'invite':
      case 'key': {
        const role = does === 'key' ? 'key' : 'helper'
        const place: Place = { phone: this.#given + 1, role, person: 0, name: '', in: does === 'key', may: [], ends: null, seen: null }
        const wrong = grant(place, body, utc, isPerson) ?? (place.name ? null : 'Enter a name.')
        if (wrong) return no('bad_request', wrong)
        if (this.places.length >= most) return this.#full()
        this.add(place)
        if (does === 'key') return yes({ phone: place.phone, key: this.#token() })
        place.code = { digits: this.#code(), until: utc + codeFor }
        return yes({ phone: place.phone, code: place.code.digits })
      }
      case 'change': {
        const place = this.find(body.phone)
        if (!place) return no('not_found', 'Phone not found.')
        const wrong = grant(place, body, utc, isPerson)
        if (wrong) return no('bad_request', wrong)
        break
      }
      case 'remove': {
        const place = this.find(body.phone)
        if (!place) return no('not_found', 'Phone not found.')
        if (place.role === 'parent' && !this.places.some((one) => one !== place && one.role === 'parent')) return no('last_parent')
        this.places = this.places.filter((one) => one !== place)
        break
      }
      default:
        return no('not_found')
    }
    return yes(this.list(utc))
  }

  #full = () => no('full', 'Clover supports 16 phones and keys. Remove one first.')

  // After an erase only the phone that asked stays, as person 1.
  keepOnly(who: Place) {
    this.places = this.places.filter((one) => one === who)
    who.person = 1
    this.forget()
  }

  // A restart forgets who asked, and when each phone was last seen.
  forget() {
    this.#asked = []
    for (const one of this.places) one.seen = null
  }
}

// Reads into `place` what a parent wants for it. Clover's words for what can't be used, or null.
function grant(
  place: { role?: string; person?: number; name?: string; may?: string[]; ends?: number | null },
  { name, person, may, ends }: any, utc: number, isPerson: (number: number) => boolean,
): string | null {
  if (name !== undefined && !nameFits(name)) return "This name can't be used."
  if (person !== undefined && !(person === 0 ? place.role === 'key' : isPerson(person))) return 'Person not found.'
  if (person === undefined && !place.person && place.role !== 'key') return 'Choose a person.'
  if (place.role === 'parent' && (may !== undefined || ends !== undefined)) return "A parent's access can't be limited."
  if (may !== undefined && !Array.isArray(may)) return 'Invalid list of permissions.'
  if (may?.some((one: unknown) => !rights.includes(one as string))) return 'Unknown permission.'
  if (ends != null && !(Number.isInteger(ends) && ends >= earliestTime && ends <= latestTime)) return 'Invalid time.'
  if (ends != null && ends <= utc) return 'This time is in the past.'
  if (name !== undefined) place.name = name
  if (person !== undefined) place.person = person
  if (may) place.may = rights.filter((one) => may.includes(one))
  if (ends !== undefined) place.ends = ends
  return null
}
