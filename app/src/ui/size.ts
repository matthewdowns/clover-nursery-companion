// `data-size` says how large this phone's text is. From `large` on, the usual layout can't hold it. Styles can't ask that
// by themselves.
export function followTextSize() {
  const probe = document.createElement('i')
  probe.className = 'probe'
  probe.ariaHidden = 'true'
  document.body.append(probe)
  const look = () => { document.documentElement.dataset.size = probe.offsetWidth > 128 ? 'large' : probe.offsetWidth > 112 ? 'larger' : 'usual' }
  new ResizeObserver(look).observe(probe)
  look()
}
