// The first evening with a new Clover: one parent sets it up, the other one's phone asks to come in.
import assert from 'node:assert/strict'
import { personOf, type Entry } from '../../src/core/index.ts'
import { apiOf, family, home, kept, log, sees, tap, tellTime, words } from './family.ts'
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
  await answer(/Who’s this phone/, 'That’s me', 'Robin')
  await answer(/Pick your flower/, 'This one')
  await answer(/How should your day look/, /^Use /)
  await answer(/Who is Clover for/, 'They’re here', 'Wren')
  await answer(/When was Wren born/, 'Yesterday')
  await answer(/1 day old/, 'Go on')
  await answer(/Who else looks after Wren/, /^Add/, 'Ash')
  await answer(/How is Wren fed/, 'Both')
  await answer(/Is this home/, 'That’s right')
  await answer(/Who do you call/, 'Not now')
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
