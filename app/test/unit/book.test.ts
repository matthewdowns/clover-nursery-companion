// The Book: which day belongs to which month, what stands on a page and what never does, and what it says.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dayAt, dayNamed, posixZone } from '../../src/core/time.ts'
import type { Details, Entry, Kind } from '../../src/core/types.ts'
import { american, metric } from '../../src/core/units.ts'
import { fedOn, inside } from '../../src/look/plate.ts'
import { skyOver } from '../../src/look/range.ts'
import { paperFor, papers } from '../../src/screens/book/paper.ts'
import { firstTastes, isDay, isEmpty, keptFor, keyOf, monthsBy, pageOf, photosOn, startOf, type Around, type Month, type Whom } from '../../src/screens/book/pages.ts'
import { around, stretchOf, type Whose } from '../../src/screens/book/stretch.ts'
import { dateOf, numberOf } from '../../src/screens/days/calendar.ts'
import { addThings, book, came, dates, dedicationHint, drawingOf, each, fileName, gladly, justOver, lineFor, monthTitle, noPicture, ofWhom, photosElsewhere, posterOf, reads, writtenBy } from '../../src/words/book.ts'
import type { Local } from '../../src/words/time.ts'

const at = (text: string) => Date.parse(text) / 1000
const [minute, hour, day] = [60, 3600, 86400]
const zone = posixZone('EST5EDT,M3.2.0,M11.1.0')!
const us: Local = { zone, units: american, twelve: true, language: 'en-US' }
const uk: Local = { zone: posixZone('GMT0BST,M3.5.0/1,M10.5.0')!, units: metric, twelve: false, language: 'en-GB' }
const now = at('2026-12-22T15:00-05:00')
const dayNumber = (utc: number) => numberOf(dayAt(utc, zone, 360).date)

let made = 0
const entry = <K extends Kind>(kind: K, when: string | number, d: Details[K] = {}, more: Partial<Entry> = {}) =>
  ({ id: String(++made).padStart(16, '0'), kind, at: typeof when === 'number' ? when : at(when), zone: 0, rev: 1, by: 1, d, ...more }) as unknown as Entry<K>
const newestFirst = (...all: Entry[]) => all.toSorted((a, b) => b.at - a.at)

// ---- Months ----

const starts = (born: string, n: number) => Array.from({ length: n }, (_, i) => dateOf(startOf(born, i + 1)))

test('a hidden book says who hid it, what went with it, and that nothing is lost', () => {
  const rest = 'together with ages and milestones, on all phones. Nothing\u00a0is\u00a0deleted.'
  assert.equal(book.hiddenBy('Robin', false), `Robin hid it ${rest}`)
  assert.equal(book.hiddenBy('Robin', true), `You hid it ${rest}`)
  assert.equal(book.hiddenBy('', false), `It’s hidden ${rest}`, 'as long as nobody knows who')
})

test('a month goes from the day of the month they were born to the day before the next one', () => {
  assert.deepEqual(starts('2026-10-05', 4), ['2026-10-05', '2026-11-05', '2026-12-05', '2027-01-05'])
  assert.equal(dateOf(startOf('2026-10-05', 13)), '2027-10-05', 'the first year ends on the first birthday')
})

