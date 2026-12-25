// How much came from each side, once the pump has stopped
import { useRef, useState } from 'preact/hooks'
import { addVolumes, readVolume, showVolume, type Side } from '../../core/index.ts'
import { clover, local } from '../../state.ts'
import { Pad, useTyped } from '../../ui/pad.tsx'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { Main } from '../../ui/kit.tsx'
import { amountAsk } from '../../words/feed.ts'
import { amount } from '../../words/entries.ts'
import { lost, pump, sideName } from '../../words/entry.ts'
import { refused } from '../../words/trouble.ts'
import { useEntry } from './page.tsx'

interface Tab<T extends string> {
  key: T
  name: string
  value: string
}
const Tabs = <T extends string>({ all, on, turn }: { all: readonly Tab<T>[]; on: T; turn: (key: T) => void }) => (
  <div class="trio" role="group">
    {all.map(({ key, name, value }) => <button key={key} aria-pressed={on === key} onClick={() => turn(key)}>{name}<b>{value}</b></button>)}
  </div>
)

export function PumpSheet({ id }: { id: string }) {
  const [of = '', side = 'left'] = id.split('/')
  const { entry, why } = useEntry(of)
  const { units } = local.value
  const was = useRef(entry) // As it was when this was opened
  was.current ??= entry
  const had = entry?.kind === 'pump' ? entry.d : {}
  const [on, turn] = useState(side as Side)
  const fits = units.volume === 'oz' ? /^\d{0,2}(\.\d{0,2})?$/ : /^\d{0,3}$/
  const left = useTyped(fits)
  const right = useTyped(fits)
  const [wrong, setWrong] = useState('')
  if (entry?.kind !== 'pump') return <Sheet title={lost.title}>{why && <p class="aside">{why}</p>}</Sheet>

  const much = (typed: string, was: number | undefined) => {
    const read = typed ? readVolume(typed, units) : undefined
    return read ? ('value' in read ? read.value : undefined) : was
  }
  const [leftMl, rightMl] = [much(left[0], had.leftMl), much(right[0], had.rightMl)]
  const [typed, press] = on === 'left' ? left : right
  const now = on === 'left' ? had.leftMl : had.rightMl
  const all = leftMl === undefined ? rightMl : rightMl === undefined ? leftMl : addVolumes(leftMl, rightMl, units)
  const save = async () => {
    const done = await clover.edit(of, { d: { ...(leftMl === undefined ? {} : { leftMl }), ...(rightMl === undefined ? {} : { rightMl }) } }, was.current)
    if (done.ok) shut()
    else setWrong(refused(done))
  }
  return (
    <Sheet kind="clock" title={pump.title} foot={<Main lacks={all === undefined && amountAsk.first} onClick={save}>{pump.save(amount(all, local.value), !!leftMl && !!rightMl)}</Main>}>
      <Tabs on={on} turn={turn} all={[{ key: 'left', name: sideName.left, value: amount(leftMl, local.value) || '–' }, { key: 'right', name: sideName.right, value: amount(rightMl, local.value) || '–' }]} />
      <p class="typed" aria-live="polite">{typed || <span class="none">{now === undefined ? '0' : showVolume(now, units).text}</span>} <small>{units.volume}</small></p>
      <Pad press={press} point={units.volume === 'oz'} />
      <p class="aside" role="status">{wrong || pump.oneBottle}</p>
    </Sheet>
  )
}
