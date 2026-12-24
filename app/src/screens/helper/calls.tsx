// The parents' numbers. They stay in sight, wherever someone is on the page.
import { computed } from '@preact/signals'
import { onlyName } from '../../children.ts'
import { contactsOf, type Contact } from '../../core/index.ts'
import { clover } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { dial } from '../../ui/kit.tsx'
import { callDoctor } from '../../words/care.ts'
import { callWords, helper, parentName } from '../../words/helper.ts'

export const contacts = computed(() => contactsOf(clover.single('contacts')))
// The ones that can be called. A number without a name gets one that says whose it is.
export const callable = (list: readonly (Contact | null)[], name: string): Contact[] =>
  list.flatMap((one) => (one?.phone ? [{ phone: one.phone, name: one.name || name }] : []))

const quick = computed(() => {
  const { parents, doctor } = contacts.value
  const all = callable(parents, parentName).slice(0, 2).map(({ name, phone }) => ({ words: callWords(name), phone }))
  return all.length || !doctor?.phone ? all : [{ words: callDoctor(onlyName.value), phone: doctor.phone }]
})

export function Calls() {
  if (!quick.value.length) return null
  return (
    <nav class="callbar" aria-label={helper.call}>
      {quick.value.map(({ words, phone }) => <a key={phone + words} href={dial(phone)}><span class="fits-in"><span>{words}</span><Icon name="call" size={22} /></span></a>)}
    </nav>
  )
}
