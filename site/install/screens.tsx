// One screen for each place the page can be at. Each has one thing to say, and one button that stands out.
import type { ComponentChildren } from 'preact'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Lamp } from '../../app/src/ui/flowers.tsx'
import { drawn } from '../../app/src/ui/qr.ts'
import { printCard } from './card.ts'
import { Board, Computer, Lead, Lights, List, Paper } from './drawings.tsx'
import { ask, askOnce, find, goOn, install, join, leave, lightsLater, lit, log, otherLights, pick, pickLights, pickNetwork, seen, tellLights } from './flow.ts'
import { unplugged, version, view, written, type Found, type Kind, type Network, type Side, type View } from './state.ts'
import * as words from './words.ts'

const go = (next: View) => () => { view.value = next }

interface ScreenProps {
  lead?: string
  big: string
  why?: ComponentChildren
  children?: ComponentChildren // More words, under them
  doing?: ComponentChildren // What to press
  paper?: ComponentChildren
}

function Screen({ lead, big, why, children, doing, paper }: ScreenProps) {
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    heading.current!.focus({ preventScroll: true })
    scrollTo(0, 0)
  }, [])
  return (
    <>
      <section class="words">
        <h1 tabIndex={-1} ref={heading}>{lead && <span class="lead">{lead} </span>}<span class="big">{big}</span></h1>
        {why && <p class="why">{why}</p>}
        {children}
      </section>
      {paper}
      {doing && <div class="doing">{doing}</div>}
    </>
  )
}

interface PressProps { children: ComponentChildren; onClick: () => unknown }
const Main = ({ children, onClick }: PressProps) => <button type="button" class="main" onClick={() => void onClick()}>{children}</button>
const Other = ({ children, onClick }: PressProps) => <button type="button" class="other" onClick={() => void onClick()}>{children}</button>
const Quiet = ({ children, onClick }: PressProps) => <button type="button" class="quiet" onClick={() => void onClick()}>{children}</button>

// ---- The cable ----

const Hello = () => (
  <Screen
    big={words.hello} why={words.helloWhy}
    paper={
      <Paper class="needs">
        <ul>{([['board', <Board />], ['cable', <Lead />], ['computer', <Computer />]] as const).map(([name, picture]) => (
          <li key={name}>{picture}<p><b>{words.needs[name][0]}</b> {words.needs[name][1]}</p></li>
        ))}</ul>
      </Paper>
    }
    doing={<><p class="ask">{words.plugIn}</p><Main onClick={go({ at: 'list' })}>{words.pluggedIn}</Main></>}
  />
)

const Pick = () => (
  <Screen
    big={words.list} why={words.listWhy} paper={<List />}
    doing={<><Main onClick={find}>{words.openList}</Main><Quiet onClick={go({ at: 'help', why: 'list' })}>{words.notThere}</Quiet></>}
  />
)

const Details = () => log.length ? <details><summary>{words.details}</summary><pre tabIndex={0}>{log.join('\n')}</pre></details> : null

const Help = ({ why }: { why: 'list' | 'silent' | 'stopped' }) => (
  <Screen
    big={words.helps[why]} why={words.helpsWhy[why]}
    paper={
      <Paper class="tries">
        <ol>
          <li><p><b>{words.anotherCable[0]}</b> {words.anotherCable[1]}</p></li>
          <li><p><b>{words.straightIn[0]}</b> {words.straightIn[1]}</p></li>
          <li><p><b>{words.bootButton[0]}</b> {words.bootButton[1]}</p><figure><Board boot /><figcaption>{words.bootPlace}</figcaption></figure></li>
        </ol>
        {why !== 'list' && <Details />}
      </Paper>
    }
    doing={<Main onClick={find}>{why === 'list' ? words.lookAgain : words.tryAgain}</Main>}
  />
)

const Busy = () => (
  <Screen big={words.busy} why={words.busyWhy} doing={<Main onClick={find}>{words.tryAgain}</Main>}>
    {navigator.userAgent.includes('Linux') && <p class="why">{words.busyLinux}</p>}
  </Screen>
)
const Looking = () => <Screen big={words.looking} why={<span role="status">{words.lookingWhy}</span>} />
const Lost = () => <Screen big={words.lost} why={words.lostWhy} doing={<Main onClick={find}>{words.pluggedIn}</Main>} />
const Wrong = ({ chip, megabytes }: { chip: string; megabytes?: number | undefined }) => (
  <Screen
    big={megabytes === undefined ? words.wrongBoard : words.smallBoard} why={megabytes === undefined ? words.wrongBoardWhy(chip) : words.smallBoardWhy(megabytes)}
    doing={<Main onClick={go({ at: 'list' })}>{words.anotherBoard}</Main>}
  />
)

