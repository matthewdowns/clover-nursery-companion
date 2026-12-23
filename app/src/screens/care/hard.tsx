// "This is hard right now." Three steps, slowly, and people to call. Nothing here is written down anywhere.
import { contactsOf } from '../../core/index.ts'
import { child, clover, family, me, nameOf } from '../../state.ts'
import { Call } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import * as words from '../../words/care.ts'
import { hardNow, helplines } from '../../words/health.ts'
import { CallLine, From } from './told.tsx'

export function Hard() {
  const { country } = family.value
  const { steps, after, danger, from } = hardNow(country, child.value?.name ?? '')
  const { parents, doctor } = contactsOf(clover.single('contacts'))
  const mine = nameOf(me.value)
  const others = parents.filter((one) => one.phone && one.name !== mine)
  return (
    <Sheet title={words.hard} kind="care hard">
      <ol class="steps">{steps.map((one) => <li key={one}>{one}</li>)}</ol>
      <div class="calls">
        {others.map((one) => <Call key={one.phone} name={words.callName(one.name)} number={one.phone} />)}
        {doctor?.phone && <Call name={words.callDoctor} number={doctor.phone} />}
        {helplines(country).slice(0, 2).map((one) => <CallLine key={one.name} {...one} />)}
      </div>
      <p class="danger">{danger}</p>
      <div class="calm">{after.map((one) => <p key={one}>{one}</p>)}</div>
      <From from={from} />
      {!others.length && !doctor?.phone && clover.state.value.you?.role === 'parent' && <button class="quiet" onClick={() => open('settings/contacts')}>{words.addNumbers}</button>}
    </Sheet>
  )
}
