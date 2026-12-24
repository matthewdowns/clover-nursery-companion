// Clover's Wi-Fi: the network it's on, the ones it can see, and joining another. Clover does the joining, and goes
// back to the old network by itself if that fails.
import { signal } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import type { Settings, WifiNetworks } from '../../core/index.ts'
import { clover, local, now } from '../../state.ts'
import { Choice, Row } from '../../ui/kit.tsx'
import { open, shut, swap } from '../../ui/route.ts'
import {
  canSee, cloverWords, illSay, isOn, isTrying, maybeThere, notJoined, putOn, signalSay, strength, unbroken, wifiWords,
} from '../../words/clover.ts'
import { sentences } from '../../words/entries.ts'
import { useAsked } from './asked.ts'
import { Box, Waves } from './box.tsx'
import { HoldButton } from './button.tsx'
import { waves } from './health.ts'
import { Telling } from './telling.tsx'

type Near = WifiNetworks['networks'][number]
const picked = signal<Near | undefined>(undefined) // Without one, its name is typed.
// One that isn't plain text is most likely from a router that writes its accents the old way.
const nameOf = ({ ssid, bytes }: { ssid: string; bytes?: string | undefined }) => (bytes ? atob(bytes) : ssid)
const patience = 40_000 // Milliseconds without an answer, before Clover may be on a network where this phone isn't

export const Network = ({ id }: { id: string }) => (id === 'networks' ? <Networks /> : id === 'join' ? <Join /> : id === 'button' ? <HoldButton /> : <Now />)

const Wall = ({ lit, seeking = false }: { lit: number; seeking?: boolean }) => (
  <div class={`clover-wall ${seeking ? 'seeking' : ''}`}><Box view="-60 -34 120 134" waves={lit} glow={lit ? 'fine' : 'off'} /></div>
)

function Now() {
  const { said } = useAsked(clover.api.wifi, 2000)
  const { link, heardAt, settings } = clover.state.value
  const [band, setBand] = useState<Settings['wifiBand']>()
  const { network, try: last } = said ?? {}
  const going = last?.result === 'joining'
  const { say, more } = link === 'away' ? illSay('away', { health: undefined, heardAt, now: now.value, local: local.value })
    : !said ? { say: wifiWords.title, more: '' }
    : going ? { say: isTrying(last.ssid), more: wifiWords.trying }
    : network ? { say: isOn(nameOf(network)), more: signalSay(network.signal) } : { say: wifiWords.nowhere, more: '' }
  const [name, to] = link === 'away' ? [wifiWords.router, 'wifi/button'] : [wifiWords.change, 'wifi/networks']
  return (
    <Telling say={say} more={more} foot={<button class="wide chief" disabled={going} onClick={() => open(to)}>{name}</button>}>
      <Wall lit={link === 'away' || going ? 0 : waves(network?.signal ?? null)} seeking={going} />
      {settings && link !== 'away' && (
        <Choice
          title={wifiWords.bands} value={band ?? settings.wifiBand}
          options={(['auto', '2.4', '5'] as const).map((value) => ({ value, name: wifiWords.band[value] }))}
          onChange={(wifiBand) => {
            setBand(wifiBand)
            clover.api.setSettings({ wifiBand }).catch(() => setBand(undefined))
          }}
        />
      )}
      {settings && link !== 'away' && <p class="tells">{wifiWords.bandsWhy}</p>}
      {link !== 'away' && network && !going && <p class="tells">{unbroken(wifiWords.heard)}</p>}
      {link !== 'away' && <div class="rows"><Row name={wifiWords.gone} note={wifiWords.goneNote} onClick={() => open('wifi/button')} /></div>}
    </Telling>
  )
}

