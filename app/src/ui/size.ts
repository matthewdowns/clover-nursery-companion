// How large this phone's text is, and how high its screen. From `large` on, the usual layout can't hold the text. Styles
// can't ask for that by themselves, so `data-size` says it.
import { signal } from '@preact/signals'

export const textSize = signal<'usual' | 'larger' | 'large'>('usual')
export const height = signal(0)

export function followTextSize() {
  const probe = document.createElement('i')
  probe.className = 'probe'
  probe.ariaHidden = 'true'
  document.body.append(probe)
  const look = () => {
    textSize.value = probe.offsetWidth > 128 ? 'large' : probe.offsetWidth > 112 ? 'larger' : 'usual'
    document.documentElement.dataset.size = textSize.value
    if (document.activeElement !== document.body) document.activeElement!.scrollIntoView({ block: 'nearest' }) // What's above it has grown.
  }
  const measure = () => { height.value = innerHeight }
  new ResizeObserver(look).observe(probe)
  window.addEventListener('resize', measure)
  look()
  measure()
}