// ---- Clover ----

function OnIt({ found }: { found: Found }) {
  const freshOne = <Quiet onClick={go({ at: 'fresh', before: view.value })}>{words.startFresh}</Quiet>
  const [why, doing] = found.is === 'new' ? [words.foundWhy.new, <Main onClick={() => install('new')}>{words.putOn}</Main>]
    : found.is === 'clover' ? [words.foundWhy.clover(found.version, version.value), <><Main onClick={() => install('update')}>{words.updateIt}</Main>{freshOne}</>]
      : found.is === 'newer' ? [words.foundWhy.newer(found.version, version.value), <Main onClick={goOn}>{words.goOn}</Main>]
        : [words.foundWhy[found.is], <><Main onClick={found.is === 'damaged' ? goOn : leave}>{words.leaveIt}</Main>{freshOne}</>]
  return <Screen big={words.found[found.is]} why={why} doing={doing} />
}

const Fresh = ({ before }: { before: View }) => (
  <Screen big={words.fresh} why={words.freshWhy} doing={<><Main onClick={go(before)}>{words.keepAll}</Main><Other onClick={() => install('fresh')}>{words.eraseAll}</Other></>}>
    <ul class="loses">{words.freshLoses.map((one) => <li key={one}>{one}</li>)}</ul>
    <p class="why">{words.freshFirst}</p>
  </Screen>
)

function Writing({ update }: { update: boolean }) {
  const { part, left } = written.value
  useEffect(() => {
    const stay = (event: Event) => event.preventDefault()
    addEventListener('beforeunload', stay)
    return () => removeEventListener('beforeunload', stay)
  }, [])
  return (
    <Screen lead={update ? words.newVersion : words.movingIn} big={words.timeLeft(left, part)} why={words.leaveCable}>
      <div class="bar" role="progressbar" aria-label={update ? words.newVersion : words.movingIn} aria-valuenow={Math.floor(part * 100)} aria-valuetext={words.percent(part)}><i style={{ scale: `${part} 1` }} /></div>
    </Screen>
  )
}

const Waking = ({ replug }: { replug: boolean }) => (
  <Screen
    big={replug ? words.replug : words.waking} why={<span role="status">{replug ? words.replugWhy : words.wakingWhy}</span>}
    doing={replug && <Main onClick={find}>{words.pluggedIn}</Main>}
  />
)
const Back = () => <Screen big={words.wentBack} why={words.wentBackWhy} doing={<><Main onClick={goOn}>{words.goOn}</Main><Quiet onClick={() => install('update')}>{words.tryAgain}</Quiet></>} />
const Files = () => <Screen big={words.files} why={words.filesWhy} doing={<Main onClick={find}>{words.tryAgain}</Main>} />

// ---- Lights ----

function Kinds() {
  const [kind, setKind] = useState<Kind>()
  return (
    <Screen
      big={words.which} why={words.whichWhy}
      paper={
        <fieldset class="kinds">
          <legend>{words.which}</legend>
          {(['white', 'colors', 'none'] as const).map((one) => (
            <label key={one} class="paper"><input type="radio" name="kind" checked={kind === one} onChange={() => setKind(one)} /><Lights kind={one} /><span><b>{words.kinds[one][0]}</b> {words.kinds[one][1]}</span></label>
          ))}
        </fieldset>
      }
      doing={<>{kind && <Main onClick={() => tellLights(kind)}>{kind === 'none' ? words.kinds.none[0] : words.these}</Main>}<Quiet onClick={lightsLater}>{words.notYet}</Quiet></>}
    />
  )
}

const Wall = ({ side }: { side: Side }) => (
  <Paper dark class="wall">{(['left', 'right'] as const).map((one) => <div key={one} class="petals" data-lit={one === side}><Lamp shape={one === 'left' ? 'round' : 'pointed'} /></div>)}</Paper>
)

function Flower({ side, swapped }: { side: Side; swapped: boolean }) {
  useEffect(() => lit(side), [side])
  return (
    <Screen
      big={words.didIt(side)} why={`${swapped ? `${words.swapped} ` : ''}${words.didItWhy[side]}`} paper={<Wall side={side} />}
      doing={<><Main onClick={() => seen(side)}>{words.yes}</Main><Other onClick={go({ at: 'wires', side })}>{words.dark}</Other><Other onClick={() => otherLights(side)}>{words.different}</Other></>}
    />
  )
}

