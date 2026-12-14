import { describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react'
import type { TvShow } from '@/api/tvmaze'
import { jsonResponse, makeShow } from '@/test/fixtures'

// Stands in for a future bug in the card: the real card, except that the show
// named "Broken" makes it throw while rendering. App is imported inside the test,
// after this mock is registered (SWC does not hoist jest.mock from @jest/globals).
jest.mock('@/components/ShowCard', () => {
  const actual = jest.requireActual<typeof import('@/components/ShowCard')>('@/components/ShowCard')
  return {
    ShowCard: (props: { show: TvShow }) => {
      if (props.show.name === 'Broken') throw new Error('card bug')
      return actual.ShowCard(props)
    },
  }
})

describe('App with a card that throws while rendering', () => {
  it('shows an error alert under the heading instead of a blank page, and logs the error', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([makeShow(1), makeShow(2, { name: 'Broken' })]))
    const { default: App } = await import('./App')

    render(<App />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Не вдалося показати серіали')
    expect(screen.getByRole('heading', { name: 'Каталог серіалів' })).toBeInTheDocument()
    const ourLog = consoleError.mock.calls.find((call) => call[0] === 'Не вдалося показати серіали:')
    expect(ourLog?.[1]).toEqual(expect.objectContaining({ message: 'card bug' }))
  })
})
