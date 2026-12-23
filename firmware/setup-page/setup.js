// The setup page, shown in a phone's sign-in window on Clover's own hotspot. It keeps nothing: a reload
// asks Clover where things stand. Its routes are in docs/v2/api.md, and its words in docs/v2/app.md.
'use strict'

const $ = (id) => document.getElementById(id)
const views = ['wait', 'hello', 'pick', 'type', 'joining', 'home', 'hold']
let view = 'wait'
let turn = 0 // Goes up with each view, so an old one's answers and timers are dropped
let network = null // The chosen one: {ssid, bytes, open}, or null for one that isn't listed
let link = ''

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

function show(next) {
  for (const id of views) $(id).hidden = id !== next
  view = document.body.dataset.view = next
  document.querySelector('meta[name=theme-color]').content = next === 'home' ? '#232c62' : '#0e1232' // The top of the sky
  ++turn
  scrollTo(0, 0)
  $(next).querySelector('h1').focus({ preventScroll: true })
  return turn
}

// Clover's answer, with its status. A status of 0 is no answer at all.
async function ask(path, body) {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), 8000)
  try {
    const reply = await fetch('/api/v2/' + path, body ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Clover': '1' },
      body: JSON.stringify(body),
      signal: stop.signal,
    } : { cache: 'no-store', signal: stop.signal })
    return Object.assign(await reply.json(), { status: reply.status })
  } catch (_) {
    return { status: 0 }
  } finally {
    clearTimeout(timer)
  }
}

// Whether this answer belongs to another page. A Clover with a family wants its button held first.
function shut(reply) {
  if (reply.status !== 401 && reply.status !== 403) return false
  show('hold')
  return true
}

// Where things stand, which is all a fresh page knows
async function begin() {
  const mine = show('wait')
  $('wait-say').textContent = 'This takes a moment.'
  for (let tries = 0; mine === turn; ++tries) {
    const now = await ask('wifi')
    if (mine !== turn || shut(now)) return
    if (now.status === 200) {
      const last = now.try && now.try.result
      if (last === 'joining') return joining(now.try.ssid)
      if (now.network && now.network.connected) return home(now.network)
      return show('hello')
    }
    if (tries > 1) $('wait-say').textContent = 'This phone can’t reach Clover. Check that it’s on Clover’s own Wi-Fi.'
    await sleep(2000)
  }
}

// --- Picking

const strength = (dbm) => (dbm >= -60 ? 'Strong' : dbm >= -75 ? 'Fair' : 'Weak')

function list(networks) {
  const at = document.activeElement && document.activeElement.dataset.ssid
  $('networks').replaceChildren(...networks.map((one) => {
    const button = document.createElement('button')
    const name = document.createElement('span')
    const about = document.createElement('small')
    button.type = 'button'
    button.dataset.ssid = one.bytes || one.ssid
    name.textContent = one.ssid
    about.textContent = strength(one.signal) + (one.open ? ', no password' : '')
    button.append(name, ' ', about)
    button.onclick = () => choose(one)
    const item = document.createElement('li')
    item.append(button)
    return item
  }))
  for (const button of $('networks').querySelectorAll('button')) if (at && button.dataset.ssid === at) button.focus()
}

async function pick() {
  const mine = show('pick')
  $('found').textContent = 'Looking for networks…'
  $('again').hidden = true
  list([])
  let last = ''
  for (let lost = 0; mine === turn;) {
    const near = await ask('wifi/networks')
    if (mine !== turn || shut(near)) return
    lost = near.status === 200 ? 0 : lost + 1
    if (!lost) {
      const text = JSON.stringify(near.networks)
      if (text !== last) list(near.networks)
      last = text
      if (!near.scanning) {
        const n = near.networks.length
        $('found').textContent = n ? n + (n === 1 ? ' network' : ' networks') + ' nearby, strongest first.'
          : 'Clover sees no networks. Move it closer to your router, then look again.'
        $('again').hidden = false
        return
      }
    } else if (lost > 2) {
      $('found').textContent = 'This phone can’t reach Clover. Check that it’s on Clover’s own Wi-Fi.'
    }
    await sleep(1500)
  }
}

