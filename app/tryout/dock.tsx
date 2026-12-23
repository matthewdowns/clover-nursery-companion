// The buttons, the receipt, the tabs and More. Hills and Bloom share all of it, and Blocks has its own buttons.
import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks'
import { Flower, Icon, type IconName } from './icons.tsx'
import { diaper, fallAsleep, feed, log, more, night, other, receipt, stopFeed, switchSide, tab, wakeUp, type Tab } from './state.ts'
import { ago, diaperSays, feedSays, long, note, receiptSays, roomSays, say, sleepSays } from './words.ts'

export function Dock() {
  const f = feedSays.value
  const s = sleepSays.value
  const rest = f.side === 'left' ? 'right' : 'left'
  return (
    <div class="dock">
      <div class={`feed ${f.running ? 'running' : ''}`}>
        <button class="main" onClick={() => (f.running ? stopFeed() : feed(f.side))}>
          <span class="disc" aria-hidden="true">{f.running ? <i /> : f.side === 'left' ? 'L' : 'R'}</span>
          <span class="text"><b>{f.running ? 'Stop' : `Feed, ${f.side} side`}</b><small>{f.small}</small></span>
        </button>
        {f.running
          ? <button class="side" onClick={switchSide}><Icon name="switch" />Switch</button>
          : <>
              <button class="side" onClick={() => feed(rest)}><span class="letter" aria-hidden="true">{rest === 'left' ? 'L' : 'R'}</span>{rest === 'left' ? 'Left' : 'Right'}</button>
              <button class="side" onClick={() => feed('bottle')}><Icon name="bottle" />Bottle</button>
            </>}
      </div>
      <div class="tiles">
        <section class="tile">
          <h2>Diaper <small>{ago(diaperSays.value.mins)}</small></h2>
          <div class="pair">
            <button onClick={() => diaper('wet')}>Wet</button>
            <button onClick={() => diaper('dirty')}>Dirty</button>
          </div>
        </section>
        <section class="tile">
          <h2>{s.asleep ? 'Asleep' : 'Awake'} <small>{long(s.mins)}</small></h2>
          <div class="pair">
            {s.asleep
              ? <button onClick={wakeUp}><Icon name="sun" size={20} />Woke up</button>
              : <button onClick={fallAsleep}><Icon name="moon" size={20} />Asleep now</button>}
          </div>
        </section>
      </div>
    </div>
  )
}

// One place that holds the note, and then what was just saved, with its quick fixes.
export function Slot({ children = <Note /> }: { children?: ComponentChildren }) {
  const box = useRef<HTMLDivElement>(null)
  const pressed = useRef(false)
  const one = receipt.value
  const key = one && `${one.made}${one.removed ? ' removed' : ''}`
  // Undo's own button goes away when it's pressed, so the one that takes its place gets the focus.
  useLayoutEffect(() => {
    if (pressed.current && !box.current!.contains(document.activeElement)) box.current!.querySelector<HTMLElement>('button:last-of-type')?.focus({ preventScroll: true })
    pressed.current = false
  }, [key])
  return (
    <div class="slot" ref={box} onClickCapture={() => { pressed.current = true }}>
      {one ? <Receipt key={key} /> : children}
    </div>
  )
}

function Receipt() {
  const one = receipt.value
  if (!one) return null
  void log.value
  const { title, small, fixes } = receiptSays(one)
  return (
    <div class="receipt">
      <Icon name={one.removed ? 'close' : 'check'} size={26} width={2.4} />
      <p><b>{title}</b><small>{small}</small></p>
      {fixes.map((fix) => <button key={fix.name} class={fix.label ? 'round' : undefined} aria-label={fix.label} onClick={fix.act}>{fix.name}</button>)}
    </div>
  )
}

function Note() {
  const s = say.value
  if (s.time) return <p class="line looking">{s.more}</p>
  if (night.value) return <p class="line">The room is {roomSays.value.degrees}° and fresh</p>
  return <p class="line"><Flower shape="pointed" size={22} /><span class="aside">{note.who}:</span> {note.says}</p>
}

const pages: { name: Tab; icon: IconName; label: string }[] = [
  { name: 'today', icon: 'today', label: 'Today' },
  { name: 'days', icon: 'days', label: 'Days' },
  { name: 'book', icon: 'book', label: 'Book' },
]

export const Tabs = () => (
  <nav class="tabs">
    {pages.map((one) => (
      <button key={one.name} aria-current={tab.value === one.name ? 'page' : undefined} onClick={() => (tab.value = one.name)}><Icon name={one.icon} />{one.label}</button>
    ))}
    <button aria-haspopup="dialog" onClick={() => (more.value = true)}><Icon name="plus" />More</button>
  </nav>
)

const kinds = ['Bath', 'Tummy time', 'Pump', 'Solids', 'Walk', 'A little heart']

export function More() {
  const sheet = useRef<HTMLDivElement>(null)
  const open = more.value
  useEffect(() => {
    // With three phones side by side, only the one that was tapped takes the focus.
    const from = document.activeElement
    if (!open || !(from instanceof HTMLElement) || from.closest('.phone') !== sheet.current?.closest('.phone')) return
    sheet.current!.querySelector('button')!.focus()
    return () => from.focus({ preventScroll: true })
  }, [open])
  if (!open) return null
  return (
    <div class="over" onClick={(e) => { if (e.target === e.currentTarget) more.value = false }} onKeyDown={(e) => { if (e.key === 'Escape') more.value = false }}>
      <div class="more" role="dialog" aria-modal="true" aria-label="More to log" ref={sheet}>
        <header><h2>Log something else</h2><button class="shut" aria-label="Close" onClick={() => (more.value = false)}><Icon name="close" /></button></header>
        <div class="kinds">{kinds.map((name) => <button key={name} onClick={() => other(name)}>{name}</button>)}</div>
        <p>Medicine, temperature, notes and photos open a small form first. They aren’t in this version.</p>
      </div>
    </div>
  )
}
