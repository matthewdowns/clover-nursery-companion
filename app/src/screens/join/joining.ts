// How a phone that isn't in yet gets on: asking the other phones, or a code
import { effect, signal } from '@preact/signals'
import { ApiError } from '../../core/index.ts'
import { clover, keep, recall, setUpTo } from '../../state.ts'
import { fresh, phoneName, safari, stopOf, type Asked, type Stop } from './rules.ts'

const kept = 'clover.asked'
export const asked = signal(fresh(recall<Asked>(kept), Date.now()))
function setAsked(one: Asked | undefined) {
  asked.value = one
  keep(kept, one ?? null)
}

export const busy = signal(false)
export const wrong = signal(false) // The code
export const stopped = signal<{ why: Stop; until: number } | undefined>(undefined)

export function goOn() {
  wrong.value = false
  stopped.value = undefined
}
export async function stop(error: unknown) {
  if (!(error instanceof ApiError)) throw error
  // A lost answer may have let this phone in all the same.
  if (error.code === 'joined') return clover.sync.poke('hello')
  if (error.code === 'wrong_code') wrong.value = true
  else stopped.value = { why: stopOf(error.code), until: Date.now() + (error.retryAfter ?? 0) * 1000 }
}

async function send(how: { name: string } | { code: string }) {
  if (busy.value) return
  goOn()
  busy.value = true
  try {
    return await clover.join(how)
  } catch (error) {
    await stop(error)
  } finally {
    busy.value = false
  }
}
export const sendCode = (code: string) => send({ code })
let lastName = ''
export async function askToJoin(name: string) {
  lastName = name
  const reply = await send({ name: phoneName(name) })
  if (!reply?.waiting) return
  if (safari()) setUpTo('joined') // Once a parent lets it in, it hears first how to get on the Home Screen. Any other phone goes to Today.
  setAsked({ request: reply.request, secret: reply.secret, phrase: reply.phrase, name, at: Date.now() })
}
export const askAgain = () => { if (lastName) void askToJoin(lastName) }

// The other phones stop showing it, too. Without an answer it's over there after ten minutes.
export function stopAsking() {
  const one = asked.value
  setAsked(undefined)
  if (one) clover.cancelJoin(one.request, one.secret).catch((error) => { if (!(error instanceof ApiError)) throw error })
}

// Looks whether there's an answer. While Clover is out of reach there can't be one.
let looking = false
export async function lookForAnswer() {
  const one = asked.value
  if (!one) return
  looking = true
  lastName = one.name // The page may be a new one.
  try {
    if ((await clover.checkJoin(one.request, one.secret)).waiting) return
  } catch (error) {
    if (error instanceof ApiError && fresh(one, Date.now()) && (error.unanswered || error.code === 'starting')) return
    if (error instanceof ApiError && error.code === 'joined') stopAsking()
    await stop(error)
  } finally {
    looking = false
  }
  if (asked.value === one) setAsked(undefined)
}
// A parent added time instead, so nobody has to answer anymore.
effect(() => { if (clover.state.value.access === 'joined' && asked.peek() && !looking) stopAsking() })
