// The first evening with a new Clover: one parent sets it up, the other one's phone asks to come in.
import assert from 'node:assert/strict'
import { personOf, type Entry } from '../../src/core/index.ts'
import { apiOf, family, home, kept, log, logDiaper, sees, tap, tellTime, words } from './family.ts'
import { until } from '../page.ts'
import { check } from './phone.ts'

check('from the first question to two parents in Today', async (kit) => {
  await tellTime(kit.board)
  const code = await kit.board.code()
  const robin = await kit.phone({ calm: kit.engine === 'webkit' })
  await robin.page.goto(`${home}#join=${code}`)
  const answer = async (question: RegExp, name: string | RegExp, typed?: string) => {
    await sees(robin, question)
    if (typed) await robin.page.getByRole('textbox').first().fill(typed)
    await robin.page.waitForTimeout(450) // A quick second tap doesn't answer the next question.
    await tap(robin, name)
  }
  // The left flower on the wall takes each colour, and no two of them look alike there.
  const onWall = async (work: () => Promise<void>) => {
    let colour = ''
    kit.board.heard = (words) => { colour ||= /plate 1 (rgbw\(.*?\)), plate 2 \1, plate 3 off/.exec(String(words))?.[1] ?? '' }
    await work()
    await until(() => !!colour, 'the left flower takes it', 15_000)
    return colour
  }
  const shown = [await onWall(() => answer(/What’s your name/, 'Continue', 'Robin'))]
  for (const name of ['Peony', 'Cornflower', 'Iris', 'Buttercup', 'Sage', 'Marigold']) {
    shown.push(await onWall(() => robin.page.getByRole('radio', { name: `${name}, round` }).tap()))
  }
  assert.equal(new Set(shown).size, 6, shown.join())
  await answer(/Choose your flower/, 'Continue')
  await answer(/About your baby/, 'Already born', 'Wren')
  await answer(/Wren’s birth date/, 'Yesterday')
  await answer(/1 day old/, 'Continue')
  await answer(/Who else looks after Wren/, /^Add/, 'Ash')
  await answer(/Ash was added/, 'Continue')
  await answer(/How is Wren fed/, 'Breast and bottle')
  await answer(/Country and units/, 'Continue')
  await answer(/Doctor’s phone numbers/, 'Not now')
  await answer(/Light during feeds/, 'Show it on the box')
  await kit.board.said(/flowers: plate 1 (rgbw\(12, 2, 0, 0\)), plate 2 \1, plate 3 \1, plate 4 \1/)
  await answer(/Light during feeds/, 'Use the light')
  await answer(/Before you start/, 'Get started')
  await sees(robin, /No feeds yet/)

  const ash = await kit.phone()
  await ash.page.goto(home)
  await sees(ash, /Use Clover on this phone/)
  await ash.page.getByRole('textbox').first().fill('Ash')
  await tap(ash, 'Ask for access')
  await sees(robin, /Ash asks for access/)
  await tap(robin, 'Review')
  // Both show the same two words, and nothing is in before one of the parents says so.
  await sees(ash, /same two words/)
  const said = /Request sent at \S+ [ap]m (\w+ \w+) /.exec(await words(ash))?.[1] ?? '?'
  await sees(robin, new RegExp(`Ash asks for access ${said} `))
  assert.equal((await ash.page.context().cookies()).length, 0)
  await tap(robin, 'Approve')
  await sees(robin, /Ash has access now/)
  await sees(ash, /Choose your flower/)
  await ash.page.waitForTimeout(450)
  await tap(ash, 'Continue')
  await sees(ash, /No feeds yet/)

  await logDiaper(ash)
  await sees(robin, /Last diaper Just now/)
  const people = await kept(apiOf(robin.page), 'person')
  assert.deepEqual(people.map((one) => personOf(one as Entry<'person'>).name).sort(), ['Ash', 'Robin']) // Ash was named in setup, and stays one person.
})

