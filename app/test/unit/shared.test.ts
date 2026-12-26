import assert from 'node:assert/strict'
import { test } from 'node:test'
import { childOf, contactsOf, familyOf, howToOf, offOf, personOf, usualRoom } from '../../src/core/shared.ts'
import type { Entry } from '../../src/core/types.ts'

const entry = (kind: string, members: unknown, number?: number) =>
  ({ id: '5cc27a1f40d2be6a', kind, at: 1786320000, zone: 0, rev: 1, d: { json: JSON.stringify(members), number } }) as unknown as Entry<never>

test('two people never start with the same flower', () => {
  const seen = new Set<string>()
  for (let number = 1; number <= 6; number++) {
    const person = personOf(entry('person', {}, number))
    seen.add(`${person.colour} ${person.shape}`)
    assert.equal(person.name, '')
  }
  assert.equal(seen.size, 6)
  assert.deepEqual(personOf(entry('person', { name: ' Ash ', colour: 'sage', shape: 'pointed' }, 2)), {
    id: '5cc27a1f40d2be6a', number: 2, name: 'Ash', colour: 'sage', shape: 'pointed', helps: false,
  })
  assert.equal(personOf(entry('person', { colour: 'beige', shape: 7 }, 1)).colour, 'marigold')
})

test('a child has a birthday only if it is a real day', () => {
  const born = (value: unknown) => childOf(entry('child', { name: 'Wren', born: value }, 1)).born
  assert.equal(born('2026-02-28'), '2026-02-28')
  for (const odd of ['2026-02-30', '2026-13-01', '26-02-01', '2026-2-1', 5, null, undefined]) assert.equal(born(odd), null)
  assert.equal(childOf(entry('child', { bornAt: 194, due: '2026-10-09' }, 1)).bornAt, 194)
  assert.equal(childOf(entry('child', { bornAt: 1440 }, 1)).bornAt, null)
})

test('how a child is told apart is a few letters, and never more', () => {
  const mark = (value: unknown) => childOf(entry('child', { mark: value }, 1)).mark
  assert.deepEqual(['Green hat', '  Green hat ', undefined, 7].map(mark), ['Green hat', 'Green hat', '', ''])
  assert.equal(mark('The one with the smaller ears').length, 24)
  assert.equal([...mark('🟢'.repeat(30))].length, 24) // Whole signs, and never half of one
})

test('a family that has chosen nothing still has everything a screen needs', () => {
  assert.deepEqual(familyOf(undefined), { feeds: 'see', country: null, room: usualRoom(null), own: false, paused: false, flowers: true, dedication: '', colour: 'terracotta' })
  assert.deepEqual(familyOf(entry('family', { feeds: 'spoon', country: 'usa', room: [30, 10], paused: 'yes', flowers: 0, colour: 'teal' })), familyOf(undefined))
  const family = familyOf(entry('family', { feeds: 'tube', country: 'GB', room: [17, 20.5], paused: true, flowers: false, dedication: 'For Wren', colour: 'violet' }))
  const suggested = (country?: string) => familyOf(entry('family', { ...(country ? { country } : {}) })).room
  assert.deepEqual([suggested('GB'), suggested('US'), suggested('NZ'), suggested()], [[16, 20], [20, 22.2], [18, 22], [18, 22]])
  assert.deepEqual(family, { feeds: 'tube', country: 'GB', room: [17, 20.5], own: true, paused: true, flowers: false, dedication: 'For Wren', colour: 'violet' })
})

test('lists written by another app or a newer one are read as far as they make sense', () => {
  assert.deepEqual(contactsOf(undefined), { doctor: null, outOfHours: null, parents: [], others: [] })
  const contacts = contactsOf(entry('contacts', {
    doctor: { name: 'Dr. Osei', phone: '555 0100', room: 4 }, outOfHours: { name: '', phone: '' },
    parents: [{ name: 'Robin', phone: '555 0101' }, null, 'Ash'], others: 'none',
  }))
  assert.deepEqual(contacts, {
    doctor: { name: 'Dr. Osei', phone: '555 0100' }, outOfHours: null, parents: [{ name: 'Robin', phone: '555 0101' }], others: [],
  })
  assert.deepEqual(howToOf(entry('howTo', { cards: [{ title: 'Naps', text: 'White noise on 3.' }, {}, 4] })),
    [{ title: 'Naps', text: 'White noise on 3.' }])
  assert.deepEqual([...offOf(entry('display', { off: ['pump', 'yoga', 3] }))], ['pump'])
  assert.equal(offOf(undefined).size, 0)
})
