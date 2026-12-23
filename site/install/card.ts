// The card for Clover's own hotspot, printed like the one of `tools/v2.py card`: it's the same file, tools/card.html.
import { drawn } from '../../app/src/ui/qr.ts'

const hotspot = '192.168.71.1' // As in tools/v2.py

const most = 106 // As many characters as such a code holds. A long password has to be typed.
function code(text: string, label: string) {
  if (new TextEncoder().encode(text).length > most) return ''
  const { size, d } = drawn(text)
  return `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="${label}" shape-rendering="crispEdges"><path d="${d}"/></svg>`
}

export async function printCard({ hostname, hotspotName, hotspotPassword }: { hostname: string; hotspotName: string; hotspotPassword: string }) {
  document.querySelector('iframe')?.remove()
  const frame = document.createElement('iframe')
  frame.src = 'card.html'
  frame.title = 'Clover’s card'
  await new Promise((done) => {
    frame.onload = done
    document.body.append(frame)
  })
  const card = frame.contentDocument!
  const put = (name: string) => card.querySelectorAll(`[data-put=${name}]`)
  const said = { name: hotspotName, password: hotspotPassword, hostname, address: hotspot }
  for (const [name, words] of Object.entries(said)) for (const one of put(name)) one.textContent = words
  const quoted = [hotspotName, hotspotPassword].map((one) => one.replace(/[\\;,:"]/g, '\\$&'))
  for (const one of put('join')) one.innerHTML = code(`WIFI:T:WPA;S:${quoted[0]};P:${quoted[1]};;`, 'QR code that joins Clover’s Wi-Fi')
  for (const one of put('open')) one.innerHTML = code(`http://${hotspot}/setup`, 'QR code that opens Clover')
  await card.fonts.ready
  frame.contentWindow!.print()
}
