// Numbers to call, for the parents and for whoever helps
import { useState } from 'preact/hooks'
import { contactsOf, type Contact } from '../../core/index.ts'
import { clover } from '../../state.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { closed, doctor } from '../../words/join.ts'
import { contacts as words, numberOf, pages, stillIn } from '../../words/settings.ts'
import { sameName } from '../join/rules.ts'
import { share } from './keep.ts'
import { Fitted, Kept } from './line.tsx'
import { List } from './list.tsx'
import { swapped } from './sums.ts'
import { inHere, parents } from './who.ts'

const nobody: Contact = { name: '', phone: '' }
const now = () => contactsOf(clover.single('contacts'))

interface NumberProps {
  of: string // Whose it is
  one: Contact | null
  line: string
  ask?: string // For their name
  onChange: (one: Contact) => void
}
function OneNumber({ of, one, line, ask, onChange }: NumberProps) {
  const { name, phone } = one ?? nobody
  return (
    <div class="number">
      <Fitted name={of} type="tel" value={phone} hint={words.number} onSave={(is) => onChange({ name, phone: is })} />
      {ask && <Fitted name={ask} whose={of} value={name} onSave={(is) => onChange({ name: is, phone })} />}
      <Kept of={line} />
    </div>
  )
}

export function Contacts() {
  const has = now()
  const [blank, setBlank] = useState<Contact>() // Someone else, until they're written down
  const known = parents.value.map(({ name }) => has.parents.find((one) => sameName(one.name, name)) ?? { name, phone: '' })
  const more = has.parents.filter((one) => !known.includes(one)) // Whoever isn't here any longer, or has another name now
  const putParent = (line: string, is: Contact) => void share(line, 'contacts', () => {
    const list = now().parents
    return { parents: swapped(list, list.find((one) => sameName(one.name, is.name)), is.phone ? is : undefined) }
  })
  return (
    <Sheet title={pages.contacts} kind="settings" foot={<button class="wide" onClick={() => setBlank({ ...nobody })}>{words.add}</button>}>
      <p class="aside">{words.why}</p>
      <OneNumber of={doctor} one={has.doctor} line="doctor" ask={words.doctorsName} onChange={(one) => void share('doctor', 'contacts', { doctor: one })} />
      <OneNumber of={closed} one={has.outOfHours} line="closed" ask={words.theirName} onChange={(one) => void share('closed', 'contacts', { outOfHours: one })} />
      {[...known, ...more].map((one) => <OneNumber key={one.name} of={one.name} one={one} line={`parent ${one.name}`} onChange={(is) => putParent(`parent ${one.name}`, is)} />)}
      <List
        line="other" list={has.others} blank={blank} onBlank={setBlank} name={(one) => numberOf(one.name)}
        note={(one) => (inHere.value.some(({ name }) => sameName(name, one.name)) ? stillIn(one.name) : '')}
        put={(line, change) => share(line, 'contacts', () => ({ others: change(now().others) }))}
      >
        {(one, change) => (
          <>
            <Fitted name={words.theirName} whose={one.name} value={one.name} first={one === blank} onSave={(name) => change({ name })} />
            <Fitted name={words.number} whose={one.name} type="tel" value={one.phone} hint={words.number} onSave={(phone) => change({ phone })} />
          </>
        )}
      </List>
    </Sheet>
  )
}
