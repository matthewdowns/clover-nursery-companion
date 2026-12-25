// How this phone shows Clover
import { clover, local, now, quiet } from '../../state.ts'
import { choices, choose, type Choices } from '../../ui/choices.ts'
import { Card } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { lookWord as words, nightWhy, nightWords, onlyHere, pages } from '../../words/settings.ts'
import { clockTime } from '../../words/time.ts'
import { OneOf } from './line.tsx'

const pick = <K extends keyof Choices>(name: K, all: Record<Choices[K], string>, title: string, note?: string) => {
  const is = choices.value[name]
  return <OneOf name={title} note={note} value={is} options={Object.entries<string>(all).map(([value, name]) => ({ value, name }))} onPick={(to) => choose({ [name]: to })}>{all[is]}</OneOf>
}

export function Look() {
  const { quietStartMinute: from, quietEndMinute: to } = quiet.value
  const at = (twelve: boolean) => clockTime(now.value, { ...local.value, twelve })
  return (
    <Sheet page title={pages.look} kind="settings">
      <Card title={onlyHere}>
        {pick('text', words.texts, words.text)}
        {pick('night', nightWords, words.atNight)}
        {pick('clock', { phone: words.asPhone, 12: at(true), 24: at(false) }, words.clock)}
        {pick('hand', words.hands, words.hand, words.handWhy)}
      </Card>
      <p class="note">{nightWhy(from, to, clover.state.value.now?.room?.lux.quality === 'good', local.value)}</p>
    </Sheet>
  )
}
