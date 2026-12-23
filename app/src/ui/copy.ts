// Puts words on the clipboard. The newer way needs a secure page, and plain HTTP isn't one. False if the phone won't.
export function copyWords(words: string): boolean {
  const box = document.createElement('textarea')
  box.value = words
  box.readOnly = true // So no keyboard comes up
  box.style.cssText = 'position: fixed; top: 0; opacity: 0'
  const from = document.activeElement
  // Beside whatever has the focus, since an open dialog keeps everything else from having it.
  ;(from?.closest('dialog') ?? document.body).append(box)
  box.select()
  box.setSelectionRange(0, words.length)
  const done = document.execCommand('copy')
  box.remove()
  ;(from as HTMLElement | null)?.focus({ preventScroll: true })
  return done
}
