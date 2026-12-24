// What stands behind the questions: the look's own picture, before sunrise. Each answer leaves a light on the hills, as
// a feed does later, and the sun comes closer. In Bloom each opens a petal, and the flower comes up from behind the clay.
import { signal } from '@preact/signals'
import { drawBloom, reach, type Shape } from '../../look/bloom.ts'
import { Crowd, ease, Moves, still } from '../../look/canvas.ts'
import { lerp, rolling } from '../../look/day.ts'
import { drawHills } from '../../look/hills.ts'
import { look, night, time as light } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { usePicture, type Paint } from '../../ui/picture.ts'

export const answers = signal(0) // How many were given
export const most = signal(1)
export const waits = signal(false) // For the other phone. The last light breathes.
export const petal = signal<Shape>('round')
export const room = signal({ top: 0, words: 200, floor: 480 }) // Where the words begin and end, and where the answers begin

const apart = 1.2 // Hours between two answers
// The land of a day that nothing is known of yet. Today begins with the same one.
const calm = (turn = 0) => rolling(() => 0, [], [], -48, 48, turn)
const land = calm()
const past = [0, 1, 2, 3].map((i) => calm(i * 2.7 + 1.5))

const breath = (time: number) => (waits.value && !still() ? 0.5 - 0.5 * Math.cos((time / 1500) * Math.PI) : 0)
const given = () => Array.from({ length: answers.value }, (_, id) => ({ id }))
const between = () => room.value.floor - room.value.words

function hills(): Paint {
  const moves = new Moves()
  const lights = new Crowd<{ id: number }>(620)
  moves.go('rise', 0, 1, 1500, ease.out, 200)
  return (ctx, w, h, time) => {
    lights.see(given(), time)
    const at = moves.follow('at', answers.value, time, 1300)
    // The land and the moon sink away where the words need the room.
    const { words, floor } = between() > 130 ? room.value : { words: h + 200, floor: h + 200 }
    const base = moves.follow('base', floor - 46, time, 900) // The lights stand clear of the buttons.
    drawHills(ctx, {
      w, h, base, words: moves.follow('words', words, time, 500), under: base + 26, now: at * apart, at: at * apart,
      sky: lerp(4.7, 7.25, at / most.value), dot: 1, night: moves.follow('night', night.value ? 1 : 0, time, 900), red: choices.value.night === 'red',
      rise: moves.at('rise', time, 1), land, past, labels: 0, clock: () => '',
      lights: [...lights].map(({ item, k }) => ({ t: item.id * apart, open: ease.out(k(time)), last: item.id === answers.value - 1 ? 1 : 0, breath: breath(time) })),
    })
    return moves.busy(time) || lights.busy(time) || (waits.value && !still())
  }
}

// Its petals open from the top down, to the right and to the left in turn.
const hourOf = (id: number) => 12 + ((id % 2 ? 1 : -1) * Math.ceil(id / 2) * 12) / most.value

function bloom(): Paint {
  const moves = new Moves()
  const petals = new Crowd<{ id: number }>(680)
  moves.go('rise', 0, 1, 1300, ease.out, 150)
  return (ctx, w, h, time) => {
    petals.see(given(), time)
    const size = Math.min(1.05, w / 390)
    const floor = moves.follow('floor', room.value.floor, time, 500) - 8
    // Before the first answer it's a closed flower, in the middle of what's free. At night the page stays black.
    const shut = !answers.value && !waits.value
    const up = shut ? Math.min(between() / size / 2, 170) : Math.min(lerp(-34, 150, answers.value / most.value), between() / size - reach - 18)
    const scene = {
      w, h, top: room.value.top + Math.round(Math.min(w, 520) * 0.06), dock: floor, at: 12, knob: 0, dusk: moves.follow('dusk', light.value === 'day' ? 0 : 1, time, 900),
      night: moves.follow('night', night.value ? 1 : 0, time, 900), red: choices.value.night === 'red', bud: moves.follow('bud', shut ? 1 : 0, time, 1100), asleep: 0, sleeps: [], diapers: [], timeless: true,
    }
    drawBloom(ctx, { ...scene, x: 0, y: 0, size: 0, petals: [] })
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, w, floor)
    ctx.clip()
    drawBloom(ctx, {
      ...scene, x: w / 2, size, y: floor - lerp(-reach, moves.follow('up', between() > (shut ? 300 * size : 130) && !(shut && night.value) ? up : -reach, time, 1100), moves.at('rise', time, 1)) * size,
      petals: [...petals].map(({ item, k }) => ({ t: hourOf(item.id), shape: petal.value, open: k(time), last: item.id === answers.value - 1 ? 1 : 0, breath: breath(time) })),
    })
    ctx.restore()
    return moves.busy(time) || petals.busy(time) || (waits.value && !still())
  }
}

const Canvas = ({ make }: { make: () => Paint }) => <canvas ref={usePicture(make, { watch: () => [answers.value, most.value, petal.value, room.value, waits.value] })} aria-hidden="true" />

export const Picture = () => look.value === 'blocks' ? null : <Canvas key={look.value} make={look.value === 'hills' ? hills : bloom} />
