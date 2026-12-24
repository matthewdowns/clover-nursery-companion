// The code in http://clover.local/#join=80417735, which the setup page's link and its QR code end with. It's
// taken out of the address and the history at once, so it can't be read there or shared by accident.
export function takeCode({ location, history }: Pick<Window, 'location' | 'history'>): string | null {
  const found = /^#join=(.*)$/.exec(location.hash)
  if (!found) return null
  history.replaceState(history.state, '', location.pathname + location.search)
  return /^\d{8}$/.test(found[1]!) ? found[1]! : null
}

// What another phone or a program types to get here. Not everybody's Clover is called clover. A phone that can't find
// names came by a number, which may be another one tomorrow.
export const addressOf = ({ hostname, host }: Pick<Location, 'hostname' | 'host'>) => (hostname.endsWith('.local') ? host : 'clover.local')
