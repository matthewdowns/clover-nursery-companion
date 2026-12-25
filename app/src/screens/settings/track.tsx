// What to track: how the baby is fed, which cards Today has, and a switch for everything there is to log
import { several } from '../../children.ts'
import { type Kind, type WayToFeed, waysToFeed } from '../../core/index.ts'
import { child, cries, family, items, off, tiles } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { Card, Row, Toggle } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { howFed, ways } from '../../words/join.ts'
import { crying, thingNames } from '../../words/more.ts'
import { own as ownWords, pages, together, track as words } from '../../words/settings.ts'
import { things } from '../things.ts'
import { others } from '../us/who.ts'
import { share } from './keep.ts'
import { Kept, OneOf } from './line.tsx'

const feeds: Kind[] = ['breast', 'bottle', 'tube']
const all: { kinds: Kind[]; name: string }[] = [
  { kinds: feeds, name: words.feeds }, { kinds: ['diaper'], name: words.diapers },
  { kinds: ['sleep'], name: words.sleep },
  ...things.map(({ kind }) => ({ kinds: [kind] as Kind[], name: thingNames[kind] })),
]
const weight = { kinds: ['growth'] as Kind[], name: thingNames.growth } // Not a button for Today

export function Track() {
  const isOn = (kinds: Kind[]) => kinds.some((one) => !off.value.has(one))
  const turn = (kinds: Kind[], on: boolean) => void share('off', 'display', () => {
    const rest = [...off.value].filter((one) => !kinds.includes(one))
    return { off: on ? rest : [...rest, ...kinds] }
  })
  const places = tiles.value
  const place = (nth: number, kind: string) => {
    const other = places[1 - nth] === kind ? places[nth]! : places[1 - nth]!
    void share('tiles', 'display', { tiles: nth ? [other, kind] : [kind, other] })
  }
  const options = all.filter(({ kinds }) => kinds !== feeds && isOn(kinds)).map(({ kinds, name }) => ({ value: kinds[0]!, name }))
  const cry = items.value.find((one) => one.symbol === 'crying')
  const own = items.value.filter((one) => one !== cry)
  const switches = [
    ...[...all, weight].map(({ kinds, name }) => ({ name: name === thingNames.heart ? words.hearts(together(others.value.map((one) => one.name))) : name, on: isOn(kinds), turn: (on: boolean) => turn(kinds, on) })),
    { name: cry?.name ?? crying, on: cries.value, turn: (on: boolean) => void share('off', 'display', { crying: on }) },
  ]
  const nameOf = (kind: string) => options.find((one) => one.value === kind)?.name ?? words.nothing
  const sides = choices.value.hand === 'left' ? [1, 0] : [0, 1] // As Today has them
  return (
    <Sheet page title={pages.track} kind="settings">
      <Card>
        <OneOf
          name={howFed(child.value?.name ?? '', !child.value?.born, several.value)} note={words.feedsWhy} options={waysToFeed.map((value) => ({ value, name: ways[value] }))}
          value={family.value.feeds} onPick={(is) => void share('feeds', 'family', { feeds: is as WayToFeed })}
        >{ways[family.value.feeds]}</OneOf>
        <Kept of="feeds" />
        {sides.map((nth, i) => <OneOf key={nth} name={words.nth[i]!} value={places[nth]!} options={options} onPick={(kind) => place(nth, kind)}>{nameOf(places[nth]!)}</OneOf>)}
        <Kept of="tiles" />
      </Card>
      <Card title={words.all}>
        {switches.map(({ name, on, turn }) => <Toggle key={name} name={name} on={on} onChange={turn} />)}
        <Kept of="off" />
      </Card>
      <Card title={own.length > 0 && words.yours}>
        {own.map((one) => <Row key={one.id} name={one.name} note={ownWords.isLogged(one)} onClick={() => open(`settings/own/${one.id}`)} />)}
        {own.length < 6 && <Row name={words.own} icon="plus" onClick={() => open('settings/own')} />}
      </Card>
      <p class="note">{words.kept}</p>
    </Sheet>
  )
}
