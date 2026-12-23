// Runs a script like the Android app HTTP Shortcuts 4.10, and prints what the phone would show:
// node http_shortcuts.cjs WHAT < script.js
// The app isn't here, so this follows its documentation (https://http-shortcuts.rmy.ch/scripting) and its source.
const { execFileSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const vm = require('node:vm')

const variables = { what: process.argv[2] } // From the address on the sticker

const app = {
  getVariable: (name) => variables[name],
  sendHttpRequest(url, { method = 'GET', headers = {}, body } = {}) {
    const wish = Object.entries(headers).flatMap(([name, value]) => ['-H', `${name}: ${value}`])
    if (body) wish.push('--data-binary', '@-')
    let said
    try {
      said = execFileSync('curl', ['-s', '-X', method, ...wish, '-w', '\n%{http_code}', url], { input: body, encoding: 'utf8' })
    } catch (error) {
      return { status: 'networkError', networkError: `${error.status}` }
    }
    const end = said.lastIndexOf('\n')
    const statusCode = Number(said.slice(end + 1))
    return { status: statusCode < 400 ? 'success' : 'httpError', response: { body: said.slice(0, end), statusCode } }
  },
  showToast: (text) => console.log(text),
  showDialog: (text, title) => console.log(`${title}: ${text}`),
  vibrate: () => {},
}

// The app puts all of these beside the script as constants, so a script can't use their names for its own things.
const names = `alert atob base64Decode base64Encode base64decode base64encode btoa cancelShortcut changeDescription
  changeIcon confirm copyToClipboard enqueueShortcut executeShortcut getClipboardContent getDeviceId getDirectory
  getLocation getVariable getWifiIPAddress getWifiSSID getWifiSsid hash hmac htmlDecode htmlEncode logEvent openApp
  openCategory openURL openUrl parseHTML parseHtml parseXML parseXml playSound prompt promptColor promptDate
  promptNumber promptNumberSlider promptPassword promptTime renameShortcut runTermuxCommand scanBarcode
  sendHTTPRequest sendHttpRequest sendIntent sendMQTTMessage sendMQTTMessages sendMqttMessage sendMqttMessages
  sendSSHCommand sendSshCommand sendTCPPacket sendTcpPacket sendUDPPacket sendUdpPacket setCategoryHidden setResult
  setShortcutHidden setVariable setWireguardTunnelState shareText showDialog showMultiSelection showNotification
  showSelection showToast showWindow sleep speak toHexString toString triggerShortcut triggerTaskerTask uuidv4
  vibrate wait wakeOnLAN wakeOnLan`.split(/\s+/)

const phone = vm.createContext({ app })
vm.runInContext(`${names.map((name) => `const ${name} = app.${name}`).join('\n')}
function abort() { throw 'Abort' }`, phone)
try {
  vm.runInContext(readFileSync(0, 'utf8'), phone)
} catch (error) {
  if (error !== 'Abort') throw error
}
