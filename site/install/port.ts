// The board at the other end of the cable, as the browser knows it
const espressif = 0x303a

export class Busy extends Error {}
export const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

export const canServe = () => !!navigator.serial

// The board that this page talked to last, if it's there, or the only one it was allowed to before. With two, someone has to say which.
export async function knownBoard(last?: SerialPort) {
  const all = (await navigator.serial!.getPorts()).filter((one) => one.connected !== false && one.getInfo().usbVendorId === espressif)
  return all.find((one) => one === last) ?? (all.length === 1 ? all[0] : undefined)
}

// Opens the browser's own list. Undefined if nothing was picked.
export async function pickBoard() {
  try {
    return await navigator.serial!.requestPort({ filters: [{ usbVendorId: espressif }] })
  } catch {
    return undefined
  }
}