// --- The password

function choose(one, problem, keep) {
  show('type')
  network = one
  $('type-title').textContent = one ? one.ssid : 'Your network'
  $('name-part').hidden = !!one
  $('password-part').hidden = !!one && !!one.open
  $('join').textContent = problem ? 'Try again' : 'Join'
  $('problem').textContent = problem || ''
  if (!keep) {
    $('name').value = $('password').value = ''
  }
  const first = one ? (one.open ? null : $('password')) : $('name')
  if (first && !problem) first.focus()
}

function bad(field, say) {
  $('problem').textContent = say
  field.focus()
}

const bytesIn = (text) => new TextEncoder().encode(text).length

async function join(event) {
  event.preventDefault()
  const name = $('name').value, password = $('password').value
  if (!network && !(name && bytesIn(name) <= 32)) return bad($('name'), 'Type the network’s name. It has 32 characters at most.')
  const open = network ? network.open : !password
  const size = bytesIn(password)
  if (!open && (size < 8 || size > 63)) return bad($('password'), 'A Wi-Fi password is 8 to 63 characters.')
  const wanted = network && network.bytes ? { bytes: network.bytes } : { ssid: network ? network.ssid : name }
  if (!open) wanted.password = password
  const ssid = network ? network.ssid : name
  const mine = joining(ssid, true)
  // Not worth stopping for: the flowers just won't know the hour until Clover is home.
  await ask('clock', { utc: Math.floor(Date.now() / 1000), zone: zone() })
  const reply = await ask('wifi', wanted)
  if (mine !== turn || shut(reply)) return
  if (reply.status !== 200) {
    return choose(network, reply.error ? reply.error.say : 'Clover didn’t answer. Try again.', true)
  }
  watch(ssid, mine)
}

// --- Joining

const reasons = {
  wrong_password: () => 'That password didn’t work. Try it again.',
  not_found: (ssid) => `Clover can’t see ${ssid} anymore. Move it closer, or pick another.`,
  no_address: () => 'Clover joined, but your router gave it no address. Restart the router and try again.',
  not_saved: () => 'Clover joined, but couldn’t save the network. Try again.',
  refused: () => 'Your router turned Clover away. If it only lets in devices it knows, add Clover there, then try again.',
}

function joining(ssid, waits) {
  const mine = show('joining')
  $('joining-say').textContent = `Clover is trying ${ssid}. This can take half a minute.`
  if (!waits) watch(ssid, mine)
  return mine
}

// The hotspot moves to the home network's channel, so the phone may lose Clover for a while.
async function watch(ssid, mine) {
  for (let lost = 0; mine === turn;) {
    await sleep(1500)
    const now = await ask('wifi')
    if (mine !== turn || shut(now)) return
    lost = now.status === 200 ? 0 : lost + 1
    if (lost === 3) {
      $('joining-say').textContent = 'This phone has lost Clover. Join Clover’s own Wi-Fi again, and this page carries on.'
    }
    if (lost) continue
    const result = now.try && now.try.result
    if (result === 'joining') continue
    if (result === 'joined' || (!result && now.network && now.network.connected)) return home(now.network)
    if (!result) return begin()
    // After a reload, what was chosen comes from Clover.
    const again = network || $('name').value ? network : { ssid: now.try.ssid, bytes: now.try.bytes }
    return choose(again, reasons[result](ssid), true)
  }
}

// --- Home

async function home(joined) {
  const mine = show('home')
  $('password').value = ''
  $('ip').textContent = joined.address ? 'http://' + joined.address : ''
  $('ip-part').hidden = !joined.address
  $('code-part').hidden = true
  $('no-code').hidden = false
  $('no-code').textContent = 'Making a code for your phone…'
  for (let tries = 0; mine === turn; ++tries) {
    const code = await ask('handover', {})
    if (mine !== turn) return
    if (code.status === 200) {
      $('code-part').hidden = false
      $('no-code').hidden = true
      $('copied').textContent = ''
      link = code.link
      $('address').textContent = link.split('/#')[0]
      $('code').textContent = code.code.slice(0, 4) + ' ' + code.code.slice(4)
      $('qr').replaceChildren(drawn(qr(link), 'QR code for ' + link.split('/#')[0]))
      await sleep(code.left * 1000)
      if (mine !== turn) return
      tries = 0
    } else if (code.status === 403 || tries > 2) {
      // The code has gone, or so has the hotspot.
      $('code-part').hidden = true
      $('no-code').hidden = false
      $('no-code').textContent = code.status === 403 ? code.error.say
        : 'That code has run out. Hold Clover’s button for 10 seconds, then join its Wi-Fi again for a new one.'
      return
    } else {
      await sleep(2000)
    }
  }
}

