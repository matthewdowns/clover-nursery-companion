// SKETCH: Hills with two children
import { back, lookAt, say } from '../state.ts'
import { Room } from '../screens/today/corners.tsx'
import { LookBack, useTodayPicture } from '../screens/today/picture.tsx'
import { Slot } from '../screens/today/slot.tsx'
import { hills } from '../screens/today/hills.tsx'
import { hoursAcross } from '../look/hills.ts'
import { Fit, OneDock, Trays } from './docks.tsx'
import { idea, lead, ones } from './ones.ts'

// Both, in the largest letters there's room for. The land belongs to the bright one.
function Titles() {
  return (
    <div class="titles">
      {ones.value.map(({ number, name, news, inView }) => (
        <button key={number} class={inView ? 'inview' : 'beyond'} onClick={() => lookAt(number)}>
          <Fit words={`${name} ${news.does}`}><b>{name}</b> {news.does}</Fit>
          <span class="big">{news.brief || 'Nothing yet'}</span>
          <small>{[!news.running && news.brief && 'ago', news.how].filter(Boolean).join(', ')}</small>
        </button>
      ))}
    </div>
  )
}

export function HillsTwo() {
  const canvas = useTodayPicture(hills)
  const s = say.value
  const { name, rest } = lead.value
  const long = !s.pieces.length ? 'ready' : s.big.length > 13 ? 'longer' : s.big.length > 10 ? 'long' : ''
  return (
    <section class="page today two" data-idea={idea}>
      <canvas ref={canvas} aria-hidden="true" />
      <div class="picture">
        <LookBack hours={(dx) => hoursAcross(dx, canvas.current!.offsetWidth)} near={() => undefined} />
        {idea !== 2 && <header><Room /></header>}
        {idea === 2 && <Titles />}
        <div class={idea === 2 ? 'words unseen' : 'words'}>
          <h1><span class="lead"><b>{name}</b>{rest}</span> <span class={`big ${long}`} key={back.value ? 'back' : name}>{s.big}</span></h1>
          {s.more && <p class="detail">{s.more}</p>}
        </div>
      </div>
      {idea === 2 ? <div class="shared"><Slot /><Room /></div> : <Slot />}
      {idea === 3 ? <Trays /> : <OneDock line={idea === 1} />}
    </section>
  )
}
