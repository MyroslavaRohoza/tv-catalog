/**
 * jsdom has no matchMedia: this stub answers prefers-color-scheme from a flag tests can set,
 * and notifies 'change' listeners when the flag changes, like a browser does when the OS theme changes.
 */
const DARK_QUERY = '(prefers-color-scheme: dark)'
let systemDark = false
let listeners = new Set<(event: MediaQueryListEvent) => void>()

export function setSystemDark(dark: boolean) {
  if (dark === systemDark) return
  systemDark = dark
  const event = { matches: dark, media: DARK_QUERY } as MediaQueryListEvent
  listeners.forEach((listener) => listener(event))
}

export function installMatchMedia() {
  systemDark = false
  listeners = new Set()
  window.matchMedia = (query: string) =>
    ({
      get matches() {
        return query === DARK_QUERY ? systemDark : false
      },
      media: query,
      onchange: null,
      addEventListener: (type: string, listener: (event: MediaQueryListEvent) => void) => {
        if (type === 'change' && query === DARK_QUERY) listeners.add(listener)
      },
      removeEventListener: (type: string, listener: (event: MediaQueryListEvent) => void) => {
        if (type === 'change') listeners.delete(listener)
      },
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList
}

/** How many 'change' listeners are subscribed right now. */
export const systemThemeListenerCount = () => listeners.size
