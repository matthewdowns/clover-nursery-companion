// The code in http://clover.local/#join=80417735, which the setup page's link and its QR code end with. It's
// taken out of the address and the history at once, so it can't be read there or shared by accident.
export function takeCode({ location, history }: Pick<Window, 'location' | 'history'>): string | null {
  const found = /^#join=(.*)$/.exec(location.hash)
  if (!found) return null
  history.replaceState(history.state, '', location.pathname + location.search)
  return /^\d{8}$/.test(found[1]!) ? found[1]! : null
}
