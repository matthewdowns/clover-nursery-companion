// The first evening with a new Clover: one parent sets it up, the other one's phone asks to come in.
import assert from 'node:assert/strict'
import { personOf, type Entry } from '../../src/core/index.ts'
import { apiOf, home, kept, sees, tap, tellTime, words } from './family.ts'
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
