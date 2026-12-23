// What we track: everything there is to log, as More shows it. A tap puts one out, and another brings it back.
import { membersOf, type Kind, type WayToFeed, waysToFeed } from '../../core/index.ts'
import { child, clover, family, items, off } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { Icon, type IconName } from '../../ui/icons.tsx'
import { Choice } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { howFed, ways } from '../../words/join.ts'
import { thingNames } from '../../words/more.ts'
import { pages, track as words } from '../../words/settings.ts'
import { things } from '../more.tsx'
import { share } from './keep.ts'
import { Kept, OneOf } from './line.tsx'

const feeds: Kind[] = ['breast', 'bottle', 'tube']
const all: { kinds: Kind[]; icon: IconName; name: string }[] = [
  { kinds: feeds, icon: 'bottle', name: words.feeds }, { kinds: ['diaper'], icon: 'diaper', name: words.diapers }, { kinds: ['sleep'], icon: 'moon', name: words.sleep },
  ...things.map(({ kind, icon }) => ({ kinds: [kind] as Kind[], icon, name: thingNames[kind] })),
]

export function Track() {
  const isOn = (kinds: Kind[]) => kinds.some((one) => !off.value.has(one))
  const turn = (kinds: Kind[], on: boolean) => void share('off', 'display', () => {
    const rest = [...off.value].filter((one) => !kinds.includes(one))
    return { off: on ? rest : [...rest, ...kinds] }
  })
  const { tiles } = membersOf(clover.single('display'))
  // Blocks has sleep on the left.
  const places = Array.isArray(tiles) ? (tiles as string[]) : choices.value.look === 'blocks' ? ['sleep', 'diaper'] : ['diaper', 'sleep']
  const place = (nth: number, kind: string) => {
    const other = places[1 - nth] === kind ? places[nth]! : places[1 - nth]!
    void share('tiles', 'display', { tiles: nth ? [other, kind] : [kind, other] })
  }
  const options = all.filter(({ kinds }) => kinds !== feeds && isOn(kinds)).map(({ kinds, name }) => ({ value: kinds[0]!, name }))
  const nameOf = (kind: string) => options.find((one) => one.value === kind)?.name ?? words.nothing
  return (
    <Sheet title={pages.track} kind="settings">
      <Choice
        title={howFed(child.value?.name ?? '', !child.value?.born)} options={waysToFeed.map((value) => ({ value, name: ways[value] }))}
        value={family.value.feeds} onChange={(is: WayToFeed) => void share('feeds', 'family', { feeds: is })}
      />
      <Kept of="feeds" />
      <section>
        <h3>{words.below}</h3>
        <div class="places">
          <span class="pill">{words.feeds}</span>
          {[0, 1].map((nth) => (
            <div key={nth} data-kind={places[nth]}>
              <OneOf name={words.nth[nth]!} value={places[nth]!} options={options} onPick={(kind) => place(nth, kind)}>{nameOf(places[nth]!)}</OneOf>
            </div>
          ))}
        </div>
        <Kept of="tiles" />
      </section>
      <section>
        <h3>{words.all}</h3>
        <div class="kinds">
          {all.map(({ kinds, icon, name }) => (
            <label key={name}>
              <input type="checkbox" role="switch" checked={isOn(kinds)} onChange={(e) => turn(kinds, e.currentTarget.checked)} /><Icon name={icon} size={26} />{name}
            </label>
          ))}
          {items.value.map(({ id, name }) => <button key={id} onClick={() => open(`settings/own/${id}`)}><Icon name="own" size={26} />{name}</button>)}
          {items.value.length < 6 && <button class="add-own" onClick={() => open('settings/own')}><Icon name="plus" size={26} />{words.own}</button>}
        </div>
        <Kept of="off" />
      </section>
    </Sheet>
  )
}
