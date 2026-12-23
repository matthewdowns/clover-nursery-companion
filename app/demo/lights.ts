// The two flowers, by the rules in firmware/Clover/src/lights: what each is set to, and how much of it really shows.
import type { Cue, Flower, FlowerName, Lights, LightsWish } from '../src/core/types.ts'

type Colour = Flower['colour']
export interface Look {
  colour: Colour
  level: number
}
interface Bloom extends Look {
  scene: Flower['scene']
  own: Look | null // Its own colour and level, while the night light has others
  offAt: number | null // UTC seconds
  byItself: boolean // Quiet hours turned it on, and nobody has touched it since.
  cue: Look | null
}

// What the flowers follow besides their own scene
export interface Around {
  night: boolean
  feeding: readonly FlowerName[] // The sides in use, if the family wants the glow
  limitPercent: number // How much of the cap is left at night
}

const warmWhite: Colour = [0, 0, 0, 255]
const amber: Colour = [255, 120, 0, 0]
const glow: Look = { colour: amber, level: 25 }

const capMilliamps = 150
const ledsOnFlower = 7
const milliampsPerChannel = 18
const gamma = 2.2

const names: readonly FlowerName[] = ['left', 'right']
const scenes: readonly unknown[] = ['off', 'night', 'steady', 'breathing']

const whole = (value: unknown, low: number, high: number) => Number.isInteger(value) && (value as number) >= low && (value as number) <= high

type Check = [fits: (value: unknown) => boolean, say: string]
const flower: Check = [(value) => value === 'left' || value === 'right' || value === 'both', "There's no such flower."]
const colour: Check = [
  (value) => Array.isArray(value) && value.length === 4 && value.every((one) => whole(one, 0, 255)) && value.some((one) => one > 0),
  "That isn't a colour.",
]
const level: Check = [(value) => whole(value, 10, 100), 'A level is 10 to 100.']
const wishes: Record<string, Check> = {
  flower,
  scene: [(value) => scenes.includes(value), "There's no such scene."],
  colour,
  level,
  offInMinutes: [(value) => value === null || whole(value, 1, 720), 'The timer can be 1 to 720 minutes.'],
}
const cues: Record<string, Check> = {
  flower, colour, level,
  seconds: [(value) => whole(value, 1, 10), 'A cue lasts 1 to 10 seconds.'],
  atNight: [(value) => typeof value === 'boolean', "The flowers don't have that."],
}

// Clover's words for the first thing that can't be used, or null
function wrongIn(asked: object, checks: Record<string, Check>): string | null {
  for (const [name, value] of Object.entries(asked)) {
    const check = checks[name]
    if (!check) return "The flowers don't have that."
    if (!check[0](value)) return check[1]
  }
  return null
}
export const wrongWish = (wish: LightsWish) => wrongIn(wish, wishes)
export const wrongCue = (cue: Cue) => wrongIn({ ...cue, colour: cue.colour }, cues)

const isOff = (): Bloom => ({ scene: 'off', colour: amber, level: 40, own: null, offAt: null, byItself: false, cue: null })

export class Flowers {
  #blooms: Record<FlowerName, Bloom> = { left: isOff(), right: isOff() }
  #nightLevel = 16
  #keeping = false

  #chosen = (which: LightsWish['flower'] = 'both') => names.filter((name) => which === 'both' || which === name).map((name) => this.#blooms[name])

  #enter(one: Bloom, scene: Bloom['scene']) {
    if (scene === 'night') {
      one.own ??= { colour: one.colour, level: one.level }
      Object.assign(one, { colour: warmWhite, level: this.#nightLevel })
    } else if (one.own) {
      Object.assign(one, one.own, { own: null })
    }
    one.scene = scene
  }

  change(wish: LightsWish, now: number) {
    for (const one of this.#chosen(wish.flower)) {
      if (wish.scene) {
        one.byItself = false
        this.#enter(one, wish.scene)
      }
      if (wish.colour) one.colour = wish.colour
      if (wish.level) one.level = wish.level
      if (wish.offInMinutes !== undefined) one.offAt = wish.offInMinutes === null ? null : now + wish.offInMinutes * 60
      if (one.scene === 'off') one.offAt = null
    }
  }

  // Until `end` is called, or another cue takes its place
  cue(cue: Cue): { end(): void } {
    const look: Look = { colour: cue.colour, level: cue.level ?? 60 }
    const chosen = this.#chosen(cue.flower)
    for (const one of chosen) one.cue = look
    return {
      end: () => {
        for (const one of chosen) if (one.cue === look) one.cue = null
      },
    }
  }

  setNightLevel(level: number) {
    this.#nightLevel = level
    for (const one of this.#chosen()) if (one.scene === 'night') one.level = level
  }

  // While it's on, a flower that was off has the night light. At the end only those go off again that nobody has touched.
  keepNight(on: boolean) {
    if (on === this.#keeping) return
    this.#keeping = on
    for (const one of this.#chosen()) {
      if (on && one.scene === 'off') {
        this.#enter(one, 'night')
        one.byItself = true
      } else if (!on && one.byItself) {
        this.#enter(one, 'off')
        Object.assign(one, { byItself: false, offAt: null })
      }
    }
  }

  // Turns off what has run out of time.
  settle(now: number) {
    for (const one of this.#chosen()) {
      if (one.offAt === null || one.offAt > now) continue
      this.#enter(one, 'off')
      Object.assign(one, { byItself: false, offAt: null })
    }
  }

  read(now: number, { night, feeding, limitPercent }: Around): Lights {
    const shown = names.map((name) => {
      const one = this.#blooms[name]
      return one.cue ?? (one.scene !== 'off' ? one : feeding.includes(name) ? glow : null)
    })
    const duties = shown.map((look) => (look ? look.colour.map((one) => (Math.floor((one * look.level) / 100 + 0.5) / 255) ** gamma) : []))
    const total = duties.flat().reduce((sum, duty) => sum + duty * ledsOnFlower * milliampsPerChannel, 0)
    const atNight = (capMilliamps * limitPercent) / 100
    let scale = 1
    let limitedBy: Lights['limitedBy'] = null
    if (night && total > atNight) [scale, limitedBy] = [atNight / total, 'night']
    if (total * scale > capMilliamps) [scale, limitedBy] = [capMilliamps / total, 'cap']

    const view = (name: FlowerName, i: number): Flower => {
      const { scene, colour, level, offAt, cue } = this.#blooms[name]
      const look = shown[i]
      const lit = duties[i]!.some((duty) => Math.floor(duty * scale * 255 + 0.0001) > 0)
      return {
        scene, colour, level,
        offInSeconds: offAt === null ? null : Math.max(0, Math.ceil(offAt - now)),
        showing: look && lit ? Math.floor(look.level * scale ** (1 / gamma) + 0.5) : 0,
        ...(cue ? { why: 'cue' } : look === glow ? { why: 'feeding' } : {}),
      }
    }
    return { flowers: { left: view('left', 0), right: view('right', 1) }, limitedBy }
  }
}
