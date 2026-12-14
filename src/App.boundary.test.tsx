import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react'
import { jsonResponse, makeShow, makeShows } from '@/test/fixtures'

// Stands in for a future bug in the card: the real card, except that the show
// named "Broken" makes it throw while rendering. App is imported inside the test,
// after this mock is registered (SWC does not hoist jest.mock from @jest/globals).
jest.mock('@/components/ShowCard', () => {
  const actual = jest.requireActual<typeof import('@/components/ShowCard')>('@/components/ShowCard')
  return {
    ShowCard: (props: Parameters<typeof actual.ShowCard>[0]) => {
      if (props.show.name === 'Broken') throw new Error('card bug')
      return actual.ShowCard(props)
    },
  }
})

// Stands in for a future bug in the details window: the show named "Broken Details" makes it throw.
jest.mock('@/lib/show-details', () => {
  const actual = jest.requireActual<typeof import('@/lib/show-details')>('@/lib/show-details')
  return {
    ...actual,
    yearsLabel: (show: Parameters<typeof actual.yearsLabel>[0] & { name?: string }) => {
      if (show.name === 'Broken Details') throw new Error('details bug')
      return actual.yearsLabel(show)
    },
  }
})

describe('App with a details window that throws while rendering', () => {
  it('keeps every card and shows the error inside the window only', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse([makeShow(1), makeShow(2, { name: 'Broken Details' }), makeShow(3)]),
    )
    const { default: App } = await import('./App')
    const { container } = render(<App />)
    expect(await screen.findByText('Show 3')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Broken Details' }))

    expect(screen.getByRole('dialog', { name: 'Broken Details' })).toHaveTextContent('Не вдалося показати деталі серіалу')
    expect(container.querySelectorAll('[data-slot="card"]')).toHaveLength(3)
    expect(screen.queryByText('Не вдалося показати серіали')).not.toBeInTheDocument()
  })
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

const SEARCH_URL = 'https://api.tvmaze.com/search/shows?q='

/** fetch stub: the catalog gets `catalog`; a search gets results[query] as { score, show } (or none). */
function stubFetch(catalog: unknown[], results: Record<string, unknown[]>) {
  jest.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = String(input)
    if (!url.startsWith(SEARCH_URL)) return Promise.resolve(jsonResponse(catalog))
    const shows = results[decodeURIComponent(url.slice(SEARCH_URL.length))] ?? []
    return Promise.resolve(jsonResponse(shows.map((show) => ({ score: 1, show }))))
  })
}

function typeQuery(text: string) {
  fireEvent.change(screen.getByRole('searchbox', { name: 'Пошук серіалу за назвою' }), { target: { value: text } })
}

describe('App with a card that throws, when the view changes', () => {
  it('shows the catalog again after a failed search result is cleared', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    stubFetch(makeShows(20), { broken: [makeShow(101, { name: 'Broken' })] })
    const { default: App } = await import('./App')
    render(<App />)
    expect(await screen.findByText('Show 20')).toBeInTheDocument()

    typeQuery('broken')
    expect(await screen.findByRole('alert')).toHaveTextContent('Не вдалося показати серіали')
    typeQuery('')

    expect(screen.getByText('Show 20')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the results of the next search after a failed one', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    stubFetch(makeShows(20), { broken: [makeShow(101, { name: 'Broken' })], girls: [makeShow(102, { name: 'Gilmore Girls' })] })
    const { default: App } = await import('./App')
    render(<App />)
    expect(await screen.findByText('Show 20')).toBeInTheDocument()

    typeQuery('broken')
    expect(await screen.findByRole('alert')).toHaveTextContent('Не вдалося показати серіали')
    typeQuery('girls')

    expect(await screen.findByText('Gilmore Girls')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows search results when the catalog itself failed to render', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    stubFetch([makeShow(1, { name: 'Broken' })], { girls: [makeShow(102, { name: 'Gilmore Girls' })] })
    const { default: App } = await import('./App')
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Не вдалося показати серіали')

    typeQuery('girls')

    expect(await screen.findByText('Gilmore Girls')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
