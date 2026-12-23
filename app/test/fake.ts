// A small Clover for tests that need thousands of runs or odd failures. It saves by the rules in
// docs/v2/api.md. test/sim runs the same things against the real firmware.
import { runningGroup, childrenOf } from '../src/core/kinds.ts'
import { createdEntry, edited, partValue, partsOf, sameContent, stopped, switched } from '../src/core/model.ts'
import type { Change, ChangeResult, Entry, LiveEvent, Role } from '../src/core/types.ts'

export interface Phone {
  phone: number
  person: number
  role: Role
  in: boolean
  ended?: boolean
}

type Fetch = typeof fetch
export type Fault = 'none' | 'before' | 'after' | 'partly' | 'afterSaving' | 'starting' | 'full'

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
const error = (status: number, code: string) => reply(status, { error: { code, say: `${code}, in words.` } })

export class FakeClover {
  storeId = 'a000000000000001'
  versions: Entry[] = [] // In order. A `seq` is a place in it.
  utc: number
  state: 'ready' | 'damaged' = 'ready'
  room = Infinity // How many more versions fit
  timeQuality = 'synced'
  liveFull = false
  fault: (path: string, post: boolean) => Fault = () => 'none'
  asked: string[] = []
  #streams = new Set<(event: LiveEvent) => void>()
  #drops = new Set<() => void>()

  constructor(utc: number) {
    this.utc = utc
  }

  of = (id: string) => this.versions.filter((one) => one.id === id)
  latest = (id: string) => this.versions.findLast((one) => one.id === id)
  all = () => [...new Map(this.versions.map((one) => [one.id, one])).values()]

  phone(who: Phone): Fetch {
    return async (input, init) => {
      const url = new URL(String(input), 'http://clover.local')
      const path = url.pathname.replace('/api/v2/', '')
      const post = init?.method === 'POST'
      this.asked.push(`${post ? 'POST' : 'GET'} ${path}`)
      await null
      const fault = this.fault(path, post)
      if (fault === 'before') throw new TypeError('failed')
      if (fault === 'starting') return error(503, 'starting')
      if (fault === 'full' && post) return error(409, 'full')
      const body = post ? JSON.parse(String(init!.body)) : undefined
      if (fault === 'partly' && path === 'changes' && post) {
        for (const one of body.changes.slice(0, Math.floor(body.changes.length / 2))) this.apply(one, who)
        this.tell()
        return error(507, 'not_saved')
      }
      const answer = this.answer(path, url.searchParams, body, who)
      if (fault === 'after') throw new TypeError('failed')
      if (fault === 'afterSaving') return error(500, 'no_memory')
      return answer
    }
  }

