// How we do things: the family's own words, which a helper reads
import { useState } from 'preact/hooks'
import { howToOf, type Card } from '../../core/index.ts'
import { clover, family } from '../../state.ts'
import { Field } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { sleepCard } from '../../words/health.ts'
import { tellsSleep } from '../../words/helper.ts'
import { how as words, pages } from '../../words/settings.ts'
import { share } from './keep.ts'
import { Fitted } from './line.tsx'
import { List } from './list.tsx'

const room = 3900 // Bytes. Clover keeps all of them in one entry.
const size = (cards: readonly Card[]) => new TextEncoder().encode(JSON.stringify(cards)).length
const now = () => howToOf(clover.single('howTo'))

export function How() {
  const has = now()
  const [blank, setBlank] = useState<Card>()
  const cards = blank ? [...has, blank] : has
  const left = Math.max(0, room - size(cards))
  const sleep = sleepCard(family.value.country)
  const topics = words.topics.filter((one) => !cards.some((is) => is.title === one))
  return (
    <Sheet title={pages.how} kind="settings">
      <p class="aside">{words.why}</p>
      <List line="how" list={has} blank={blank} name={(one) => one.title} onBlank={setBlank} put={(line, change) => share(line, 'howTo', () => ({ cards: change(now()) }))}>
        {(one, change) => (
          <>
            <Fitted name={words.about} whose={one.title} value={one.title} first={one === blank && !one.title} onSave={(title) => change({ title })} />
            <Field
              name={one.title || words.words} value={one.text} long most={Math.min(1000, one.text.length + left)} hint={words.words}
              first={one === blank && !!one.title} onSave={(text) => change({ text })}
            />
          </>
        )}
      </List>
      {!tellsSleep(has) && <p class="till-then"><small>{words.first}</small> {[sleep.lead, ...sleep.lines].join(' ')}</p>}
      <section>
        <h3>{words.add}</h3>
        <div class="chips">
          {topics.map((title) => <button key={title} onClick={() => setBlank({ title, text: '' })}>{title}</button>)}
          <button onClick={() => setBlank({ title: '', text: '' })}>{words.other}</button>
        </div>
      </section>
    </Sheet>
  )
}