const Wires = ({ side }: { side: Side }) => (
  <Screen
    big={words.wires} why={words.wiresThen}
    paper={<Paper class="tries"><ol>{words.wiresWhy[side].map((one) => <li key={one}><p>{one}</p></li>)}</ol></Paper>}
    doing={<><Main onClick={find}>{words.pluggedIn}</Main><Quiet onClick={() => seen(undefined)}>{words.wiresSkip}</Quiet></>}
  />
)

// ---- Wi-Fi ----

function Networks({ missed }: { missed?: string }) {
  const [near, setNear] = useState<Network[]>([])
  const [looks, setLooks] = useState(true)
  const [round, setRound] = useState(0)
  useEffect(() => {
    let on = true
    void (async () => {
      setLooks(true)
      for (; on; await new Promise((done) => setTimeout(done, 1200))) {
        const now = await ask('wifi/networks')
        if (!on || !now) continue
        setNear(now.networks)
        if (now.scanning) continue
        setLooks(false)
        return
      }
    })()
    return () => { on = false }
  }, [round])
  const said = near.length ? words.nearby(near.length) : looks ? words.searching : words.noNetworks
  return (
    <Screen
      big={words.whichNetwork} why={missed === undefined ? words.whichNetworkWhy : words.missed(missed)}
      paper={
        <Paper class="networks">
          <p role="status">{said}</p>
          <ul>{near.map((one) => (
            <li key={one.bytes ?? one.ssid}><button type="button" onClick={() => pick(one)}><span>{one.ssid}</span> <small>{words.strength(one.signal!)}{one.open && `, ${words.open}`}</small></button></li>
          ))}</ul>
          <button type="button" class="row" onClick={() => pick(null)}>{words.unlisted}</button>
          {!looks && <button type="button" class="row" onClick={() => setRound(round + 1)}>{words.lookAgain}</button>}
        </Paper>
      }
    />
  )
}

const bytesIn = (text: string) => new TextEncoder().encode(text).length

function Password({ network, problem: came }: { network: Network | null; problem?: string }) {
  const [problem, setProblem] = useState(came)
  const [hidden, setHidden] = useState(false)
  const id = useId()
  const form = useRef<HTMLFormElement>(null)
  const field = (name: string) => form.current!.elements.namedItem(name) as HTMLInputElement | null
  useLayoutEffect(() => { if (!network?.open) (field('ssid') ?? field('password'))?.focus() }, [])
  const wrong = (name: string, say: string) => {
    setProblem(say)
    field(name)!.focus()
  }
  const send = (event: Event) => {
    event.preventDefault()
    const ssid = network ? network.ssid : field('ssid')!.value
    const password = field('password')?.value ?? ''
    if (!network && (!ssid || bytesIn(ssid) > 32)) return wrong('ssid', words.wrongName)
    const long = bytesIn(password)
    if (network && !network.open || password ? long < 8 || long > 63 : false) return wrong('password', words.wrongLength)
    void join(network, ssid, password)
  }
  const about = { 'aria-describedby': problem ? `${id}p` : undefined, autocomplete: 'off', autocapitalize: 'off', spellcheck: false, onInput: () => setProblem(undefined) } as const
  return (
    <Screen
      big={network ? network.ssid : words.yourNetwork}
      paper={
        <Paper class="typing">
          <form ref={form} onSubmit={send} noValidate aria-label={network?.ssid ?? words.yourNetwork}>
            <p class="problem" role="alert" id={`${id}p`}>{problem}</p>
            {!network && <label>{words.networkName}<input name="ssid" type="text" {...about} /></label>}
            {!network?.open && (
              <>
                <label>{words.password}<input name="password" type={(hidden ? 'password' : 'text') as 'text'} {...about} /></label>
                <label class="check"><input type="checkbox" checked={hidden} onChange={() => setHidden(!hidden)} /> {words.hide}</label>
              </>
            )}
            <button type="submit" class="main">{came ? words.tryAgain : words.joinIt}</button>
          </form>
          <button type="button" class="row" onClick={pickNetwork}>{words.another}</button>
        </Paper>
      }
    />
  )
}

const Joining = ({ ssid }: { ssid: string }) => <Screen big={words.joining} why={<span role="status">{words.joiningWhy(ssid)}</span>} />

// ---- Home ----

type Way = 'wait' | 'code' | 'in' | 'family'