check('a helper sees their page and nothing else, until a parent ends it', async (kit) => {
  const { robin, api } = await family(kit)
  await log(api, { kind: 'person', d: { json: JSON.stringify({ name: 'Jo', colour: 'iris', shape: 'round', helps: true }) } as never })
  const person = (await kept(api, 'person')).map((one) => personOf(one as Entry<'person'>)).find(({ name }) => name === 'Jo')!.number
  const { code } = await api.invite({ name: 'Jo', person, may: ['bottle', 'diaper', 'sleep', 'note'] })
  const jo = await kit.phone()
  await jo.page.goto(`${home}#join=${code}`)
  await sees(jo, /Today Fed .*, 3 oz bottle/)

  // What Jo logs is there for the parents, with Jo's name on it.
  await tap(jo, 'Log wet diaper')
  await sees(robin, /Last diaper Just now/)
  assert.equal((await kept(api, 'diaper'))[0]!.by, person)

  // A note from Jo says before it's sent who reads it, and the parents see on Today whom it's from.
  await tap(jo, 'Write a note to the parents')
  await sees(jo, /Note to the parents[\s\S]*The parents see it at the top of More in their app, as a note from Jo\. Other helpers can\u2019t read it\./)
  await jo.page.getByRole('textbox', { name: 'Note to the parents' }).fill('Drank less than usual')
  await tap(jo, 'Send note')
  await sees(jo, /Note sent to the parents[\s\S]*Saved/)
  await robin.page.reload()
  await robin.page.locator('.tabs .new').waitFor()
  await tap(robin, /^More/)
  await sees(robin, /Note from Jo: \u201cDrank less than usual\u201d/)

  // Nothing of the family's opens, not even from an old link.
  for (const address of ['settings', 'growth', 'us', 'days', 'entry/00000000000b0001']) {
    await jo.page.evaluate((to) => { location.hash = `#/${to}` }, address)
    await sees(jo, /^Today /)
    assert.doesNotMatch(await words(jo), /Settings|Growth|Letter/)
  }

  const phone = (await api.access()).phones.find((one) => one.role === 'helper')!.phone
  await api.removePhone(phone)
  await sees(jo, /This phone was removed from Clover/)
  assert.doesNotMatch(await words(jo), /Jo|Wren|oz/)
  jo.wrong.splice(0, Infinity, ...jo.wrong.filter((one) => !one.startsWith('401 '))) // Clover says so to every question.
})

