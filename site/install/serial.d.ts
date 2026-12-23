// The parts of Web Serial that this page uses: https://wicg.github.io/serial/. TypeScript doesn't have them.
interface SerialOptions { baudRate: number; bufferSize?: number }
interface SerialPort extends EventTarget {
  readonly connected?: boolean // Browsers before 2024 don't say.
  readonly readable: ReadableStream<Uint8Array> | null
  readonly writable: WritableStream<Uint8Array> | null
  getInfo(): { usbVendorId?: number; usbProductId?: number }
  open(options: SerialOptions): Promise<void>
  close(): Promise<void>
  setSignals(signals: { dataTerminalReady?: boolean; requestToSend?: boolean }): Promise<void>
}
interface Serial extends EventTarget {
  getPorts(): Promise<SerialPort[]>
  requestPort(options?: { filters?: { usbVendorId: number }[] }): Promise<SerialPort>
}
interface Navigator { readonly serial?: Serial }