function Home() {
  const [way, setWay] = useState<Way>('wait')
  const [link, setLink] = useState('')
  const [own, setOwn] = useState<{ hostname: string; hotspotName: string; hotspotPassword: string }>()
  const [ip, setIp] = useState('')
  const off = unplugged.value
  useEffect(() => {
    if (off) return
    let on = true
    void (async () => {
      const [device, wifi] = [await ask('device'), await ask('wifi')]
      if (!on) return
      setOwn(device?.network)
      setIp(wifi?.network?.address ?? '')
      for (let had = false; on; await new Promise((done) => setTimeout(done, 2000))) {
        const code = await askOnce('code')
        if (!on || !code || code.status === 503) continue
        if (code.status !== 200) return setWay(had ? 'in' : 'family') // Only a Clover that no phone is in gives one.
        had = true
        setWay('code')
        setLink(code.reply.link)
      }
    })()
    return () => { on = false }
  }, [off])
  const at = `http://${own?.hostname ?? 'clover'}.local`
  const why = off ? words.offCable : { wait: words.makingCode, code: words.scanIt, in: words.phoneIn, family: words.familyWhy }[way]
  return (
    <Screen
      big={words.home} why={<span role="status">{why}{off && way === 'code' && ` ${words.newCode}`}</span>}
      paper={!off && way !== 'wait' && (
        <Paper class="code">
          {way === 'code' && <Code link={link} label={words.codeFor(at)} />}
          <a class="main" href={way === 'code' ? link : at} target="_blank" rel="noopener">{way === 'code' ? words.orHere : words.openIt}</a>
          {ip && <p class="small">{words.address(at)} <b>http://{ip}</b></p>}
        </Paper>
      )}
      doing={!off && own && (
        <>
          <Other onClick={() => printCard(own)}>{words.print}</Other>
          <p class="small">{words.printWhy}</p>
          <div class="more"><Quiet onClick={pickLights}>{words.changeLights}</Quiet><Quiet onClick={pickNetwork}>{words.changeNetwork}</Quiet>{way === 'family' && <Quiet onClick={go({ at: 'fresh', before: view.value })}>{words.eraseAll}</Quiet>}</div>
        </>
      )}
    />
  )
}

function Code({ link, label }: { link: string; label: string }) {
  const { size, d } = drawn(link)
  return <svg class="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shape-rendering="crispEdges"><path d={d} /></svg>
}

// ---- Without Web Serial ----

function OtherBrowser() {
  const phone = /Android|iPhone|iPad|Mobile/.test(navigator.userAgent)
  const [done, setDone] = useState(false)
  const guide = document.querySelector<HTMLMetaElement>('meta[name=guide]')?.content
  return (
    <Screen
      big={phone ? words.onPhone : words.otherBrowser} why={phone ? words.onPhoneWhy : words.otherBrowserWhy}
      doing={<><Main onClick={async () => { await navigator.clipboard.writeText(location.href); setDone(true) }}><span role="status">{done ? words.copied : words.copyAddress}</span></Main>{guide && <a class="quiet" href={guide}>{words.guide}</a>}</>}
    >
      <p class="why">{words.byHand}</p>
    </Screen>
  )
}

export function Now() {
  const now = view.value
  if (!navigator.serial) return <OtherBrowser />
  switch (now.at) {
    case 'hello': return <Hello key={now.at} />
    case 'list': return <Pick key={now.at} />
    case 'help': return <Help key={now.at} why={now.why} />
    case 'busy': return <Busy key={now.at} />
    case 'files': return <Files key={now.at} />
    case 'looking': return <Looking key={now.at} />
    case 'wrong': return <Wrong key={now.at} chip={now.chip} megabytes={now.megabytes} />
    case 'lost': return <Lost key={now.at} />
    case 'found': return <OnIt key={now.at} found={now.found} />
    case 'fresh': return <Fresh key={now.at} before={now.before} />
    case 'writing': return <Writing key={now.at} update={now.update} />
    case 'waking': return <Waking key={`${now.at} ${now.replug}`} replug={now.replug} />
    case 'back': return <Back key={now.at} />
    case 'kinds': return <Kinds key={now.at} />
    case 'flower': return <Flower key={`${now.side} ${now.swapped}`} side={now.side} swapped={now.swapped} />
    case 'wires': return <Wires key={now.at} side={now.side} />
    case 'networks': return <Networks key={now.at} {...(now.missed !== undefined && { missed: now.missed })} />
    case 'password': return <Password key={now.at} network={now.network} {...(now.problem !== undefined && { problem: now.problem })} />
    case 'joining': return <Joining key={now.at} ssid={now.ssid} />
    case 'home': return <Home key={now.at} />
  }
}
