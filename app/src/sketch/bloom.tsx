// SKETCH: Bloom with two children
import { useLayoutEffect } from 'preact/hooks'
import { during, lastOf } from '../day/log.ts'
import { byDay, byDusk, byNight, leaf, turn } from '../look/bloom.ts'
import { fade } from '../look/ink.ts'
import { hours, line, lookAt, night, say, shapeOf, time as light } from '../state.ts'
import { Room } from '../screens/today/corners.tsx'
import { beside, bloom } from '../screens/today/bloom.tsx'
import { LookBack, useTodayPicture } from '../screens/today/picture.tsx'
import { Slot } from '../screens/today/slot.tsx'
import { Fit, OneDock, Trays } from './docks.tsx'
import { idea, lead, ones, others, type One } from './ones.ts'

// The other flower: only its last petal, where the hour hand was, and how long ago that is
let bud = { x: 0, y: 0, r: 0 }
function drawBud(ctx: CanvasRenderingContext2D, one: One) {
  const c = night.value ? byNight : light.value === 'day' ? byDay : byDusk
  const { log, now } = one.here
  const feed = during(log.feeds, now) ?? lastOf(log.feeds, now)
  const px = ctx.getTransform().a
  const k = bud.r / 107
  ctx.save()
  ctx.translate(bud.x, bud.y)
  ctx.scale(k, k)
  if (feed && now - feed.at < 11.8 * 3600) {
    ctx.save()
    ctx.rotate(turn(line.value.hours(feed.at)) + Math.PI / 2)
    const tone = ctx.createRadialGradient(0, 0, 0, 0, 0, 160)
    tone.addColorStop(0.62, c.last[0])
    tone.addColorStop(1, c.last[1])
    ctx.fillStyle = tone
    ctx.shadowColor = fade(c.glow, one.news.running ? 0.95 : 0.4)
    ctx.shadowBlur = (one.news.running ? 34 : 14) * px * 0.5
    ctx.fill(leaf(shapeOf(feed.by)))
    ctx.restore()
  }
  const disc = (r: number, fill: string | CanvasGradient) => { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill() }
  ctx.shadowColor = c.cast
  ctx.shadowBlur = 12 * px * 0.6
  ctx.shadowOffsetY = 3 * px * 0.6
  const face = ctx.createRadialGradient(-26, -54, 0, -26, -54, 195)
  face.addColorStop(0, c.face[0])
  face.addColorStop(1, c.face[1])
  disc(107, face)
  ctx.shadowColor = 'transparent'
  ctx.lineWidth = 5
  ctx.strokeStyle = one.news.asleep ? c.sleep : c.track
  ctx.beginPath(); ctx.arc(0, 0, 101, 0, Math.PI * 2); ctx.stroke()
  ctx.restore()
  void hours.value
}

function twoFlowers() {
  beside.place = (dial, w, floor) => {
    const r = Math.max(43, Math.min(48, w * 0.122))
    bud = { x: w - r * 1.52, y: floor - r - 6, r }
    const size = Math.min(1, w / 390, (floor - dial.top - 4) / 366) * 0.92
    return { x: Math.max(165 * size + 8, w * 0.42), y: dial.top + 4 + 175 * size, size }
  }
  beside.draw = (ctx, page) => {
    for (const one of others.value) drawBud(ctx, one)
    const words = page.querySelector<HTMLElement>('.two-bud')
    if (!words) return
    Object.assign(words.style, { left: `${bud.x}px`, top: `${bud.y}px` })
    words.style.setProperty('--r', `${bud.r}px`)
  }
}
twoFlowers()
if (idea !== 1) Object.assign(beside, { place: undefined, draw: undefined })

const Bud = ({ one: { number, name, news } }: { one: One }) => (
  <button class={`two-bud ${news.running ? 'lit' : ''}`} onClick={() => lookAt(number)}>
    <b class="name" style={{ '--letters': name.length }}>{name}</b>
    <b class="time">{news.brief || '–'}</b>
    <span>{news.running ? 'feeding' : news.brief ? 'ago' : ''}</span>
  </button>
)

// Both in the heart of the flower. The petals belong to the bright one.
const Heart = () => (
  <div class="heart">
    {ones.value.map(({ number, name, news, inView }) => (
      <button key={number} class={inView ? 'inview' : 'beyond'} onClick={() => lookAt(number)}>
        <Fit words={`${name} ${news.does}`}><b>{name}</b> {news.does}</Fit>
        <span class="big">{news.brief.split(' ').map((one) => (/\d/.test(one) ? <b>{one}</b> : <i>{one}</i>))}{!news.running && <i>ago</i>}</span>
      </button>
    ))}
  </div>
)

export function BloomTwo() {
  const canvas = useTodayPicture(bloom)
  const s = say.value
  const { name, rest } = lead.value
  useLayoutEffect(() => { dispatchEvent(new Event('resize')) }, [])
  return (
    <section class="page today two" data-idea={idea}>
      <canvas ref={canvas} aria-hidden="true" />
      <div class="picture">
        <LookBack hours={(dx) => -dx / 40} near={() => undefined} />
        <header><span /><Room /></header>
        <div class={`words ${s.pieces.length ? '' : 'ready'}`}>
          {idea === 2 ? <Heart /> : (
            <>
              <h1>
                <span class="lead" style={{ '--letters': name.length + rest.length }}><b>{name}</b>{rest}</span>{' '}
                {s.pieces.length ? <span class={s.time ? 'big time' : 'big'}>{s.pieces.map((one) => <span key={one.unit}><b>{one.n}</b> {one.unit} </span>)}</span> : <span class="big">{s.big}</span>}
              </h1>
              {s.pieces.length > 0 && <p class="detail">{s.time ? '' : s.ago ? 'ago' : s.more.split(',')[0]}</p>}
              {s.more && <p class="more">{s.more}</p>}
            </>
          )}
        </div>
        {idea === 1 && others.value.map((one) => <Bud key={one.number} one={one} />)}
      </div>
      <Slot />
      {idea === 3 ? <Trays /> : <OneDock line={false} />}
    </section>
  )
}
