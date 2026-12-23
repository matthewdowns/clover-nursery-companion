// The parents' numbers. They stay in sight, wherever someone is on the page.
import { computed } from '@preact/signals'
import { contactsOf, type Contact } from '../../core/index.ts'
import { clover } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { dial } from '../../ui/kit.tsx'
import { callWords, doctorName, helper, parentName } from '../../words/helper.ts'

export const contacts = computed(() => contactsOf(clover.single('contacts')))
// The ones that can be called. A number without a name gets one that says whose it is.
export const callable = (list: readonly (Contact | null)[], name: string): Contact[] =>
  list.flatMap((one) => (one?.phone ? [{ phone: one.phone, name: one.name || name }] : []))

const quick = computed(() => {
  const { parents, doctor } = contacts.value
  const all = callable(parents, parentName)
  return all.length ? all.slice(0, 2) : callable([doctor], doctorName)
})

export function Calls() {
  if (!quick.value.length) return null
  return (
    <nav class="callbar" aria-label={helper.call}>
      {quick.value.map(({ name, phone }) => (
        <a key={phone + name} href={dial(phone)} aria-label={callWords(name)}><Icon name="call" size={22} /><span>{name}</span></a>
      ))}
    </nav>
  )
}
