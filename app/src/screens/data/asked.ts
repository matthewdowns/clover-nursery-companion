// What Clover answers, asked again every so many milliseconds as long as somebody looks. `at` is when that was asked,
// on this page's own clock.
import { useEffect, useState } from 'preact/hooks'

export function useAsked<T>(ask: () => Promise<T>, every: number | undefined): { said?: T; at?: number } {
  const [answer, setAnswer] = useState<{ said?: T; at?: number }>({})
  useEffect(() => {
    if (!every) return
    let over = false
    const look = () => {
      const at = performance.now()
      if (document.visibilityState === 'visible') void ask().then((said) => { if (!over) setAnswer({ said, at }) }, () => {})
    }
    look()
    const timer = setInterval(look, every)
    return () => {
      over = true
      clearInterval(timer)
    }
  }, [every])
  return answer
}
