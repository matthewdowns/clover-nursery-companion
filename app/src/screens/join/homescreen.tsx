// On an iPhone, Clover is best kept on the Home Screen. Only a person can put it there, so this shows them what to tap.
import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { address, clover } from '../../state.ts'
import { Mark } from '../../ui/flowers.tsx'
import { Icon } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { appName, apples, itsThere, later, onlyPictures, openThere, putHome, stayHere, tapThese } from '../../words/join.ts'
import { Ask } from './ask.tsx'
import type { Step } from './me.tsx'
import { safariOf } from './rules.ts'

export const safari = () => safariOf(navigator.userAgent, !!(navigator as { standalone?: boolean }).standalone)

const Line = ({ d, width = 1.8 }: { d: string; width?: number }) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={width} stroke-linecap="round" stroke-linejoin="round"><path d={d} /></svg>
const share = <Line d="M12 14.5V2.8M8 6.6l4-4 4 4M8.4 9.8H7a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7.2a2 2 0 0 0-2-2h-1.4" />
const add = <Line d="M7.5 3.5h9a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-9a4 4 0 0 1-4-4v-9a4 4 0 0 1 4-4ZM12 8.2v7.6M8.2 12h7.6" />
const menu = <Line d="M5 7.5h14M5 12h14M5 16.5h8" />
const more = <Line d="M5.5 12h.01M12 12h.01M18.5 12h.01" width={3.4} />
const again = <Line d="M18.4 8.2A7.4 7.4 0 1 0 19.4 12M18.8 4v4.4h-4.4" />

// Where Safari keeps "Share": in the menu left of the address since iOS 27, behind the dots in 26, and in its bar before
const Bar = ({ version }: { version: number }) => version < 26
  ? <><Icon name="earlier" /><Icon name="later" /><b>{share}</b><Icon name="book" /><Icon name="days" /></>
  : <>{version > 26 ? <b>{menu}</b> : menu}<span>{address}</span>{version > 26 ? again : <b>{more}</b>}</>
const Item = ({ children, name }: { children: ComponentChildren; name: string }) => <><span>{name}</span><b>{children}</b></>

export function HomeScreen({ done, go }: Step & { go: (step: 'there') => void }) {
  const [tapped, setTapped] = useState(false)
  const version = safari() ?? 27
  return (
    <Ask title={putHome} answers={<div class="pick"><button class="main" onClick={() => go('there')}>{itsThere}</button><button class="main" onClick={done}>{later}</button></div>}>
      <div class="body">
        <p class="aside" role="status">{tapped ? onlyPictures : tapThese}</p>
        <ol class="apple" onClick={() => setTapped(true)}>
          <li class="key bar"><Bar version={version} /></li>
          {version > 25 && <li class="key"><Item name={apples.share}>{share}</Item></li>}
          <li class="key"><Item name={apples.add}>{add}</Item></li>
          <li class="placed"><Mark />{appName}</li>
        </ol>
      </div>
    </Ask>
  )
}

// The app on the Home Screen may ask to join like any other phone. Then this page can let it in.
export function There({ done }: Step) {
  useEffect(() => clover.onEvent((event) => { if (event === 'access') open('join') }), [])
  return (
    <Ask title={openThere} answers={<button class="main" onClick={done}>{stayHere}</button>}>
      <div class="body apple"><p class="placed"><Mark />{appName}</p></div>
    </Ask>
  )
}