check('when a helper\u2019s time is over, their phone still says who to call, and a parent can add time', async (kit) => {
  const { robin, api } = await family(kit)
  await log(api, { kind: 'person', d: { json: JSON.stringify({ name: 'Jo', colour: 'iris', shape: 'round' }) } as never })
  await log(api, { id: '0000000000000026', kind: 'contacts', d: { json: JSON.stringify({ doctor: { name: 'Dr. Osei', phone: '555 0142' }, parents: [{ name: 'Robin', phone: '555 0100' }, { name: 'Ash', phone: '555 0101' }] }) } as never })
  await log(api, { id: '0000000000000025', kind: 'howTo', d: { json: JSON.stringify({ cards: [{ title: 'Bottles', text: 'Warm it in a bowl of water' }] }) } as never })
  const person = (await kept(api, 'person')).map((one) => personOf(one as Entry<'person'>)).find(({ name }) => name === 'Jo')!.number
  const now = async () => (await api.now()).utc!
  const { code } = await api.invite({ name: 'Jo', person, may: ['bottle', 'diaper', 'sleep'], ends: (await now()) + 4 * 3600 })
  const jo = await kit.phone({ disk: true })
  await jo.page.goto(`${home}#join=${code}`)
  await sees(jo, /You can use this app until/)
  await tap(jo, 'Log wet diaper')
  await sees(robin, /Last diaper Just now/)

  const phone = (await api.access()).phones.find((one) => one.role === 'helper')!.phone
  await api.changePhone(phone, { ends: (await now()) + 3 })
  await sees(jo, /Your access to Clover ended at \d/)
  await sees(jo, /Robin or Ash can add time on their phone/)
  const calls = () => jo.page.locator('.tocall a').evaluateAll((all) => all.map((one) => `${one.textContent} ${one.getAttribute('href')}`))
  const numbers = ['Call Robin tel:5550100', 'Call Ash tel:5550101', 'Call Wren’s doctor tel:5550142']
  assert.deepEqual(await calls(), numbers)
  assert.doesNotMatch(await words(jo), /diaper|oz|Fed/i) // Its copy is gone.

  // What Jo could read before, for the baby who is still there. Clover itself gives nothing more, and no other page opens.
  await tap(jo, 'Notes from Robin and Ash')
  await sees(jo, /Bottles\s*Warm it in a bowl of water/)
  await tap(jo, 'Close')
  await tap(jo, 'When to call the doctor')
  await sees(jo, /Wren can\u2019t be woken up/)
  await tap(jo, /^Back/)
  await jo.page.reload()
  await tap(jo, 'Notes from Robin and Ash')
  await sees(jo, /Bottles\s*Warm it in a bowl of water/)
  await tap(jo, 'Close')
  // Also on a walk with the baby, where the phone can't ask Clover
  jo.away(true)
  await jo.reopen()
  await sees(jo, /Your access to Clover ended .*at \d/) // With the date, as this phone's own clock is on another day here
  assert.deepEqual(await calls(), numbers)
  await tap(jo, 'Notes from Robin and Ash')
  await sees(jo, /Bottles\s*Warm it in a bowl of water/)
  await tap(jo, 'Close')
  await tap(jo, 'When to call the doctor')
  await sees(jo, /Wren can\u2019t be woken up/)
  await tap(jo, /^Back/)
  jo.away(false)
  await jo.reopen()
  await sees(jo, /Your access to Clover ended at \d/)
  const asks = await jo.page.evaluate(() => Promise.all(['now', 'shift', 'doses', 'log', 'changes?since=0'].map(async (path) => (await fetch(`/api/v2/${path}`)).status)))
  assert.deepEqual(asks, [401, 401, 401, 401, 401])
  for (const address of ['note', 'entry/00000000000b0001', 'settings', 'medicine']) {
    await jo.page.evaluate((to) => { location.hash = `#/${to}`; dispatchEvent(new PopStateEvent('popstate')) }, address)
    await sees(jo, /^\s*Your access to Clover ended/)
    assert.equal(await jo.page.locator('dialog[open]').count(), 0, address)
  }
  jo.wrong.splice(0, Infinity, ...jo.wrong.filter((one) => !one.startsWith('401 ')))

  await tap(jo, 'Ask for more time')
  await sees(jo, /Request sent at \d+:\d\d [ap]m[\s\S]*Not approved yet\. A parent can approve Jo in Clover on their phone, if it shows the same two words\./)
  assert.deepEqual(await calls(), numbers) // Also while Jo waits for an answer
  await sees(robin, /Jo asks for access/)
  await tap(jo, 'Cancel request')
  await sees(jo, /Your access to Clover ended/)
  const nobodyAsks = async () => until(async () => !/asks for access/.test(await words(robin)), 'Robin\u2019s phone stops saying that Jo asks')
  await nobodyAsks()

  // Jo asks again. Robin adds time instead, and the phone goes on by itself.
  await tap(jo, 'Ask for more time')
  await sees(robin, /Jo asks for access/)
  await api.changePhone(phone, { ends: (await now()) + 3600 })
  await sees(jo, /You can use this app until/, 25_000)
  await nobodyAsks()
  jo.wrong.splice(0, Infinity, ...jo.wrong.filter((one) => !/^(401 |409 \/api\/v2\/join)/.test(one))) // Clover says so to every question, and that Jo is in already.
})