  stream = (_url: string, heard: (event: LiveEvent) => void, lost: () => void) => {
    if (this.liveFull) setTimeout(lost)
    else {
      this.#streams.add(heard)
      this.#drops.add(lost)
      setTimeout(() => this.#streams.has(heard) && heard('change'))
    }
    return {
      close: () => {
        this.#streams.delete(heard)
        this.#drops.delete(lost)
      },
    }
  }
  tell(event: LiveEvent = 'change') {
    for (const one of this.#streams) one(event)
  }
  dropStreams() {
    for (const one of [...this.#drops]) one()
  }

  answer(path: string, query: URLSearchParams, body: any, who: Phone): Response {
    const you = who.in ? { role: who.role, person: who.person, phone: who.phone } : null
    if (path === 'hello') {
      return reply(200, {
        api: 2, version: 'test', storeId: this.storeId, state: this.state, claimed: true, utc: this.utc,
        timeQuality: this.timeQuality, addresses: [], you, ...(who.ended ? { ended: true } : {}),
      })
    }
    if (!who.in) return error(401, who.ended ? 'ended' : 'not_joined')
    if (path === 'changes' && body) {
      if (this.state === 'damaged') return error(503, 'damaged')
      const before = this.versions.length
      const results = body.changes.map((one: Change) => this.apply(one, who))
      if (this.versions.length > before) this.tell()
      return reply(200, { seq: this.versions.length, results })
    }
    if (path === 'changes') {
      const since = Math.min(Number(query.get('since')), this.versions.length)
      const changed = this.versions
        .map((one, i) => ({ ...one, seq: i + 1 }))
        .filter((one, i) => i >= since && this.latest(one.id)!.rev === one.rev)
      const limit = Number(query.get('limit') ?? 200)
      const entries = changed.slice(0, limit)
      const more = changed.length > limit
      return reply(200, { storeId: this.storeId, entries, more, next: more ? entries.at(-1)!.seq : this.versions.length })
    }
    if (path === 'entries') {
      const from = Number(query.get('from') ?? 0)
      const before = Number(query.get('before') ?? Infinity)
      const limit = Number(query.get('limit') ?? 50)
      const found = this.all().filter((one) => !one.removed && one.at >= from && one.at < before).sort((a, b) => b.at - a.at)
      return reply(200, { entries: found.slice(0, limit), next: found.length > limit ? found[limit - 1]!.at : null })
    }
    if (path === 'now') return reply(200, { seq: this.versions.length, utc: this.utc, night: { on: false }, running: [], last: {} })
    if (path === 'settings') {
      if (who.role !== 'parent') return error(403, 'not_allowed')
      return reply(200, { zone: { name: 'Test', rule: 'CST6CDT,M3.2.0,M11.1.0' } })
    }
    if (path === 'shift') {
      const mine = this.all().filter((one) => one.phone === who.phone && !one.removed)
      return reply(200, { seq: this.versions.length, shared: [], entries: mine })
    }
    if (path === 'clock') {
      this.timeQuality = 'phone'
      return reply(200, { timeQuality: 'unknown' })
    }
    return error(404, 'not_found')
  }

  apply(change: Change, who: Phone): ChangeResult {
    const id = change.op === 'create' ? change.entry.id : change.id
    const is = this.latest(id)
    const say = (result: ChangeResult['result'], entry = this.latest(id), more = {}): ChangeResult =>
      ({ id, result, ...(entry ? { entry: structuredClone(entry) } : {}), ...more })
    const save = (next: Entry): ChangeResult => {
      if (!next.removed && next.running) {
        const other = this.all().find(
          (one) => one.id !== id && one.running && !one.removed && runningGroup(one.kind) !== undefined &&
            runningGroup(one.kind) === runningGroup(next.kind) && childrenOf(one).some((n) => childrenOf(next).includes(n)),
        )
        if (other) return say('running', other)
      }
      if (this.room <= 0 && change.op !== 'remove') return say('full')
      this.room--
      this.versions.push(JSON.parse(JSON.stringify({ ...next, rev: (is?.rev ?? 0) + 1 })))
      return say('saved')
    }
    if (change.op === 'create') {
      const given = createdEntry(change.entry)
      if (given.note === 'refuse me') return say('refused', undefined, { field: 'note' })
      if (is) return say(sameContent(this.of(id)[0]!, given) && this.of(id)[0]!.by === who.person ? 'same' : 'conflict')
      return save({ ...given, by: who.person, phone: who.phone })
    }
    if (!is) return say('unknown')
    if (!change.op.startsWith('s') && !('base' in change && change.base >= 1)) return say('refused', undefined, { field: 'base' })
    const seen = 'base' in change ? this.of(id).find((one) => one.rev === change.base) : undefined
    const undone = (done: (entry: Entry) => boolean) => this.of(id).some((one) => one.rev > (seen?.rev ?? Infinity) && done(one))
    const stamped = { ...is, editedBy: who.person, editedPhone: who.phone }
    switch (change.op) {
      case 'remove':
        if (is.removed) return say('same')
        return undone((one) => one.removed === true) ? say('conflict') : save({ ...stamped, removed: true })
      case 'putBack': {
        if (!is.removed) return say('same')
        const { removed: _, ...back } = stamped
        return undone((one) => !one.removed) ? say('conflict') : save(back as Entry)
      }
      case 'stop': {
        if (is.removed) return say('conflict')
        if (!is.running) return say(is.end === change.end ? 'same' : 'conflict')
        const next = stopped(stamped, change.end)
        if (!next) return say('refused', undefined, { field: 'end' })
        return undone((one) => !one.running) ? say('conflict') : save(next)
      }
      case 'switch': {
        if (is.removed) return say('conflict')
        const next = switched(stamped, change.side, change.at)
        if (next === stamped) return say('same')
        if (!is.running) return say('conflict')
        return next ? save(next) : say('refused', undefined, { field: 'at' })
      }
      case 'edit': {
        if (is.removed || !seen) return say('conflict')
        const wanted = edited(seen, change.set)
        const parts = partsOf(change.set).filter((part) => partValue(seen, part) !== partValue(wanted, part))
        const open = parts.filter((part) => partValue(is, part) !== partValue(wanted, part))
        if (open.some((part) => partValue(is, part) !== partValue(seen, part))) return say('conflict')
        if (!open.length) return say('same')
        if (undone((one) => parts.every((part) => partValue(one, part) === partValue(wanted, part)))) return say('conflict')
        const set = structuredClone(change.set) as Record<string, unknown> & { d?: Record<string, unknown> }
        for (const name of Object.keys(set)) if (name !== 'd' && !open.includes(whenOr(name))) delete set[name]
        for (const name of Object.keys(set.d ?? {})) if (!open.includes(whenOr(`d.${name}`))) delete set.d![name]
        return save(edited(stamped, set as never))
      }
    }
  }
}

const whenOr = (name: string) => (['at', 'end', 'running', 'd.sides'].includes(name) ? 'when' : name)
