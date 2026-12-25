// What a phone downloads: only what it needs, all of that at once after Today, and nothing twice
import assert from 'node:assert/strict'
import { personOf, type Entry } from '../../src/core/index.ts'
import { family, home, kept, log, logDiaper, sees, settled, tap, whole } from './family.ts'
import { check, type Kit } from './phone.ts'

type Handset = Awaited<ReturnType<Kit['phone']>>
// Such as 'rest.js'. The page is '/'.
const files = (one: Handset) => [...new Set(one.loaded().flatMap(({ path, bytes }) => (bytes ? [path.replace(/^\/a\/([a-z-]+)-[\w]+(?=\.)/, '$1')] : [])))]
const parts = (all: string[]) => all.filter((one) => /^[a-z]+\.(js|css)$/.test(one)).sort()
const visit = (one: Handset, address: string) => one.page.evaluate((to) => { location.hash = `#/${to}`; dispatchEvent(new PopStateEvent('popstate')) }, address)

async function helper(kit: Kit, name = 'Jo') {
  const { api } = await family(kit)
  await log(api, { kind: 'person', d: { json: JSON.stringify({ name, colour: 'iris', shape: 'round', helps: true }) } as never })
  await log(api, { id: '0000000000000026', kind: 'contacts', d: { json: JSON.stringify({ doctor: { name: 'Dr. Osei', phone: '555 0142' }, parents: [{ name: 'Robin', phone: '555 0100' }] }) } as never })
  await log(api, { id: '0000000000000025', kind: 'howTo', d: { json: JSON.stringify({ cards: [{ title: 'Bottles', text: 'Warm it in a bowl of water' }] }) } as never })
  const person = (await kept(api, 'person')).map((one) => personOf(one as Entry<'person'>)).find((one) => one.name === name)!.number
  const now = (await api.now()).utc!
  const { code } = await api.invite({ name, person, may: ['bottle', 'diaper', 'sleep', 'medicine', 'note'], ends: now + 4 * 3600 })
  const jo = await kit.phone({ disk: true })
  await jo.page.goto(`${home}#join=${code}`)
  await sees(jo, /Today Fed .*, 3 oz bottle/)
  await whole(jo, 'helper')
  await settled(jo)
  await jo.setClock((await api.hello()).utc!)
  return { api, jo }
}

check('a parent’s phone has all of its pages after the first visit, away from home too', async (kit) => {
  const { robin, api } = await family(kit, 'bloom', { disk: true })
  await robin.setClock((await api.hello()).utc!)
  await settled(robin)
  assert.deepEqual(parts(files(robin)), ['app.js', 'everyone.css', 'everyone.js', 'rest.css', 'rest.js', 'style.css'])
  await robin.reopen()
  await sees(robin, /2 h 1\d min ago/)
  await settled(robin)
  assert.deepEqual(files(robin), [], 'it fetches something again')

  robin.away(true)
  await robin.reopen()
  await sees(robin, /Last feed 2 h 1\d min ago/)
  await logDiaper(robin)
  await sees(robin, /Last diaper Just now/)
  const [bottle] = await kept(api, 'bottle').catch(() => []) // The browser asks, and it's away.
  assert.equal(bottle, undefined)
  for (const [address, shows] of [
    ['past', /Add past entry/], ['medicine', /No medicine logged/], ['temperature', /Temperature/], ['signs', /your emergency number/], ['hard', /helpline|call/i], ['doctor', /doctor/i], ['growth', /Growth/],
    ['settings', /Settings/], ['wifi/button', /hold/i], ['data', /A backup is a file with all entries/], ['days', /December/], ['book', /Wren/],
  ] as const) {
    await visit(robin, address)
    await sees(robin, shows)
    assert.equal(await robin.page.getByText('It isn’t on this phone yet').count(), 0, address)
  }
})

check('a helper’s phone has theirs, and never the parents’', async (kit) => {
  const { jo } = await helper(kit)
  assert.deepEqual(parts(files(jo)), ['app.js', 'everyone.css', 'everyone.js', 'helper.css', 'helper.js', 'style.css'])
  jo.away(true)
  await jo.reopen()
  await sees(jo, /Today Fed .*, 3 oz bottle/)
  await tap(jo, 'Log wet diaper')
  await sees(jo, /Diaper, wet 2:1\d pm Just now/)
  for (const [address, shows] of [['signs', /your emergency number/], ['howto', /Warm it in a bowl of water/], ['medicine', /medicine/i], ['temperature', /Temperature/]] as const) {
    await visit(jo, address)
    await sees(jo, shows)
  }
})

check('a helper whose time is over has what they need for the baby on their phone already', async (kit) => {
  const { jo, api } = await helper(kit)
  const phone = (await api.access()).phones.find((one) => one.role === 'helper')!.phone
  await api.changePhone(phone, { ends: (await api.now()).utc! + 3 })
  await sees(jo, /Your access to Clover ended/)
  jo.away(true)
  await tap(jo, 'When to call the doctor')
  await sees(jo, /your emergency number/)
  jo.wrong.splice(0, Infinity, ...jo.wrong.filter((one) => !one.startsWith('401 '))) // Clover says so to whoever isn't in.
})

check('a page that few open comes when somebody opens it, and says so if it can’t', async (kit) => {
  const { robin, ash } = await family(kit)
  await settled(robin, ash)
  files(robin)
  robin.lose(/^\/a\/seldom-/, Infinity)
  robin.away(true)
  await visit(robin, 'settings/key')
  await sees(robin, /Can’t open this page offline/)
  await tap(robin, 'Try again')
  await sees(robin, /Connecting to the Clover box/)
  await sees(robin, /Can’t open this page offline/)
  robin.lose(/never/, 0)
  robin.away(false)
  await robin.page.getByRole('button', { name: 'Try again' }).tap({ timeout: 2000 }).catch(() => {}) // Unless it's here by itself already
  await sees(robin, /Siri/)
  assert.deepEqual(parts(files(robin)), ['seldom.js'])

  // Clover was updated since this page came, and doesn't have the file by that name any longer.
  files(ash)
  ash.update('/a/seldom-NEWER001.js')
  await visit(ash, 'settings/key')
  await sees(ash, /Siri/)
  const [gone, ...wrong] = ash.wrong.splice(0)
  assert.match(gone!, /^404 \/a\/seldom-/)
  assert.deepEqual(wrong, [])
  assert.ok(await ash.page.evaluate(() => location.hash.endsWith('settings/key')))
})
