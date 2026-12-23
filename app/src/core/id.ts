// crypto.randomUUID needs a secure page, which plain HTTP isn't.
export function newId(): string {
  const bytes = new Uint8Array(8)
  // IDs below 0000000000010000 are for the shared settings.
  do crypto.getRandomValues(bytes)
  while (bytes.subarray(0, 6).every((one) => one === 0))
  return [...bytes].map((one) => one.toString(16).padStart(2, '0')).join('')
}