test('in a short month its last day stands for the ones that are missing', () => {
  assert.deepEqual(starts('2026-01-31', 5), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31'])
  assert.deepEqual(starts('2027-12-30', 4), ['2027-12-30', '2028-01-30', '2028-02-29', '2028-03-30'])
  assert.equal(dateOf(startOf('2028-02-29', 13)), '2029-02-28', 'the first birthday of someone born on a leap day')
  assert.equal(dateOf(startOf('2028-02-29', 49)), '2032-02-29')
})

test('every day after the birth is on one page, and only on one', () => {
  for (const born of ['2026-01-31', '2026-10-05', '2028-02-29', '2027-12-31']) {
    const today = numberOf(born) + 800
    const months = monthsBy(born, today).toReversed()
    assert.equal(months[0]!.from, numberOf(born))
    months.forEach((one, i) => {
      assert.equal(one.n, i + 1)
      assert.ok(one.to - one.from >= 28 && one.to - one.from <= 31, `${born}, month ${one.n}`)
      if (i) assert.equal(one.from, months[i - 1]!.to)
    })
    assert.ok(months.at(-1)!.from <= today && months.at(-1)!.to > today)
    assert.equal(new Set(months.map(keyOf)).size, months.length, 'and each has a name of its own in the log')
  }
})

test('a page is there from the first day on, and a month is over when the next one begins', () => {
  assert.deepEqual(monthsBy('2026-10-05', numberOf('2026-10-05')).map(({ n, over }) => [n, over]), [[1, false]])
  assert.deepEqual(monthsBy('2026-10-05', numberOf('2026-10-04')).map((one) => one.n), [1], 'also on the family’s day before, for someone born in the small hours')
  assert.deepEqual(monthsBy('2026-10-05', numberOf('2026-11-04')).map(({ n, over }) => [n, over]), [[1, false]])
  assert.deepEqual(monthsBy('2026-10-05', numberOf('2026-11-05')).map(({ n, over }) => [n, over]), [[2, false], [1, true]], 'newest first')
  assert.equal(keyOf(monthsBy('2026-10-05', numberOf('2026-12-22'))[0]!), '2026-12')
})

test('an address with a date leads to a day, and nothing else does', () => {
  for (const one of ['2026-12-18', '2028-02-29']) assert.ok(isDay(one), one)
  for (const one of ['', '3', 'year', '2026-12', '2026-13-01', '2026-12-18/line']) assert.ok(!isDay(one), one)
})

// ---- What's on a page ----

const family: Around = { now, dayNumber }
const wren: Whom = { number: 1, names: ['Wren', 'Baby A'], parents: ['Robin', 'Ash'] }
const [third, second, first] = monthsBy('2026-10-05', numberOf('2026-12-22')) as [Month, Month, Month]
const before: Month = { n: 0, from: -Infinity, to: first.from, over: true }
const pagesOf = (...all: Entry[]) => {
  const kept = keptFor(newestFirst(...all), wren)
  return { third: pageOf(third, kept, family), second: pageOf(second, kept, family), first: pageOf(first, kept, family), before: pageOf(before, kept, family) }
}
const titles = (all: readonly Entry<'first'>[]) => all.map((one) => one.d.title)

test('what was kept is on the page of its month', () => {
  const pages = pagesOf(
    entry('first', '2026-12-05T06:00-05:00', { title: 'Laughed' }),
    entry('first', '2026-12-05T05:59-05:00', { title: 'First snow' }), // Still the night of the 4th
    entry('first', '2026-11-05T06:00-05:00', { title: 'Smiled' }),
    entry('first', '2026-10-05T14:00-04:00', { title: 'First feed' }),
    entry('first', '2026-09-02T14:00-04:00', { title: 'First kick' }),
  )
  assert.deepEqual(titles(pages.third.firsts), ['Laughed'])
  assert.deepEqual(titles(pages.second.firsts), ['Smiled', 'First snow'], 'oldest first')
  assert.deepEqual(titles(pages.first.firsts), ['First feed'])
  assert.deepEqual(titles(pages.before.firsts), ['First kick'])
})

test('someone born at 3 am has everything from that night on the first page', () => {
  const pages = pagesOf(entry('first', '2026-10-05T03:10-04:00', { title: 'First cry' }), entry('first', '2026-10-03T12:00-04:00', { title: 'Bag packed' }))
  assert.deepEqual(titles(pages.first.firsts), ['First cry'])
  assert.deepEqual(titles(pages.before.firsts), ['Bag packed'])
})

test('a letter is on the page of the month in which it was written, also while it waits for its day', () => {
  const [december, spring] = [at('2026-12-10T09:00-05:00'), at('2027-04-01T09:00-04:00')]
  const pages = pagesOf(
    entry('letter', '2026-10-20T12:00-04:00', { text: 'Opened later by its date', opens: december }),
    entry('letter', '2026-10-21T12:00-04:00', { text: 'Opened early', opens: spring, openedAt: at('2026-11-20T09:00-05:00') }),
    entry('letter', '2026-10-22T12:00-04:00', { text: 'Expecting', opens: spring }),
    entry('letter', '2026-10-23T12:00-04:00', { text: 'Never closed' }),
    entry('letter', '2026-12-20T12:00-05:00', { text: 'For your first birthday', opens: at('2027-10-05T08:00-04:00') }),
    entry('letter', '2026-09-20T12:00-04:00', { text: 'Before you came', opens: spring }),
  )
  const said = (page: ReturnType<typeof pageOf>) => page.letters.map(({ letter, waits }) => [letter.d.text, waits])
  assert.deepEqual(said(pages.first), [['Opened later by its date', false], ['Opened early', false], ['Expecting', true], ['Never closed', false]])
  assert.deepEqual(said(pages.second), [])
  assert.deepEqual(said(pages.third), [['For your first birthday', true]])
  assert.deepEqual(said(pages.before), [['Before you came', true]])
})

test('what the parents write to each other never gets into the Book', () => {
  const pages = pagesOf(
    entry('letter', '2026-12-06T12:00-05:00', { text: 'You were wonderful last night', to: 'Ash' }),
    entry('letter', '2026-12-07T12:00-05:00', { text: 'Dear Wren', to: 'Wren' }),
    entry('heart', '2026-12-08T12:00-05:00', { text: 'Thank you' }),
    entry('note', '2026-12-08T12:00-05:00', {}, { note: 'Out of wipes' }),
  )
  assert.deepEqual(pages.third.letters.map(({ letter }) => letter.d.text), ['Dear Wren'])
  assert.equal(Object.values(pages.third).flat().length, 1)
})

test('a letter is in the Book of whoever it names, also by the name they had before', () => {
  const all = newestFirst(
    entry('letter', '2026-10-01T12:00-04:00', { text: 'Dear you' }),
    entry('letter', '2026-10-02T12:00-04:00', { text: 'Dear Baby A', to: 'Baby A' }),
    entry('letter', '2026-10-03T12:00-04:00', { text: 'Dear Baby B', to: 'Baby B' }),
    entry('letter', '2026-10-04T12:00-04:00', { text: 'Dear Jo', to: 'Jo' }), // Nobody here is called that anymore.
    entry('letter', '2026-10-05T12:00-04:00', { text: 'Dear Wren', to: 'Wren' }, { child: [2] }),
  )
  const said = (whom: Whom) => keptFor(all, whom).map((one) => (one as Entry<'letter'>).d.text)
  assert.deepEqual(said(wren), ['Dear you', 'Dear Baby A', 'Dear Wren'])
  assert.deepEqual(said({ ...wren, number: 2, names: ['Baby B'] }), ['Dear Baby B'])
  assert.deepEqual(said({ ...wren, names: ['Ash'] }), ['Dear you'], 'a name that a parent has too is the parent’s')
})

test('the line of a month belongs to it whenever it was written, and an empty one is none', () => {
  const pages = pagesOf(
    entry('month', '2026-12-20T12:00-05:00', { month: '2026-10', text: 'Nobody slept.' }),
    entry('month', '2026-12-21T12:00-05:00', { month: '2026-10', text: 'And nobody minded.' }, { by: 2 }),
    entry('month', '2026-12-21T12:00-05:00', { month: '2026-11', text: '' }),
  )
  assert.deepEqual(pages.first.lines.map((one) => one.d.text), ['Nobody slept.', 'And nobody minded.'], 'both parents’ lines')
  assert.ok(isEmpty(pages.second) && isEmpty(pages.third) && isEmpty(pages.before))
})

test('a twin’s keepsakes stay out of it', () => {
  const pages = pagesOf(
    entry('first', '2026-12-06T12:00-05:00', { title: 'Only Jo’s' }, { child: [2] }),
    entry('first', '2026-12-07T12:00-05:00', { title: 'Of both' }, { child: [1, 2] }),
    entry('pressed', '2026-12-08T12:00-05:00', {}, { child: [2] }),
  )
  assert.deepEqual(titles(pages.third.firsts), ['Of both'])
  assert.equal(pages.third.days.length, 0)
})

test('six photos at most, those with words before the others, and in the order of the days', () => {
  const step = entry('first', '2026-12-06T12:00-05:00', { title: 'First step' })
  const photo = (n: number, d: Details['photo'] = {}) => entry('photo', `2026-12-${String(n).padStart(2, '0')}T12:00-05:00`, { file: `${n}`, ...d })
  const page = pagesOf(step, photo(6), photo(7), photo(8), photo(9), photo(10), photo(11, { text: 'Rain' }), photo(12, { on: step.id }), photo(13), entry('photo', '2026-12-13T12:00-05:00')).third
  assert.equal(page.photos.length, 8, 'one without a file is none')
  const shown = photosOn(page, () => true)
  assert.deepEqual(shown.map((one) => one.photo.d.file), ['6', '7', '8', '9', '11', '12'])
  assert.deepEqual(shown.slice(-2).map((one) => one.words), ['Rain', 'First step'], 'one that belongs to a first says so')
  assert.deepEqual(shown.slice(-2).map((one) => one.first), [undefined, step], 'and stands for it on the page')
  assert.deepEqual(photosOn(page, (one) => +one.d.file! > 11).map((one) => one.photo.d.file), ['12', '13'], 'only those on this phone')
})

test('a food is new once', () => {
  const eaten = (when: string, foods: string, more: Partial<Entry> = {}) => entry('solids', when, { foods }, more)
  const all = newestFirst(eaten('2026-12-03T12:00-05:00', 'Oats'), eaten('2026-12-06T12:00-05:00', 'pear, oats'), eaten('2026-12-07T12:00-05:00', 'Pear'), eaten('2026-12-08T12:00-05:00', 'Plum', { child: [2] }))
  assert.deepEqual(firstTastes(all, 1, dayNumber), [{ name: 'Oats', day: numberOf('2026-12-03') }, { name: 'pear', day: numberOf('2026-12-06') }])
})

// ---- What the pictures are drawn from ----

const whose: Whose = { child: 1, now, zone, dayOf: (n) => dayNamed(dateOf(n), zone, 360), shapeOf: (by) => (by === 2 ? 'pointed' : 'round') }
const stretch = (from: string, to: string, ...all: Entry[]) => stretchOf(newestFirst(...all), { from: numberOf(from), to: numberOf(to) }, whose)
const slept = (from: string, hours: number, more: Partial<Entry> = {}) => entry('sleep', from, {}, { end: at(from) + hours * hour, ...more })

test('a picture has the days with something on them, oldest first, and a day without a word leaves no gap', () => {
  const { days } = stretch('2026-12-05', '2026-12-10', entry('bottle', '2026-12-09T09:00-05:00', { ml: 90 }, { by: 2 }), entry('breast', '2026-12-05T06:30-05:00', {}, { end: at('2026-12-05T07:00-05:00') }))
  assert.equal(days.length, 2)
  assert.deepEqual(days.map(({ start, until }) => [start, until]), [[6, 24], [6, 24]])
  assert.deepEqual(days.map((one) => fedOn(one).map(({ t, shape }) => [t, shape])), [[[0.5, 'round']], [[3, 'pointed']]])
})

test('a sleep through the morning is on both days, and ends with each', () => {
  const { days } = stretch('2026-12-05', '2026-12-07', slept('2026-12-05T22:00-05:00', 10), slept('2026-12-06T12:00-05:00', 1))
  assert.deepEqual(days.map(inside), [[[16, 24]], [[0, 2], [6, 7]]])
})

test('today goes on until now', () => {
  const { days: [today] } = stretch('2026-12-22', '2026-12-23', entry('bottle', '2026-12-22T09:00-05:00', { ml: 90 }), entry('sleep', '2026-12-22T14:00-05:00', {}, { running: true }))
  assert.equal(today!.until, 9)
  assert.deepEqual(inside(today!), [[8, 9]])
})

test('the days of a picture are the other twin’s only if they are shared, and what was removed is gone', () => {
  const fed = (more: Partial<Entry>) => entry('bottle', '2026-12-05T09:00-05:00', { ml: 90 }, more)
  assert.equal(stretch('2026-12-05', '2026-12-06', fed({ child: [2] })).days.length, 0)
  assert.equal(stretch('2026-12-05', '2026-12-06', fed({ child: [1, 2] })).days.length, 1)
  assert.equal(stretch('2026-12-05', '2026-12-06', fed({ removed: true })).days.length, 0)
})

test('only joyful things are counted, and only on the days asked for', () => {
  const { glad } = stretch(
    '2026-12-05', '2026-12-07',
    entry('bath', '2026-12-05T05:00-05:00'), entry('bath', '2026-12-05T18:00-05:00'), entry('bath', '2026-12-07T05:30-05:00'), entry('bath', '2026-12-07T07:00-05:00'),
    entry('custom', '2026-12-06T10:00-05:00', { what: 'walk' }), entry('tummy', '2026-12-06T11:00-05:00'), entry('temperature', '2026-12-06T11:00-05:00'),
    entry('bottle', '2026-12-06T12:00-05:00', { ml: 90 }), entry('diaper', '2026-12-06T12:00-05:00'), slept('2026-12-06T13:00-05:00', 1),
  )
  assert.deepEqual(glad, { bath: 2, walk: 1 })
})

test('what is read for a stretch reaches back to the evening before it, and ahead to the next morning', () => {
  const [from, to] = around({ from: numberOf('2026-12-05'), to: numberOf('2026-12-06') }, whose)
  assert.ok(from <= at('2026-12-04T18:00-05:00') && to >= at('2026-12-06T07:00-05:00'))
})

test('two years of a log are gone through once', () => {
  const from = numberOf('2024-12-22')
  const all: Entry[] = []
  for (let n = 730 * 32; n > 0; n--) all.push(entry(n % 3 ? 'bottle' : 'diaper', (from * day) + n * 45 * minute))
  const start = performance.now()
  assert.equal(stretchOf(all, { from, to: from + 730 }, whose).days.length, 730)
  assert.ok(performance.now() - start < 2000, `${performance.now() - start} ms`)
})

test('each month of a year has a sky of its own, and the next year begins again', () => {
  const skies = Array.from({ length: 12 }, (_, i) => skyOver(i + 1))
  assert.deepEqual(skies, skies.toSorted((a, b) => a - b), 'the hours of one day')
  assert.equal(new Set(skies).size, 12)
  assert.equal(skyOver(13), skyOver(1))
  assert.ok(!skies.includes(skyOver(0)), 'the whole year has one more')
})

// ---- Words ----

test('months have a number', () => {
  assert.equal(monthTitle(3), 'Month 3')
  assert.equal(monthTitle(0), 'Before birth')
  // With twins each page says whose it is.
  assert.deepEqual([monthTitle(3), monthTitle(0), book.aDay, drawingOf('month 3')].map((title) => ofWhom('Wren', title)), ['Wren, month 3', 'Wren, before birth', 'Wren, drawing of a day', 'Wren, drawing of month 3'])
  assert.equal(ofWhom('', monthTitle(3)), 'Month 3')
  // A letter is dated today, so the page of an older month doesn't offer one.
  assert.deepEqual([true, false].map(addThings), ['Add note, photo or letter', 'Add note, photo or milestone'])
})

test('from when to when', () => {
  const noon = (date: string) => at(`${date}T12:00-05:00`)
  assert.equal(dates(noon('2026-10-05'), noon('2026-11-04'), us), 'October 5 to November 4, 2026')
  assert.equal(dates(noon('2026-12-05'), noon('2027-01-04'), us), 'December 5, 2026 to January 4, 2027')
  assert.equal(dates(noon('2026-10-05'), noon('2026-11-04'), uk), '5 October to 4 November 2026')
  assert.equal(dates(noon('2026-12-05'), undefined, us), 'Since December 5, 2026')
  assert.equal(dates(noon('2026-12-05'), noon('2026-12-05'), us), 'December 5, 2026', 'on paper, on the first day of a month')
})

test('one sentence counts the joyful things', () => {
  const own = (name: string, n: number) => ({ name, n })
  assert.equal(gladly({ baths: 9, own: [own('Walk', 23)], foods: ['Pear', 'Oats'] }, 3), '9 baths, 23 walks and 2 new foods in month 3: pear and oats')
  assert.equal(gladly({ baths: 1, own: [], foods: ['Pear'] }, 3), '1 bath and 1 new food in month 3: pear')
  assert.equal(gladly({ baths: 0, own: [own('Outing', 1), own('Bedtime story', 3), own('Outside', 14), own('Skin to skin', 2), own('Day at the beach', 1)], foods: [] }, 3), '1 outing, 3 bedtime stories, outside 14 times, skin to skin 2 times and day at the beach 1 time in month 3')
  assert.equal(gladly({ baths: 0, own: [], foods: ['Pear', 'Oats', 'Plum', 'Leek'] }, 3), '4 new foods in month 3', 'more than three are only counted')
  assert.equal(gladly({ baths: 0, own: [], foods: [] }, 3), '', 'and it never says that there was nothing')
})

test('nothing hard that a family keeps track of is ever counted in it', () => {
  for (const name of ['Crying', 'Reflux', 'Vitamin D', 'Nebulizer', 'Doctor visit', 'Phototherapy', 'Tube change', 'Trip to the hospital', 'Display', 'Booking']) assert.equal(gladly({ baths: 0, own: [{ name, n: 9 }], foods: [] }, 3), '', name)
})

test('whoever has a photo is named', () => {
  assert.equal(photosElsewhere(1, 'Robin'), '1 more photo on Robin’s phone')
  assert.equal(photosElsewhere(14, ''), '14 more photos on another phone')
})

test('the first page, the cover and the names of files', () => {
  assert.equal(came('Wren', 'Monday, October 5, 2026', '2:20 pm'), 'Wren was born on Monday, October 5, 2026 at 2:20 pm')
  assert.equal(came('', 'Monday, October 5, 2026', ''), 'Born on Monday, October 5, 2026')
  assert.equal(dedicationHint('Wren', 'Ash'), 'For Wren, from Ash')
  assert.equal(dedicationHint('', 'Ash'), '')
  assert.equal(drawingOf('month 3'), 'Drawing of month 3')
  assert.equal(posterOf('Wren', 'The third month', 'Since December 5, 2026'), 'Wren, The third month, Since December 5, 2026, as a drawing')
  assert.equal(fileName('Wren', 'The third month'), 'Wren, the third month.jpg')
  assert.equal(fileName('', 'Rain / no: rain?'), 'rain no rain.jpg')
  assert.ok(fileName('Wren', 'long '.repeat(60)).length < 90)
})

test('a note says whose words it is, and a page without a drawing says why', () => {
  assert.equal(lineFor(3), 'Note for month 3')
  assert.equal(lineFor(3, 'Ash'), 'Note for month 3, by Ash')
  assert.equal(writtenBy('Ash'), 'Written by Ash')
  assert.equal(writtenBy(''), '')
  assert.equal(justOver(3), 'Month 3 is over. Add a note?')
  assert.equal(noPicture(2), 'Clover draws each month from its feeds and sleep. None were logged in month\u00a02.')
  assert.equal(noPicture('day'), 'Clover draws each day from its feeds and sleep. None were logged on this day.')
  assert.equal(noPicture(), 'Clover draws the year from its feeds and sleep. None were logged yet.')
})

test('every look says how to read its picture', () => {
  for (const words of Object.values(each)) assert.match(words, /^Each .* is a day$/)
  for (const look of ['hills', 'bloom', 'blocks'] as const) {
    assert.match(reads(look, 1), /\bfeeds?\b/)
    assert.match(reads(look, 1), /\bsleep\b|\bawake\b/)
  }
  assert.equal(each.hills, 'Each row of hills is a day')
  assert.equal(reads('blocks', 18), 'Each row is a day. Long blocks are sleep, and short ones are feeds.')
  assert.equal(reads('hills', 79, '', true), 'Each row of hills is a day with feeds or sleep. Hills are time awake, and lights are feeds.', 'and who counts them knows why there are fewer')
  assert.equal(reads('hills', 1, '6 am to 6 am'), 'Hills are time awake, and lights are feeds, from 6 am to 6 am.', 'a day by itself says its hours')
})

test('paper by country', () => {
  for (const one of ['US', 'CA', 'MX', null]) assert.equal(paperFor(one), papers.letter, String(one))
  for (const one of ['GB', 'DE', 'AU', 'JP', 'BR']) assert.equal(paperFor(one), papers.a4, one)
  assert.equal(Math.round(papers.a4.wide / (210 / 25.4)), 300)
  assert.equal(papers.letter.wide / 8.5, 300)
})
