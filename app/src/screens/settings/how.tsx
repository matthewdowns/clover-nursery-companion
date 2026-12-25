// How we do things: the family's own words, which a helper reads
import { useState } from 'preact/hooks'
import { howToOf, type Card } from '../../core/index.ts'
import { clover, family } from '../../state.ts'
import { Card as Slip, Field } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { sleepCard } from '../../words/health.ts'
import { tellsSleep } from '../../words/helper.ts'
import { how as words, pages } from '../../words/settings.ts'
import { share } from './keep.ts'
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
    <Sheet page title={pages.how} kind="settings">
      <p class="note">{words.why}</p>
      <List line="how" list={has} blank={blank} name={(one) => one.title} onBlank={setBlank} put={(line, change) => share(line, 'howTo', () => ({ cards: change(now()) }))}>
        {(one, change) => (
          <>
            <Field name={words.about} whose={one.title} most={60} value={one.title} first={one === blank && !one.title} onSave={(title) => change({ title })} />
            <Field
              name={words.words} whose={one.title} value={one.text} long most={Math.min(1000, one.text.length + left)}
              first={one === blank && !!one.title} onSave={(text) => change({ text })}
            />
          </>
        )}
      </List>
      {!tellsSleep(has) && <Slip title={words.first}><p>{[sleep.lead, ...sleep.lines].join(' ')}</p></Slip>}
      <Slip title={words.add}>
        <div class="chips">
          {topics.map((title) => <button key={title} onClick={() => setBlank({ title, text: '' })}>{title}</button>)}
          <button onClick={() => setBlank({ title: '', text: '' })}>{words.other}</button>
        </div>
      </Slip>
    </Sheet>
  )
}
