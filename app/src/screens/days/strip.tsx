// The hours under a strip, each at its own place
import { local } from '../../state.ts'
import { hoursOn } from './calendar.ts'
import { dayOf } from './model.ts'

export const Hours = ({ n }: { n: number }) => (
  <p class="at" aria-hidden="true">{hoursOn(dayOf(n), local.value.zone, local.value.twelve).map(([at, name]) => <span key={name} style={{ left: `${((at / 24) * 100).toFixed(2)}%` }} class={at ? '' : 'start'}>{name}</span>)}</p>
)
