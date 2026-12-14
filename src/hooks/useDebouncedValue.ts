import { useEffect, useState } from 'react'

/**
 * value, but only once it has stayed the same for delay ms. A value for which
 * immediate(value) is true is taken at once, without waiting.
 */
export function useDebouncedValue<T>(value: T, delay: number, immediate?: (value: T) => boolean): T {
  const [debounced, setDebounced] = useState(value)
  const takeNow = immediate?.(value) ?? false

  // Adjusting state while rendering: React redraws at once, before the stale value is shown
  if (takeNow && !Object.is(debounced, value)) setDebounced(value)

  useEffect(() => {
    if (takeNow) return
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay, takeNow])

  return debounced
}
