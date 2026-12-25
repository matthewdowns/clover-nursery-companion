// How large this phone's text is. From `large` on, the usual layout can't hold the text. Styles
// can't ask for that by themselves, so `data-size` says it.

export function followTextSize() {
  const probe = document.createElement('i')
  probe.className = 'probe'
  probe.ariaHidden = 'true'
  document.body.append(probe)
  const look = () => {
    document.documentElement.dataset.size = probe.offsetWidth > 128 ? 'large' : probe.offsetWidth > 112 ? 'larger' : 'usual'
    if (document.activeElement !== document.body) document.activeElement!.scrollIntoView({ block: 'nearest' }) // What's above it has grown.
  }
  new ResizeObserver(look).observe(probe)
  look()
}
