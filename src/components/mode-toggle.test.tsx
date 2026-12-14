import { describe, expect, it } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { ModeToggle } from './mode-toggle'
import { ThemeProvider } from './theme-provider'
import { setSystemDark, systemThemeListenerCount } from '@/test/matchMedia'

const STORAGE_KEY = 'vite-ui-theme'
const html = document.documentElement

function renderToggle() {
  render(
    <ThemeProvider defaultTheme="system" storageKey={STORAGE_KEY}>
      <ModeToggle />
    </ThemeProvider>,
  )
  return screen.getByRole('button')
}

describe('ThemeProvider', () => {
  it('follows a light system theme when nothing is saved', () => {
    renderToggle()

    expect(html).toHaveClass('light')
    expect(html).not.toHaveClass('dark')
    expect(html.style.colorScheme).toBe('light')
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('follows a dark system theme when nothing is saved', () => {
    setSystemDark(true)

    renderToggle()

    expect(html).toHaveClass('dark')
    expect(html.style.colorScheme).toBe('dark')
  })

  it('applies a saved dark theme over a light system theme', () => {
    localStorage.setItem(STORAGE_KEY, 'dark')

    renderToggle()

    expect(html).toHaveClass('dark')
    expect(html).not.toHaveClass('light')
  })

  it('applies a saved light theme over a dark system theme', () => {
    setSystemDark(true)
    localStorage.setItem(STORAGE_KEY, 'light')

    renderToggle()

    expect(html).toHaveClass('light')
    expect(html).not.toHaveClass('dark')
  })

  it('treats an unknown saved value as the system theme', () => {
    setSystemDark(true)
    localStorage.setItem(STORAGE_KEY, 'purple')

    renderToggle()

    expect(html).toHaveClass('dark')
  })
})

describe('ThemeProvider with the system theme changing while the page is open', () => {
  it('follows the OS from light to dark and back', () => {
    const button = renderToggle()

    act(() => setSystemDark(true))

    expect(html).toHaveClass('dark')
    expect(html).not.toHaveClass('light')
    expect(html.style.colorScheme).toBe('dark')
    expect(button).toHaveAccessibleName('Увімкнути світлу тему')

    act(() => setSystemDark(false))

    expect(html).toHaveClass('light')
    expect(button).toHaveAccessibleName('Увімкнути темну тему')
  })

  it('switches to the opposite of the current OS theme on click', () => {
    const button = renderToggle()
    act(() => setSystemDark(true))

    fireEvent.click(button)

    expect(html).toHaveClass('light')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('light')
  })

  it('ignores OS changes once a theme is chosen', () => {
    localStorage.setItem(STORAGE_KEY, 'light')
    renderToggle()

    act(() => setSystemDark(true))

    expect(html).toHaveClass('light')
    expect(html).not.toHaveClass('dark')
  })

  it('stops listening to the OS after unmount', () => {
    const { unmount } = render(
      <ThemeProvider storageKey={STORAGE_KEY}>
        <ModeToggle />
      </ThemeProvider>,
    )
    expect(systemThemeListenerCount()).toBeGreaterThan(0)

    unmount()

    expect(systemThemeListenerCount()).toBe(0)
  })
})

describe('ModeToggle', () => {
  it('switches to dark at once on click and saves it', () => {
    const button = renderToggle()
    expect(button).toHaveAccessibleName('Увімкнути темну тему')

    fireEvent.click(button)

    expect(html).toHaveClass('dark')
    expect(html).not.toHaveClass('light')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('dark')
    expect(button).toHaveAccessibleName('Увімкнути світлу тему')
  })

  it('switches back to light on a second click and saves it', () => {
    const button = renderToggle()

    fireEvent.click(button)
    fireEvent.click(button)

    expect(html).toHaveClass('light')
    expect(html).not.toHaveClass('dark')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('light')
  })

  it('goes to light on the first click when the system theme is dark', () => {
    setSystemDark(true)
    const button = renderToggle()
    expect(button).toHaveAccessibleName('Увімкнути світлу тему')

    fireEvent.click(button)

    expect(html).toHaveClass('light')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('light')
  })

  it('keeps the chosen theme after a remount, as after a page reload', () => {
    const { unmount } = render(
      <ThemeProvider storageKey={STORAGE_KEY}>
        <ModeToggle />
      </ThemeProvider>,
    )
    fireEvent.click(screen.getByRole('button'))
    unmount()
    document.documentElement.className = ''

    renderToggle()

    expect(html).toHaveClass('dark')
  })
})