function copy() {
  // The clipboard's newer way in needs HTTPS.
  const box = document.createElement('textarea')
  box.value = link
  box.readOnly = true
  box.className = 'code'
  $('code-part').append(box)
  box.select()
  let done = false
  try { done = document.execCommand('copy') } catch (_) { /* Said below */ }
  box.remove()
  $('copy').focus()
  $('copied').textContent = done ? 'Copied. Go back to your Wi-Fi, then paste it in your browser.' : 'This phone won’t copy from here. Type the code instead.'
}

// --- The phone's time zone, as a POSIX rule: two changes on the same weekdays each year. If the phone
// has another kind, Clover gets today's offset, and the app puts it right later.

const offsetAt = (ms) => -new Date(ms).getTimezoneOffset()

function zone() {
  const two = (n) => String(n).padStart(2, '0')
  const parts = (minutes) => [Math.floor(Math.abs(minutes) / 60), Math.abs(minutes) % 60]
  const name = (offset) => {
    const [h, m] = parts(offset)
    return `<${offset < 0 ? '-' : '+'}${two(h)}${m ? two(m) : ''}>`
  }
  const time = (minutes) => {
    const [h, m] = parts(minutes)
    return (minutes < 0 ? '-' : '') + h + (m ? ':' + two(m) : '')
  }
  const fixed = { name: '', rule: name(offsetAt(Date.now())) + time(-offsetAt(Date.now())) }
  const year = new Date().getFullYear(), day = 86400000
  const starts = [], ends = [] // Each year's change to summer time, and back
  for (let at = Date.UTC(year, 0, 1); at < Date.UTC(year + 5, 0, 1); at += day) {
    const before = offsetAt(at), after = offsetAt(at + day)
    if (before === after) continue
    let low = at, high = at + day
    while (high - low > 60000) {
      const middle = low + Math.floor((high - low) / 120000) * 60000
      if (offsetAt(middle) === before) low = middle
      else high = middle
    }
    const wall = new Date(high + before * 60000) // On the clock that was about to change
    const last = new Date(Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth() + 1, 0)).getUTCDate()
    ;(after > before ? starts : ends).push({
      before, after, month: wall.getUTCMonth() + 1, weekday: wall.getUTCDay(), week: Math.ceil(wall.getUTCDate() / 7),
      last: wall.getUTCDate() + 7 > last, minutes: wall.getUTCHours() * 60 + wall.getUTCMinutes(),
    })
  }
  const zoneName = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  if (!starts.length && !ends.length) return { name: zoneName, rule: fixed.rule }
  const rule = (changes) => {
    const one = changes[0]
    const same = (test) => changes.every(test)
    if (changes.length !== 5 || !same((x) => x.before === one.before && x.after === one.after && x.month === one.month &&
        x.weekday === one.weekday && x.minutes === one.minutes)) return null
    const week = same((x) => x.week === one.week) ? one.week : same((x) => x.last) ? 5 : 0
    return week && `,M${one.month}.${week}.${one.weekday}` + (one.minutes === 120 ? '' : '/' + time(one.minutes))
  }
  const from = rule(starts), to = rule(ends)
  if (!from || !to) return fixed
  const standard = starts[0].before, summer = starts[0].after
  if (ends[0].after !== standard || ends[0].before !== summer) return fixed
  return { name: zoneName, rule: name(standard) + time(-standard) + name(summer) + (summer === standard + 60 ? '' : time(-summer)) + from + to }
}

// --- A QR code: text as bytes, at the lowest error level, up to version 5 (106 characters). One mask
// does for every code: scanners read all eight.

