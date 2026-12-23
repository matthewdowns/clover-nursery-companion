// The things on the table, drawn small: the board, the cable, the lights and the browser's own list
import type { ComponentChildren } from 'preact'
import { petals } from '../../app/src/ui/icons.tsx'
import type { Kind } from './state.ts'
import { boardName, cancel, connect, wantsTo } from './words.ts'

const across = (count: number, step: number) => Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * step)

// The XIAO ESP32-C5 in millimeters, parts up and jack down. Its measures are those in hardware/v2/parts.py.
export const Board = ({ boot = false }: { boot?: boolean }) => (
  <svg class="board" viewBox={boot ? '-15.5 -4.5 31 29' : '-10.4 -1 20.8 24.6'} aria-hidden="true">
    <rect class="ink" x="-8.9" y="0" width="17.8" height="21" rx="1.7" />
    {[-7.62, 7.62].map((x) => across(7, 2.54).map((y) => <circle key={`${x} ${y}`} class="gold" cx={x} cy={10.5 + y} r=".82" />))}
    <rect class="can" x="-5.7" y="4.1" width="11.4" height="10.2" rx=".7" />
    <path class="faint" d="M-3.6 7.6h7.2M-3.6 9.2h7.2M-3.6 10.8h4.2" />
    <rect class="jack" x="-4.5" y="15.4" width="9" height="7.2" rx="1.5" />
    <path class="shade" d="M-2.9 21h5.8" />
    <circle class="gold" cx="0" cy="1.9" r="1.25" /><circle class="ink" cx="0" cy="1.9" r=".5" />
    {[-4.24, 4.24].map((x) => <g key={x}><rect class="can" x={x - 1.5} y=".6" width="3" height="2.4" rx=".5" /><circle class={boot && x < 0 ? 'hot' : 'shade-fill'} cx={x} cy="1.8" r=".72" /></g>)}
    {boot && <g class="here"><circle cx="-4.24" cy="1.8" r="2.7" /><path d="M-6.4 .1-9.6-2.3H-14.6" /></g>}
  </svg>
)

export const Lead = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path class="wire" d="M32 34v6c0 15 22 14 22 0V8" /><path class="wire" d="M32 34v6" />
    <rect class="can" x="24" y="6" width="16" height="13" rx="4" /><rect class="ink" x="20" y="17" width="24" height="21" rx="5" /><path class="shade" d="M29 12h6" />
  </svg>
)

export const Computer = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <rect class="ink" x="10" y="12" width="44" height="31" rx="4" /><rect class="can" x="13.5" y="15.5" width="37" height="24" rx="1.5" />
    <path class="ink" d="M4 47h56l-3.2 5.4a3 3 0 0 1-2.6 1.6H9.8a3 3 0 0 1-2.6-1.6Z" /><path class="shade" d="M27 50h10" />
  </svg>
)

// The browser's own list, as Chrome draws it. Only a picture: the words beside it say the same.
export const List = () => (
  <div class="chooser" aria-hidden="true">
    <p>{wantsTo(location.hostname)}</p>
    <ul><li>{boardName}</li><li /><li /></ul>
    <div><span>{connect}</span><span>{cancel}</span></div>
  </div>
)

// A NeoPixel Jewel: one LED in the middle and six around it. The kind with white has a yellow half in each window.
const Led = ({ white }: { white: boolean }) => (
  <>
    <rect class="can" x="-4.6" y="-4.6" width="9.2" height="9.2" rx=".8" />
    <circle class="window" r="3.5" />
    {white ? <path class="phosphor" d="M-2.47-2.47A3.5 3.5 0 0 0 2.47 2.47Z" /> : null}
    {(white ? [[1.3, -1.6], [2.1, -.3], [.4, -2.2]] : [[-1.1, -.9], [1.1, -.9], [0, 1.2]]).map(([x, y]) => <circle key={x} class="die" cx={x} cy={y} r=".5" />)}
  </>
)
const Jewel = ({ white }: { white: boolean }) => (
  <>
    <circle class="ink" r="22.5" />
    <g><Led white={white} /></g>
    {Array.from({ length: 6 }, (_, i) => <g key={i} transform={`rotate(${i * 60}) translate(0 -14.4) rotate(${-i * 60 + 30})`}><Led white={white} /></g>)}
  </>
)
const Unlit = () => (
  <g class="unlit" transform="scale(1.45)">{Array.from({ length: petals.round.count }, (_, i) => <path key={i} d={petals.round.d} transform={`rotate(${72 * i})`} />)}<circle r="3.2" /></g>
)
export const Lights = ({ kind }: { kind: Kind }) => (
  <svg class="lights" viewBox="-24 -24 48 48" aria-hidden="true">{kind === 'none' ? <Unlit /> : <Jewel white={kind === 'white'} />}</svg>
)

export const Paper = ({ children, dark = false, class: name = '' }: { children: ComponentChildren; dark?: boolean; class?: string }) => (
  <section class={`paper ${dark ? 'dark' : ''} ${name}`}>{children}</section>
)
