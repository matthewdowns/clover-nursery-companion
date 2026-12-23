// The first page, which already answers: like the last page of a notebook, with small printed words and the family's own
// on dotted lines
import { useEffect } from 'preact/hooks'
import { children, clover, family, flowers, local, now, off, quiet } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { Flower } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { cloverSay, dataSay, familySay, lookSay, nobody, onlyHere, pages, quietSay, title, together, trackSay } from '../../words/settings.ts'
import { lookWhoAsks } from '../join/asking.ts'
import { Line } from './line.tsx'
import { inHere } from './who.ts'

export function First() {
  useEffect(() => void lookWhoAsks(), [])
  const { state } = clover
  const { quietStartMinute, quietEndMinute } = quiet.value
  const door = (page: keyof typeof pages) => ({ name: pages[page], onClick: () => open(`settings/${page}`) })
  const here = inHere.value
  const flowersOf = here.slice(0, 5).map(({ id, colour, shape }) => <span key={id} data-flower={colour}><Flower shape={shape} size={34} /></span>)
  return (
    <Sheet title={title} kind="settings">
      <section>
        <Line {...door('family')}>{familySay(children.value, family.value.paused, now.value, local.value)}</Line>
        <Line {...door('people')} sign={flowersOf}>{together(here.map((one) => one.name)) || nobody}</Line>
        <Line {...door('track')}>{trackSay(off.value)}</Line>
        <Line {...door('lights')} name={flowers.value.length ? pages.lights : pages.quiet}>{quietSay(quietStartMinute, quietEndMinute, local.value)}</Line>
      </section>
      <section class="screen">
        <h3>{onlyHere}</h3>
        <Line {...door('look')}>{lookSay(choices.value)}</Line>
      </section>
      <section class="beside">
        <Line name={pages.clover} onClick={() => open('clover')}>{cloverSay(state.value, now.value, local.value)}</Line>
        <Line name={pages.data} onClick={() => open('data')}>{dataSay(state.value.now?.entries, local.value)}</Line>
      </section>
    </Sheet>
  )
}