function qr(text) {
  const bytes = [...new TextEncoder().encode(text)]
  const room = [19, 34, 55, 80, 108]
  const version = room.findIndex((most) => bytes.length + 2 <= most) + 1
  const extra = [7, 10, 15, 20, 26][version - 1], most = room[version - 1]
  // The mode, the length, the text, and an end, all four bits out of step with the bytes
  const data = [0x40 | bytes.length >> 4]
  bytes.forEach((byte, i) => data.push(((i ? bytes[i - 1] : bytes.length) << 4 | byte >> 4) & 255))
  data.push(bytes[bytes.length - 1] << 4 & 255)
  for (let pad = 0xEC; data.length < most; pad ^= 0xEC ^ 0x11) data.push(pad)

  const times = (a, b) => {
    let out = 0
    for (; b; b >>= 1, a = a << 1 ^ (a > 127 ? 0x11D : 0)) if (b & 1) out ^= a
    return out
  }
  let divisor = [1]
  for (let i = 0, root = 1; i < extra; ++i, root = times(root, 2)) {
    divisor = [...divisor, 0].map((value, at) => value ^ (at ? times(divisor[at - 1], root) : 0))
  }
  const rest = [...data, ...Array(extra).fill(0)]
  for (let i = 0; i < most; ++i) {
    const lead = rest[i]
    divisor.forEach((value, at) => { rest[i + at] ^= times(value, lead) })
  }
  const words = [...data, ...rest.slice(most)]

  const size = 17 + 4 * version
  const grid = Array.from({ length: size }, () => Array(size).fill(null))
  const corner = (row, column) => {
    for (let y = -1; y < 8; ++y) {
      for (let x = -1; x < 8; ++x) {
        const ring = Math.max(Math.abs(y - 3), Math.abs(x - 3))
        if (grid[row + y] && grid[row + y][column + x] !== undefined) grid[row + y][column + x] = ring < 2 || ring === 3
      }
    }
  }
  corner(0, 0)
  corner(0, size - 7)
  corner(size - 7, 0)
  if (version > 1) {
    for (let y = -2; y < 3; ++y) for (let x = -2; x < 3; ++x) grid[size - 7 + y][size - 7 + x] = Math.max(Math.abs(y), Math.abs(x)) !== 1
  }
  for (let i = 8; i < size - 8; ++i) grid[6][i] = grid[i][6] = i % 2 === 0
  // The format: level L and mask 0, twice
  const format = 0b111011111000100
  for (let i = 0; i < 15; ++i) {
    const on = (format >> i & 1) === 1
    grid[i < 6 ? i : i < 8 ? i + 1 : size - 15 + i][8] = on
    grid[8][i < 8 ? size - 1 - i : i < 9 ? 7 : 14 - i] = on
  }
  grid[size - 8][8] = true

  let bit = 0
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) --right
    for (let step = 0; step < size; ++step) {
      const y = (right + 1 & 2) === 0 ? size - 1 - step : step
      for (const x of [right, right - 1]) {
        if (grid[y][x] !== null) continue
        const on = bit < words.length * 8 && (words[bit >> 3] >> 7 - (bit & 7) & 1) === 1
        ++bit
        grid[y][x] = on !== ((y + x) % 2 === 0)
      }
    }
  }
  return grid
}

function drawn(grid, words) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  let d = ''
  grid.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x + 4} ${y + 4}h1v1h-1z` }))
  path.setAttribute('d', d)
  path.setAttribute('fill', '#11122f')
  svg.setAttribute('viewBox', `0 0 ${grid.length + 8} ${grid.length + 8}`)
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', words)
  svg.setAttribute('shape-rendering', 'crispEdges')
  svg.append(path)
  return svg
}

$('start').onclick = $('again').onclick = $('other').onclick = $('move').onclick = pick
$('unlisted').onclick = () => choose(null)
$('form').onsubmit = join
$('name').oninput = $('password').oninput = () => { $('problem').textContent = '' }
$('hide').onchange = () => { $('password').type = $('hide').checked ? 'password' : 'text' }
$('copy').onclick = copy
$('held').onclick = begin
begin()
