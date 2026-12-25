// A place where something happens between you: large words, your flowers on paper, and what to do
import type { ComponentChildren } from 'preact'
import type { Person } from '../../core/index.ts'
import { drawRoom } from '../../look/bloom.ts'
import { hours, night, time } from '../../state.ts'
import { Icon, type IconName } from '../../ui/icons.tsx'
import { usePicture } from '../../ui/picture.ts'
import { Blossom } from './flowers.tsx'

// Everyone who stands in it, from left to right. A child is a light among the flowers.
export type Cell = { go?: () => void } & ({ who: Person; to?: boolean; small?: string } | { child: string })
const Words = ({ name, small }: Act) => <span class="text"><b>{name}</b>{small && <small>{small}</small>}</span>
const wide = (one: Cell) => ('child' in one ? 1 : 1.7)
// How many letters its longest word has. Long ones are written smaller.
const longest = (name: string) => Math.max(...name.split(/[\s-]/).map((word) => word.length))

export interface Act {
  name: string
  small?: string // What comes of it. Then it has a row of its own.
  icon: IconName
  go: (button: Element) => void
}

interface Props {
  cells: readonly Cell[]
  lit?: boolean // The flowers that a heart went to glow.
  closed?: boolean // They haven't opened yet, like a letter that waits.
  covered?: boolean // Something lies over all of it.
  names?: boolean
  words: ComponentChildren
  tools?: ComponentChildren // What there is to choose before the first act
  acts?: readonly Act[] | undefined // The first one is the main one.
}

export function Scene({ cells, lit = false, closed = false, covered = false, names = false, words, tools, acts = [] }: Props) {
  const sum = cells.reduce((n, one) => n + wide(one), 0)
  const flower = (one: Cell) => 'who' in one && <Blossom key={one.who.number} of={one.who} to={!!one.to} lit={!!one.to && lit} closed={closed} />
  // One parent stands in the middle, with the child close by.
  const side = names && cells.length > 1 && cells.filter((one) => 'who' in one).length === 1 ? 0.5 : 0
  const across = sum + 2 * side
  const row = (of: (one: Cell) => ComponentChildren) => cells.map((one, i) => {
    const [kind, name] = 'child' in one ? ['child', one.child] : ['parent', one.who.name]
    return <span key={i} class={kind} style={{ flexBasis: `${(100 * wide(one)) / across}%`, '--n': longest(name) }}>{of(one)}</span>
  })
  const [main, ...rest] = acts
  const paper = usePicture(() => (ctx, w, h) => {
    drawRoom(ctx, { w, h: h + 40, top: 12, dock: h, at: hours.value, dusk: time.value === 'day' ? 0 : 1, night: night.value ? 1 : 0 })
    return false
  }, { watch: () => hours.value })
  return (
    <>
      <div class="home" inert={covered}>
        {words}
        <canvas ref={paper} aria-hidden="true" />
        <div class="family" aria-hidden="true">{row((one) => ('child' in one ? <i /> : flower(one)))}</div>
        {names && <div class="names">{row((one) => <button onClick={one.go}>{'child' in one ? one.child : <>{one.who.name}{one.small && <small>{one.small}</small>}</>}</button>)}</div>}
      </div>
      {main && (
        <div class="dock" inert={covered}>
          {tools}
          <div class="feed">
            <button class="main" onClick={(e) => main.go(e.currentTarget)}>
              <span class="disc" aria-hidden="true"><Icon name={main.icon} size={28} /></span><Words {...main} />
            </button>
            {rest.map(({ name, small, icon, go }) => !small && <button class="side" key={name} onClick={(e) => go(e.currentTarget)}><Icon name={icon} />{name}</button>)}
          </div>
          {rest.map((act) => act.small && <button class="second" key={act.name} onClick={(e) => act.go(e.currentTarget)}><Icon name={act.icon} /><Words {...act} /></button>)}
        </div>
      )}
    </>
  )
}
