// Colours that change with the hour. They're mixed in OKLab, so dusk doesn't turn grey on its way to night.
type Lab = readonly [number, number, number]

const straight = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const curved = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)

function labOf(hex: string): Lab {
  const n = parseInt(hex.slice(1), 16)
  const r = straight((n >> 16) / 255)
  const g = straight(((n >> 8) & 255) / 255)
  const b = straight((n & 255) / 255)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function hexOf([L, a, b]: Lab): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const part = (c: number) => Math.round(255 * Math.min(1, Math.max(0, curved(Math.max(0, c))))).toString(16).padStart(2, '0')
  return '#' + part(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)
    + part(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)
    + part(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
}

const between = (a: Lab, b: Lab, k: number): Lab => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]

export const mix = (a: string, b: string, k: number) => (k <= 0 ? a : k >= 1 ? b : hexOf(between(labOf(a), labOf(b), k)))

// Another colour that's as light and as strong, by degrees around the wheel
export function turned(hex: string, degrees: number): string {
  const [L, a, b] = labOf(hex)
  const [c, s] = [Math.cos((degrees / 180) * Math.PI), Math.sin((degrees / 180) * Math.PI)]
  return hexOf([L, a * c - b * s, a * s + b * c])
}

// The colour a fraction of the way along a list of them
export function ramp(colours: readonly string[], k: number): string {
  const n = (colours.length - 1) * Math.min(1, Math.max(0, k))
  const i = Math.min(colours.length - 2, Math.floor(n))
  return mix(colours[i]!, colours[i + 1]!, n - i)
}

export function fade(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${+alpha.toFixed(3)})`
}

// Leaves only the red of a night drawing. Red alone looks darker than amber, so what's left gets brighter.
export function redden(ctx: CanvasRenderingContext2D, w: number, h: number, night: number) {
  ctx.save()
  ctx.globalAlpha = night
  ctx.globalCompositeOperation = 'multiply'
  ctx.fillStyle = '#f00'
  ctx.fillRect(0, 0, w, h)
  ctx.globalAlpha = night * 0.45
  ctx.globalCompositeOperation = 'lighter'
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.drawImage(ctx.canvas, 0, 0)
  ctx.restore()
}

type Paints = Record<string, string | readonly string[]>

// Colours set for some hours of the day, and worked out for the time in between
export function byHour<T extends Paints>(keys: readonly (readonly [hour: number, paints: T])[]): (hour: number) => T {
  const names = Object.keys(keys[0]![1])
  const known = keys.map(([hour, paints]) => ({
    hour,
    labs: names.map((name) => {
      const one = paints[name]!
      return typeof one === 'string' ? labOf(one) : one.map(labOf)
    }),
  }))
  return (hour) => {
    const h = ((hour % 24) + 24) % 24
    const next = known.findIndex((one) => one.hour > h)
    const to = known[next === -1 ? 0 : next]!
    const from = known[(next === -1 ? known.length : next || known.length) - 1]!
    const k = ((h - from.hour + 24) % 24) / ((to.hour - from.hour + 24) % 24 || 24)
    const out: Paints = {}
    names.forEach((name, i) => {
      const a = from.labs[i]!
      const b = to.labs[i]!
      out[name] = typeof a[0] === 'number'
        ? hexOf(between(a as Lab, b as Lab, k))
        : (a as Lab[]).map((one, j) => hexOf(between(one, (b as Lab[])[j]!, k)))
    })
    return out as T
  }
}
