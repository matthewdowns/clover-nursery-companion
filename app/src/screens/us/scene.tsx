// A place where something happens between you: large words, your flowers, and what to do. Each look has its own.
import type { ComponentChildren } from 'preact'
import type { Person } from '../../core/index.ts'
import { look } from '../../state.ts'
import { Icon, type IconName } from '../../ui/icons.tsx'
import { Blossom } from './flowers.tsx'
import { Bloom, Hills } from './home.tsx'

// Everyone who stands in it, from left to right. A child is a light among the flowers.
export type Cell = { go?: () => void } & ({ who: Person; to?: boolean; small?: string } | { child: string })
const Words = ({ name, small }: Act) => <span class="text"><b>{name}</b>{small && <small>{small}</small>}</span>
const wide = (one: Cell) => ('child' in one ? 1 : 1.7)
// How many letters its longest word has. Long ones are written smaller.
export const longest = (name: string) => Math.max(...name.split(/[\s-]/).map((word) => word.length))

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
  if (look.value === 'blocks') {
    const theirs = cells.filter((one) => 'who' in one && one.to)
    const all = theirs.length ? theirs : cells.filter((one) => 'who' in one).slice(-1)
    return (
      <section class={`block them ${lit ? 'lit' : ''}`} inert={covered} data-flower={all.flatMap((one) => ('who' in one ? one.who.colour : []))[0]}>
        {words}
        <div class="family" aria-hidden="true">{all.map(flower)}</div>
        {tools}
        {acts.length > 0 && (
          <div class="buttons">
            {acts.map((act, i) => (
              <button key={i && act.name} class={i ? '' : 'main'} onClick={(e) => act.go(e.currentTarget)}>{(!i || act.small) && <Icon name={act.icon} size={26} />}{act.small ? <Words {...act} /> : act.name}</button>
            ))}
          </div>
        )}
      </section>
    )
  }
  // One parent stands in the middle, with the child close by.
  const side = names && cells.length > 1 && cells.filter((one) => 'who' in one).length === 1 ? 0.5 : 0
  const across = sum + 2 * side
  let left = side
  const lights = cells.flatMap((one) => {
    const middle = (left + wide(one) / 2) / across
    left += wide(one)
    return 'child' in one ? [middle] : []
  })
  const Back = look.value === 'bloom' ? Bloom : Hills
  const row = (of: (one: Cell) => ComponentChildren) => cells.map((one, i) => {
    const [kind, name] = 'child' in one ? ['child', one.child] : ['parent', one.who.name]
    return <span key={i} class={kind} style={{ flexBasis: `${(100 * wide(one)) / across}%`, '--n': longest(name) }}>{of(one)}</span>
  })
  const [main, ...rest] = acts
  return (
    <>
      <div class="home" inert={covered}>
        {words}
        <Back key={lights.join()} lights={lights}><div class="family" aria-hidden="true">{row((one) => ('child' in one ? <i /> : flower(one)))}</div></Back>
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
