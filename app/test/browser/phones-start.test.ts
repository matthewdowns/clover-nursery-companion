// The first evening with a new Clover: one parent sets it up, the other one's phone asks to come in.
import assert from 'node:assert/strict'
import { personOf, type Entry } from '../../src/core/index.ts'
import { apiOf, family, home, kept, log, sees, tap, tellTime, words } from './family.ts'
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
  const shown = [await onWall(() => answer(/Who’s this phone/, 'That’s me', 'Robin'))]
  for (const name of ['Peony', 'Cornflower', 'Iris', 'Buttercup', 'Sage', 'Marigold']) {
    shown.push(await onWall(() => robin.page.getByRole('radio', { name: `${name}, round` }).tap()))
  }
  assert.equal(new Set(shown).size, 6, shown.join())
  await answer(/Pick your flower/, 'This one')
  await answer(/How should your day look/, /^Use /)
  await answer(/Who is Clover for/, 'They’re here', 'Wren')
  await answer(/When was Wren born/, 'Yesterday')
  await answer(/1 day old/, 'Go on')
  await answer(/Who else looks after Wren/, /^Add/, 'Ash')
  await answer(/How is Wren fed/, 'Both')
  await answer(/Is this home/, 'That’s right')
  await answer(/Who do you call/, 'Not now')
  await answer(/Should the flowers glow/, 'Show me')
  await kit.board.said(/flowers: plate 1 (rgbw\(12, 2, 0, 0\)), plate 2 \1, plate 3 \1, plate 4 \1/)
  await answer(/Should the flowers glow/, 'Yes, glow')
  await answer(/Keep your alarms/, 'Begin')
  await sees(robin, /Whenever you’re ready/)

  const ash = await kit.phone()
  await ash.page.goto(home)
  await sees(ash, /Who’s there/)
  await ash.page.getByRole('textbox').first().fill('Ash')
  await tap(ash, 'Ask to join')
  await sees(robin, /Ash would like to join/)
  await tap(robin, 'Look')
  // Both show the same two words, and nothing is in before one of the parents says so.
  await sees(ash, /same two words/)
  const said = /two words\. (\w+ \w+) /.exec(await words(ash))?.[1] ?? '?'
  assert.match(await words(robin), new RegExp(`Ash wants to join ${said} `))
  assert.equal((await ash.page.context().cookies()).length, 0)
  await tap(robin, 'Let Ash in')
  await sees(robin, /Ash is in/)
  await sees(ash, /Pick your flower, Ash/)
  await ash.page.waitForTimeout(450)
  await tap(ash, 'This one')
  await sees(ash, /How should your day look/)
  await ash.page.waitForTimeout(450)
  await tap(ash, /^Use /)
  await sees(ash, /Whenever you’re ready/)

  await tap(ash, 'Wet')
  await sees(robin, /Diaper Just now/)
  const people = await kept(apiOf(robin.page), 'person')
  assert.deepEqual(people.map((one) => personOf(one as Entry<'person'>).name).sort(), ['Ash', 'Robin']) // Ash was named in setup, and stays one person.
})

check('a helper sees their page and nothing else, until a parent ends it', async (kit) => {
  const { robin, api } = await family(kit)
  await log(api, { kind: 'person', d: { json: JSON.stringify({ name: 'Jo', colour: 'iris', shape: 'round' }) } as never })
  const person = (await kept(api, 'person')).map((one) => personOf(one as Entry<'person'>)).find(({ name }) => name === 'Jo')!.number
  const { code } = await api.invite({ name: 'Jo', person, may: ['bottle', 'diaper', 'sleep'] })
  const jo = await kit.phone()
  await jo.page.goto(`${home}#join=${code}`)
  await sees(jo, /Hello, Jo\. Fed .*, 3 oz bottle/)

  // What Jo logs is there for the parents, with Jo's name on it.
  await tap(jo, 'Wet diaper')
  await sees(robin, /Diaper Just now/)
  assert.equal((await kept(api, 'diaper'))[0]!.by, person)

  // Nothing of the family's opens, not even from an old link.
  for (const address of ['settings', 'growth', 'us', 'days', 'entry/00000000000b0001']) {
    await jo.page.evaluate((to) => { location.hash = `#/${to}` }, address)
    await sees(jo, /^Hello, Jo\./)
    assert.doesNotMatch(await words(jo), /Settings|Growth|Letter/)
  }

  const phone = (await api.access()).phones.find((one) => one.role === 'helper')!.phone
  await api.removePhone(phone)
  await sees(jo, /This phone isn’t on Clover anymore/)
  assert.doesNotMatch(await words(jo), /Jo|Wren|oz/)
  jo.wrong.splice(0, Infinity, ...jo.wrong.filter((one) => !one.startsWith('401 '))) // Clover says so to every question.
})