check('on an iPhone, Safari lets in the app on the Home Screen, and then rests', async (kit) => {
  const [safari, app] = [await kit.phone(), await kit.phone()]
  await safari.page.addInitScript(() => Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1' }))
  await safari.page.goto(`${home}#join=${await kit.board.code()}`)
  await sees(safari, /Add Clover to your Home Screen/)
  assert.deepEqual(await safari.page.locator('.apple li').evaluateAll((all) => all.map((one) => getComputedStyle(one).opacity)), ['1', '1', '1', '1']) // What to tap, and what comes of it
  await safari.page.waitForTimeout(450)
  await tap(safari, 'Done')
  await sees(safari, /Open Clover from your Home Screen/)
  await app.page.goto(home)
  await sees(app, /Use Clover on this phone/)
  await app.page.getByRole('textbox').fill('Robin')
  await tap(app, 'Ask for access')
  await sees(safari, /Robin asks for access/)
  await safari.page.waitForTimeout(450) // This sheet opens by itself, with Approve where Done was. A tap there right then isn't meant for it.
  await tap(safari, 'Approve')
  await sees(app, /Choose your flower/)
  await sees(safari, /^Back Open Clover from your Home Screen Setup continues there\. If you have to ask for access there, come back here to approve it\. Clover Continue in Safari$/)
})

check('a helper whose phone was taken off comes back as a helper', async (kit) => {
  const { robin, api } = await family(kit)
  await robin.page.evaluate(() => { location.hash = '#/join/helper'; dispatchEvent(new PopStateEvent('popstate')) })
  await sees(robin, /can log and change/)
  await robin.page.getByRole('dialog').getByRole('textbox').fill('Jo')
  await tap(robin, 'Create code')
  await sees(robin, /Jo’s code/)
  const jo = await kit.phone()
  await jo.page.goto(`${home}#join=${(await robin.page.locator('.letin .code').innerText()).replace(/\D/g, '')}`)
  await sees(jo, /Today /)
  await sees(robin, /Jo has access now/)
  await sees(robin, /^(?!.*Jo has access now)/)
  const helper = async () => (await api.access()).phones.find((one) => one.role === 'helper')
  const { phone, person } = (await helper())!
  await api.removePhone(phone)

  await sees(jo, /was removed from Clover/)
  await tap(jo, 'Ask for access')
  await jo.page.getByRole('textbox').fill('Jo')
  await jo.page.waitForTimeout(450)
  await tap(jo, 'Ask for access')
  await sees(robin, /Jo asks for access/)
  await tap(robin, 'Review')
  await tap(robin, 'Approve')
  await sees(robin, /can log and change/) // It isn't a parent's phone that comes in with one tap.
  await tap(robin, 'Approve')
  await sees(jo, /Today /)
  assert.equal((await helper())?.person, person) // Jo is still the same person.
  jo.wrong.length = 0 // Clover said that this phone was taken off.
})

check('when one parent answers at the door, the other one’s phone says so', async (kit) => {
  const { robin, ash } = await family(kit)
  const jo = await kit.phone()
  await jo.page.goto(home)
  await sees(jo, /Use Clover on this phone/)
  await jo.page.getByRole('textbox').first().fill('Jo')
  await tap(jo, 'Ask for access')
  for (const one of [robin, ash]) {
    await sees(one, /Jo asks for access/)
    await tap(one, 'Review')
    await sees(one, /Jo asks for access/)
  }
  await tap(ash, 'Decline')
  await sees(ash, /Jo’s request was declined The phone that asked has no access/)
  await sees(jo, /Request declined/)
  await sees(robin, /This request has expired/)

  await tap(jo, 'Ask again')
  await sees(robin, /Jo asks for access/)
  await sees(ash, /Jo asks for access/)
  await tap(ash, 'Review')
  await tap(ash, /^New parent/)
  await sees(ash, /Jo has access now/)
  await sees(robin, /Jo has access now/)
  await sees(jo, /Choose your flower/)
  assert.deepEqual(jo.wrong.splice(0), ['403 /api/v2/join']) // How Clover says no
})

check('a parent’s phone that somebody else let in is news on the other ones, until it’s opened', async (kit) => {
  const { robin, ash } = await family(kit)
  const jo = await kit.phone()
  await jo.page.goto(home)
  await sees(jo, /Use Clover on this phone/)
  await jo.page.getByRole('textbox').first().fill('Jo')
  await tap(jo, 'Ask for access')
  await sees(ash, /Jo asks for access/)
  await tap(ash, 'Review')
  await tap(ash, /^New parent/)
  await sees(ash, /Jo has access now/)
  await tap(ash, 'Close')
  await robin.page.locator('.tabs .new').waitFor()
  await tap(robin, /^More/)
  for (const one of [ash, jo]) assert.equal(await one.page.locator('.tabs .new').count(), 0)
  await tap(ash, /^More/)
  await sees(ash, /Doses and when they were given/)
  assert.doesNotMatch(await words(ash), /New phone/)
  await tap(robin, 'New phone added for Jo')
  await sees(robin, /People and phones/)
  await tap(robin, 'Close')
  await robin.page.locator('dialog').waitFor({ state: 'detached' })
  assert.doesNotMatch(await words(robin), /New phone/)
  assert.equal(await robin.page.locator('.tabs .new').count(), 0)
  await robin.page.reload()
  await sees(robin, /Wren/)
  await robin.page.waitForTimeout(1500)
  assert.equal(await robin.page.locator('.tabs .new').count(), 0)
})

check('who hasn’t got the code reads who has it, for how long it works, and where a new one comes from', async (kit) => {
  await tellTime(kit.board)
  const one = await kit.phone()
  await one.page.goto(home)
  await sees(one, /The person who connected the Clover box to your home Wi-Fi saw this code at the end\. It works once, for 10 minutes\./)
  await one.page.locator('.naming input').fill('00000000')
  await sees(one, /Wrong code, or it’s more than 10 minutes old\. .* or get a new one\./)
  assert.deepEqual(one.wrong.splice(0), ['403 /api/v2/join']) // How Clover says no
  await tap(one, 'I don’t have the code')
  await sees(one, /Get a new code A code works once, for 10 minutes\. The Clover box can make a new one, and everything on it stays\. Plug it in, then:/)
})

check('a page whose files get lost on the way opens all the same', async (kit) => {
  await tellTime(kit.board)
  for (const [file, times] of [['app', 2], ['style', 2]] as const) {
    const one = await kit.phone()
    one.lose(new RegExp(`^/a/${file}-`), times)
    await one.page.goto(home)
    await sees(one, /Enter the code/, 20_000)
    const styled = () => one.page.evaluate(() => getComputedStyle(document.querySelector('.app')!).position === 'relative')
    await until(() => styled().catch(() => false), `it has its style, after ${file} got lost`, 20_000) // It may be loading again.
    assert.ok(one.lost! <= 0, `${file} was never asked for again`)
    assert.equal(await one.page.evaluate(() => sessionStorage.getItem('clover.lost')), null)
  }
})

check('a page that never gets its files says what to do', async (kit) => {
  const one = await kit.phone()
  await one.page.addInitScript(() => sessionStorage.setItem('clover.lost', '9')) // It has tried often enough.
  one.lose(/^\/a\/app-/, Infinity)
  await one.page.goto(home)
  const said = one.page.getByRole('heading', { name: 'Clover isn’t loading' })
  assert.equal(await said.count(), 0) // It says nothing for a while, since most of the time the app is only a moment away.
  await said.waitFor()
  one.lose(/never/, 0)
  await one.page.getByRole('link', { name: 'Try again' }).tap()
  await sees(one, /Enter the code/)
})

check('the second half of the app gets lost on the way, and comes later', async (kit) => {
  await tellTime(kit.board)
  const { robin } = await family(kit)
  for (const open of [/Journal/, /More/]) {
    robin.lose(/^\/a\/rest-/, 1)
    await robin.page.evaluate(() => sessionStorage.clear())
    await robin.page.goto('about:blank')
    await robin.page.goto(home)
    await sees(robin, /Last feed 2 h/)
    await tap(robin, open)
    await sees(robin, open.source === 'Journal' ? /Today .* Yesterday|December/ : /Doses and when they were given/, 20_000)
  }
})

check('the second half of the app is slow, or never comes because the phone leaves the house', async (kit) => {
  const { robin } = await family(kit)
  await robin.page.route(/\/a\//, (route) => route.continue()) // From now on, its browser keeps no files.
  const opened = async () => {
    // While a style is on its way, Firefox asks for nothing else.
    const come = robin.hold(kit.engine === 'firefox' ? /^\/a\/(everyone|rest)-.*\.js$/ : /^\/a\/(everyone|rest)-/)
    robin.asked()
    await robin.page.goto('about:blank')
    await robin.page.goto(home)
    const asked: string[] = []
    await until(() => {
      asked.push(...robin.asked())
      return ['live', 'changes'].every((one) => asked.includes(`GET /api/v2/${one}`))
    }, 'it listens', 15_000)
    await robin.page.waitForTimeout(500)
    return come
  }
  const medicine = async () => {
    await tap(robin, /More/)
    await tap(robin, /^Medicine/)
  }
  const come = await opened()
  await medicine()
  await sees(robin, /Connecting to the Clover box/)
  come()
  await sees(robin, /No medicine logged in the last 24 hours/)

  // Loading the page again would now leave the browser's error in place of the app.
  const lose = await opened()
  let pages = 0
  robin.page.on('request', (one) => { if (one.isNavigationRequest()) pages++ })
  lose(true)
  await robin.page.waitForTimeout(500)
  await medicine()
  await sees(robin, /Can’t open this page offline/)
  assert.equal(pages, 0, 'it asks for the page where Clover isn’t')
  robin.away(false)
  await sees(robin, /No medicine logged in the last 24 hours/, 40_000)
})
