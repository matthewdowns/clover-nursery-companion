// Hands a file to the phone, which asks where to keep it. Sharing would need a secure page, and plain HTTP isn't one.
export function saveFile(file: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000) // The phone may still be reading it.
}
