// "This is hard right now." Three steps, and people to call. Nothing here is written down anywhere.
import { babies, onlyName } from '../../children.ts'
import { contactsOf } from '../../core/index.ts'
import { clover, family } from '../../state.ts'
import { Call, Row, Unreviewed } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import * as words from '../../words/care.ts'
import { hardNow, helplines } from '../../words/health.ts'
import { us } from '../../words/us.ts'
import { CallLine, CallOthers, From, otherParents } from './told.tsx'

export function Hard() {
  const { country } = family.value
  const { steps, after, danger, from } = hardNow(country, babies.value[0]?.name ?? '', babies.value.length > 1)
  const { doctor } = contactsOf(clover.single('contacts'))
  return (
    <Sheet page title={words.hard} kind="care hard">
      <Unreviewed />
      <p class="when">{words.needBreak}</p>
      <ol class="steps">{steps.map((one) => <li key={one}>{one}</li>)}</ol>
      <div class="calls">
        <CallOthers />
        {doctor?.phone && <Call name={words.callDoctor(onlyName.value)} number={doctor.phone} />}
        {helplines(country).slice(0, 2).map((one) => <CallLine key={one.name} {...one} />)}
      </div>
      <p class="danger">{danger}</p>
      <div class="calm">{after.map((one) => <p key={one}>{one}</p>)}</div>
      <div class="rows"><Row name={us.help} onClick={() => open('us/helplines')} /></div>
      <From from={from} />
      {!otherParents().length && !doctor?.phone && clover.state.value.you?.role === 'parent' && <button class="quiet" onClick={() => open('settings/contacts')}>{words.addNumbers}</button>}
    </Sheet>
  )
}

// Somebody to call, from Parent support. It never comes up by itself, and nothing that was logged leads here.
export const Helplines = () => (
  <Sheet page title={us.help} kind="care helplines">
    <div class="calls">{helplines(family.value.country).map((one) => <CallLine key={one.name} {...one} />)}</div>
  </Sheet>
)