function Networks() {
  const [looking, setLooking] = useState(true)
  const { said } = useAsked(clover.api.networks, looking ? 1000 : undefined)
  const { said: is } = useAsked(clover.api.wifi, 60_000)
  useEffect(() => { if (said && !said.scanning) setLooking(false) }, [said])
  const all = said?.networks ?? []
  const pick = (one?: Near) => {
    picked.value = one
    swap('wifi/join')
  }
  return (
    <Telling
      say={all.length ? canSee(all.length) : looking ? wifiWords.looking : wifiWords.nothing}
      foot={<button class="wide" disabled={looking} onClick={() => setLooking(true)}>{looking && all.length ? wifiWords.looking : wifiWords.again}</button>}
    >
      {looking && !all.length && <Wall lit={0} seeking />}
      <div class="rows" aria-busy={looking}>
        {all.map((one) => {
          const here = is?.network?.connected && is.network.ssid === one.ssid && is.network.bytes === one.bytes
          const note = here ? wifiWords.here : one.open ? wifiWords.open : ''
          return (
            <Row
              key={one.bytes ?? one.ssid} name={nameOf(one)} note={note} onClick={here ? undefined : () => pick(one)}
              value={<><svg class="waves" viewBox="-34 -27 68 29" aria-hidden="true"><Waves lit={waves(one.signal)} /></svg><span class="unseen">{strength(one.signal)}</span></>}
            />
          )
        })}
        <Row name={wifiWords.other} onClick={() => pick()} />
      </div>
    </Telling>
  )
}

function Join() {
  const one = picked.value
  const [typed, setTyped] = useState('')
  const [password, setPassword] = useState('')
  const [hidden, setHidden] = useState(false)
  const [asked, setAsked] = useState<number>() // When Clover was told. What it said before that is about another try.
  const [wrong, setWrong] = useState('')
  const { said: before } = useAsked(clover.api.wifi, 60_000)
  const { said, at = 0 } = useAsked(clover.api.wifi, asked ? 1000 : undefined)
  const ssid = one ? nameOf(one) : typed
  const was = before?.network ? nameOf(before.network) : undefined
  const result = asked && at > asked ? said?.try?.result : undefined
  const going = !!asked && (!result || result === 'joining')
  void now.value // It passes, also while nothing is heard.

  const tell = async () => {
    const bytes = new TextEncoder().encode(password).length
    if (password && (bytes < 8 || bytes > 63)) return setWrong(wifiWords.length)
    setWrong('')
    setAsked(performance.now())
    try {
      await clover.api.joinNetwork({ ...(one?.bytes ? { bytes: one.bytes } : { ssid }), ...(password ? { password } : {}) })
      setAsked(performance.now())
    } catch {
      setAsked(undefined)
      setWrong(cloverWords.deaf)
    }
  }
  const { say, more } = !asked ? { say: one ? putOn(ssid) : wifiWords.other, more: wrong }
    : result === 'joined' ? { say: isOn(ssid), more: signalSay(said?.network?.signal ?? null) }
    : going ? (performance.now() - Math.max(asked, at) > patience ? maybeThere(ssid, was) : { say: isTrying(ssid), more: wifiWords.trying })
    : notJoined(result as Exclude<typeof result, 'joining' | 'joined' | undefined>, ssid, was, clover.state.value.settings?.wifiBand)
  const over = result === 'joined'
  return (
    <Telling
      say={say} more={more}
      foot={over ? <button class="wide chief" onClick={shut}>{wifiWords.done}</button>
        : !going && <button class="wide chief" disabled={!ssid || (!!one && !one.open && !password)} onClick={() => void tell()}>{asked ? wifiWords.retry : wifiWords.join}</button>}
    >
      {going || over ? <Wall lit={over ? waves(said?.network?.signal ?? null) : 0} seeking={going} /> : (
        <>
          {!one && <Exact name={wifiWords.name} value={typed} onType={setTyped} />}
          {!one?.open && <Exact name={wifiWords.password} value={password} onType={setPassword} hidden={hidden} first={!!one} />}
          {!one?.open && <label class="hides"><input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.currentTarget.checked)} />{wifiWords.hide}</label>}
        </>
      )}
      {!going && <p class="tells">{unbroken(sentences(wifiWords.phonesToo, !!one?.open && wifiWords.anyone))}</p>}
    </Telling>
  )
}

// Exactly as it's typed, so the phone doesn't correct it, begin it with a capital, or offer to keep it.
const Exact = ({ name, value, onType, hidden = false, first = false }: { name: string; value: string; onType: (words: string) => void; hidden?: boolean; first?: boolean }) => (
  <label class="field exact">
    <span>{name}</span>
    <input
      type={(hidden ? 'password' : 'text') as 'text'} value={value} onInput={(e) => onType(e.currentTarget.value)} autofocus={first}
      autoComplete="off" autoCapitalize="none" autoCorrect="off" spellcheck={false} enterKeyHint="done" maxLength={63}
    />
  </label>
)
