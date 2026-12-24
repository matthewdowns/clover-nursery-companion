// With more than one child: a shelf for each, with every button for them. Whatever somebody taps there is about that
// child, whoever is in the picture, and the shelves never trade places. An older one stands on a line.
import { batch, computed } from '@preact/signals'
import type { Child } from '../../core/index.ts'
import { forThem, markOf, numberInView, onLines, shelved, shelves, turnTo, twoRows } from '../../children.ts'
import { ofUsAll } from '../../day/log.ts'
import { family, hereOf, local, logFor, lookAt, noFeeds, now } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { Icon } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { nameFor } from '../../words/children.ts'
import { fedLine, feedKey, isAgo, keyInFull, keyName, lately, latelyInFull, onLine, showInPicture } from '../../words/shelf.ts'
import { feedToTell, keys, type Here } from '../../words/today.ts'
import { Over } from './corners.tsx'
import { type Below, below, belowOf, FeedButtons, feedsOf, press, Sign } from './dock.tsx'

// "Green hat", where there's room for all of it
export const Hat = ({ mark }: { mark: string | undefined }) => (mark ? <span class="hat"><i /><span>{mark}</span></span> : null)

// The whole of it turns the picture to them. For whoever is there already, each fact opens its entry instead.
function Head({ one, inView, here, rows }: { one: Child; inView: boolean; here: Here; rows: readonly Below[] }) {
  const known = rows.filter(({ tile }) => tile.words)
  const fed = noFeeds.value ? '' : fedLine(here)
  return (
    <div class="byname">
      <button class="turn" aria-pressed={inView} aria-label={[nameFor(one), ...(fed ? [fed] : []), ...known.map(({ tile }) => latelyInFull(tile))].join(', ')} onClick={() => turnTo(one.number)} />
      <h2>{nameFor(one)}</h2>
      <p class="fed">{fed && <span><span aria-hidden="true">{fed.replace(/( started .*) ago$/, '$1')}{/ started .* ago$/.test(fed) && <span class="after"> ago</span>}</span>{inView && <Over of={feedToTell(here)} />}</span>}<Hat mark={markOf(one.number)} /></p>
      <p>
        {known.map(({ kind, tile, of }, i) => (
          <span key={kind}><span aria-hidden="true">{lately(tile)}{isAgo(tile) && <span class="after"> ago</span>}{i < known.length - 1 && ','}</span>{inView && <Over of={of} />}{' '}</span>
        ))}
      </p>
      {!inView && <span class="show" aria-hidden="true">{showInPicture}</span>}
    </div>
  )
}

function Shelf({ one }: { one: Child }) {
  const { number } = one
  const name = nameFor(one)
  const here = hereOf(number)
  const feeds = feedsOf(here, number)
  const { main, running } = feeds
  const key = feedKey(name, feeds, here)
  const rows = belowOf(here).filter(({ kind }) => !ofUsAll.has(kind))
  return (
    <section class={`shelf ${running ? 'lit' : ''}`} aria-label={name}>
      <Head one={one} inView={number === numberInView.value} here={here} rows={rows} />
      {twoRows.value && !noFeeds.value && <FeedButtons of={{ ...feeds, main: { ...main, ...(key.small && { small: key.small }) } }} whose={{ number, name }} />}
      <div class="pair">
        {!twoRows.value && !noFeeds.value && (
          <button class="eat" aria-label={key.before + key.name + key.after + (key.small && `, ${key.small}`)} onClick={forThem(number, () => press(main.act, true))}>
            <span class="disc" aria-hidden="true"><Sign act={main.act} /></span>
            <span class="does"><b>{key.name}</b> <small>{key.small}</small></span>
          </button>
        )}
        {rows.flatMap(({ kind, tile, buttons }) => buttons.map(({ act, icon, press }) => (
          <button key={kind + act} class={icon && `nod ${act === 'awake' ? 'woke' : kind === 'sleep' ? '' : 'odd'}`} aria-label={keyInFull(name, act, tile.name)} onClick={forThem(number, press)}>
            {icon ? <><Icon name={icon} size={20} /><span>{keyName(act, tile.name)}</span></> : keyName(act, tile.name)}
          </button>
        )))}
      </div>
    </section>
  )
}

// Everything there is to write down about an older one, or about somebody who isn't there yet, is one tap further.
const Line = ({ one }: { one: Child }) => (
  <button
    class="older" aria-haspopup="dialog"
    onClick={() => {
      if (!one.born) return open(`born/${one.number}`)
      // In one go, because Today without a sheet goes right back to whoever has a shelf.
      batch(() => {
        lookAt(one.number, false)
        open('more')
      })
    }}
  >
    <span><b>{nameFor(one)}</b> {onLine(one, logFor(one.number), now.value, local.value, family.value.paused)}</span><Icon name="later" size={20} />
  </button>
)
// And so is something the family chose to have here that's nobody's in particular, such as pumping
const Ours = ({ one: { tile, buttons: [button] } }: { one: Below }) => (
  <button class="older" onClick={button!.press}>
    <span><b>{tile.name}</b> {tile.words}</span> <Icon name={button!.icon!} size={20} /><b>{keys[button!.act]}</b>
  </button>
)
export const ours = computed(() => (shelved.value ? below.value.filter(({ kind }) => ofUsAll.has(kind)) : []))
export const Lines = () => <>{onLines.value.map((one) => <Line key={one.id} one={one} />)}{ours.value.map((one) => <Ours key={one.kind} one={one} />)}</>

// With a longer name, how long ago the feed was goes below it. In larger text, that's more than a small phone has room for.
const high = () => choices.value.text === 'larger' && shelves.value.some((one) => nameFor(one).length > 9)
export const Shelves = () => (
  <div class={`dock shelves ${twoRows.value ? 'full' : high() ? 'high' : ''}`}>
    <Lines />
    {shelves.value.map((one) => <Shelf key={one.id} one={one} />)}
  </div>
)