check('on an iPhone, Safari lets in the app on the Home Screen, and then rests', async (kit) => {
  const [safari, app] = [await kit.phone(), await kit.phone()]
  await safari.page.addInitScript(() => Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1' }))
  await safari.page.goto(`${home}#join=${await kit.board.code()}`)
  await sees(safari, /Put Clover on your Home Screen/)
  await safari.page.waitForTimeout(450)
  await tap(safari, 'It’s there')
  await sees(safari, /Now open Clover from there/)
  await app.page.goto(home)
  await sees(app, /Who’s there/)
  await app.page.getByRole('textbox').fill('Robin')
  await tap(app, 'Ask to join')
  await sees(safari, /Robin wants to join/)
  await tap(safari, 'Let Robin in')
  await sees(app, /Pick your flower, Robin/)
  await sees(safari, /^Back Now open Clover from there\. Clover Stay in Safari$/)
})

check('a helper whose phone was taken off comes back as a helper', async (kit) => {
  const { robin, api } = await family(kit)
  await robin.page.evaluate(() => { location.hash = '#/join/helper'; dispatchEvent(new PopStateEvent('popstate')) })
  await sees(robin, /They can log/)
  await robin.page.getByRole('dialog').getByRole('textbox').fill('Jo')
  await tap(robin, 'Make the code')
  await sees(robin, /Jo’s code/)
  const jo = await kit.phone()
  await jo.page.goto(`${home}#join=${(await robin.page.locator('.letin .code').innerText()).replace(/\D/g, '')}`)
  await sees(jo, /Hello, Jo\./)
  await sees(robin, /Jo is in/)
  await sees(robin, /^(?!.*Jo is in)/)
  const helper = async () => (await api.access()).phones.find((one) => one.role === 'helper')
  const { phone, person } = (await helper())!
  await api.removePhone(phone)

  await sees(jo, /isn’t on Clover anymore/)
  await tap(jo, 'Ask to join')
  await jo.page.getByRole('textbox').fill('Jo')
  await jo.page.waitForTimeout(450)
  await tap(jo, 'Ask to join')
  await sees(robin, /Jo would like to join/)
  await tap(robin, 'Look')
  await tap(robin, 'Let Jo in')
  await sees(robin, /They can log/) // It isn't a parent's phone that comes in with one tap.
  await tap(robin, 'Let Jo in')
  await sees(jo, /Hello, Jo\./)
  assert.equal((await helper())?.person, person) // Jo is still the same person.
  jo.wrong.length = 0 // Clover said that this phone was taken off.
})

check('when one parent answers at the door, the other one’s phone says so', async (kit) => {
  const { robin, ash } = await family(kit)
  const jo = await kit.phone()
  await jo.page.goto(home)
  await sees(jo, /Who’s there/)
  await jo.page.getByRole('textbox').first().fill('Jo')
  await tap(jo, 'Ask to join')
  for (const one of [robin, ash]) {
    await sees(one, /Jo would like to join/)
    await tap(one, 'Look')
    await sees(one, /Jo wants to join/)
  }
  await tap(ash, 'Don’t let them in')
  await sees(ash, /clover\.local or 192\.168\.1\.50 Open one of these on their phone and tap “Ask to join”\. You’ll see it here\. Under the other one, it would have to join again\./)
  await sees(jo, /Not this time/)
  await sees(robin, /That phone isn’t waiting anymore/)

  await tap(jo, 'Ask again')
  await sees(robin, /Jo wants to join/)
  await sees(ash, /Jo would like to join/)
  await tap(ash, 'Look')
  await tap(ash, /^Another parent/)
  await sees(ash, /Jo is in/)
  await sees(robin, /Jo is in/)
  await sees(jo, /Pick your flower, Jo/)
  assert.deepEqual(jo.wrong.splice(0), ['403 /api/v2/join']) // How Clover says no
})

check('a page whose files get lost on the way opens all the same', async (kit) => {
  await tellTime(kit.board)
  for (const [file, times] of [['app', 2], ['chunk', 1], ['style', 2]] as const) {
    const one = await kit.phone()
    one.lose(new RegExp(`^/a/${file}-`), times)
    await one.page.goto(home)
    await sees(one, /Type the code/, 20_000)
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
  const said = one.page.getByRole('heading', { name: 'Clover is slow to open' })
  assert.equal(await said.count(), 0) // It says nothing for a while, since most of the time the app is only a moment away.
  await said.waitFor()
  one.lose(/never/, 0)
  await one.page.getByRole('link', { name: 'Try again' }).tap()
  await sees(one, /Type the code/)
})

check('the second half of the app gets lost on the way, and comes later', async (kit) => {
  await tellTime(kit.board)
  const { robin } = await family(kit)
  for (const open of [/Days/, /More/]) {
    robin.lose(/^\/a\/rest-/, 1)
    await robin.page.evaluate(() => sessionStorage.clear())
    await robin.page.goto('about:blank')
    await robin.page.goto(home)
    await sees(robin, /Fed 2 h/)
    await tap(robin, open)
    await sees(robin, open.source === 'Days' ? /Today .* Yesterday|December/ : /Add something earlier/, 20_000)
  }
})

check('the second half of the app is slow, or never comes because the phone leaves the house', async (kit) => {
  const { robin } = await family(kit)
  await robin.page.route(/\/a\//, (route) => route.continue()) // From now on, its browser keeps no files.
  const opened = async () => {
    const come = robin.hold(/^\/a\/rest-/)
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
    await tap(robin, 'Medicine')
  }
  const come = await opened()
  await medicine()
  await sees(robin, /Looking for Clover/)
  come()
  await sees(robin, /Nothing logged in the past 24 hours/)

  // Loading the page again would now leave the browser's error in place of the app.
  const lose = await opened()
  let pages = 0
  robin.page.on('request', (one) => { if (one.isNavigationRequest()) pages++ })
  lose(true)
  await robin.page.waitForTimeout(500)
  await medicine()
  await sees(robin, /Not on this phone yet/)
  assert.equal(pages, 0, 'it asks for the page where Clover isn’t')
  robin.away(false)
  await sees(robin, /Nothing logged in the past 24 hours/, 40_000)
})
