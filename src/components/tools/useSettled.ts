import { useEffect, useState } from 'react'

/**
 * `value`, once it has stayed the same for `delay` ms. For live regions that
 * follow typing: a screen reader then reads the result once, after the input
 * stops, instead of on every keystroke. The first render returns `value`
 * as-is, so server-rendered text is unchanged.
 */
export function useSettled<T>(value: T, delay = 800): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), delay)
    return () => clearTimeout(id)
  }, [value, delay])
  return settled
}
