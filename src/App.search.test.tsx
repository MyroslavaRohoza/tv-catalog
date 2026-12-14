import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen } from '@testing-library/react'
import App from './App'
import { jsonResponse, makeShow, makeShows } from '@/test/fixtures'

const SEARCH_URL = 'https://api.tvmaze.com/search/shows?q='

/**
 * fetch stub: the catalog gets 20 shows; a search gets what `search` returns for its query
 * (a promise that never settles keeps the search loading).
 */
function stubFetch(search: (query: string) => Promise<Response> = () => Promise.resolve(jsonResponse([]))) {
  return jest.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = String(input)
    if (url.startsWith(SEARCH_URL)) return search(decodeURIComponent(url.slice(SEARCH_URL.length)))
    return Promise.resolve(jsonResponse(makeShows(20)))
  })
}

function searchCalls(fetchMock: ReturnType<typeof stubFetch>) {
  return fetchMock.mock.calls.map(([input]) => String(input)).filter((url) => url.startsWith(SEARCH_URL))
}

function typeQuery(text: string) {
  fireEvent.change(screen.getByRole('searchbox', { name: 'Пошук серіалу за назвою' }), { target: { value: text } })
}

/** Renders the app and waits for the catalog. */
async function renderCatalog() {
  render(<App />)
  expect(await screen.findByText('Show 20')).toBeInTheDocument()
}

describe('App search', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.useRealTimers()
  })

  it('waits 400 ms after the last keystroke and then sends one request with the last text', async () => {
    const fetchMock = stubFetch()
    await renderCatalog()

    typeQuery('g')
    act(() => jest.advanceTimersByTime(200))
    typeQuery('girls')
    act(() => jest.advanceTimersByTime(399))
    expect(searchCalls(fetchMock)).toHaveLength(0)

    act(() => jest.advanceTimersByTime(1))
    expect(searchCalls(fetchMock)).toEqual([`${SEARCH_URL}girls`])
  })

  it('shows skeleton cards with a loading status while the search request is pending', async () => {
    stubFetch(() => new Promise<Response>(() => {}))
    await renderCatalog()

    typeQuery('girls')
    act(() => jest.advanceTimersByTime(400))

    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Пошук серіалів…')
    expect(status.querySelectorAll('[data-slot="card"]').length).toBeGreaterThan(0)
    expect(screen.queryByText('Show 1')).not.toBeInTheDocument()
  })

  it('replaces the catalog with the found shows', async () => {
    stubFetch(() =>
      Promise.resolve(jsonResponse([{ score: 1, show: makeShow(101, { name: 'Gilmore Girls' }) }])),
    )
    await renderCatalog()

    typeQuery('girls')
    act(() => jest.advanceTimersByTime(400))

    expect(await screen.findByText('Gilmore Girls')).toBeInTheDocument()
    expect(screen.queryByText('Show 1')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('says nothing was found when the search returns no shows', async () => {
    stubFetch()
    const { container } = render(<App />)
    expect(await screen.findByText('Show 20')).toBeInTheDocument()

    typeQuery('qwertyzxcv')
    act(() => jest.advanceTimersByTime(400))

    expect(await screen.findByText('Нічого не знайдено')).toBeInTheDocument()
    expect(container.querySelectorAll('[data-slot="card"]')).toHaveLength(0)
  })

  it('shows the 20 catalog cards again when the field is cleared, without a new request', async () => {
    const fetchMock = stubFetch()
    const { container } = render(<App />)
    expect(await screen.findByText('Show 20')).toBeInTheDocument()
    typeQuery('qwertyzxcv')
    act(() => jest.advanceTimersByTime(400))
    expect(await screen.findByText('Нічого не знайдено')).toBeInTheDocument()

    typeQuery('')

    expect(screen.getByText('Show 20')).toBeInTheDocument()
    expect(container.querySelectorAll('[data-slot="card"]')).toHaveLength(20)
    expect(screen.queryByText('Нічого не знайдено')).not.toBeInTheDocument()
    act(() => jest.advanceTimersByTime(400))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('shows the catalog, not the previous results, when a new query is typed right after clearing', async () => {
    stubFetch((query) =>
      Promise.resolve(
        jsonResponse(query === 'girls' ? [{ score: 1, show: makeShow(101, { name: 'Gilmore Girls' }) }] : []),
      ),
    )
    await renderCatalog()
    typeQuery('girls')
    act(() => jest.advanceTimersByTime(400))
    expect(await screen.findByText('Gilmore Girls')).toBeInTheDocument()

    typeQuery('')
    act(() => jest.advanceTimersByTime(100))
    typeQuery('x')

    expect(screen.queryByText('Gilmore Girls')).not.toBeInTheDocument()
    expect(screen.getByText('Show 20')).toBeInTheDocument()
  })

  it('treats a query of only spaces as empty', async () => {
    const fetchMock = stubFetch()
    await renderCatalog()

    typeQuery('   ')
    act(() => jest.advanceTimersByTime(400))

    expect(searchCalls(fetchMock)).toHaveLength(0)
    expect(screen.getByText('Show 20')).toBeInTheDocument()
  })

  it('shows an error alert and logs the error when the search fails', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
    stubFetch(() => Promise.resolve(jsonResponse({}, { status: 429 })))
    await renderCatalog()

    typeQuery('girls')
    act(() => jest.advanceTimersByTime(400))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Не вдалося знайти серіали')
    expect(alert).toHaveTextContent('TVmaze API відповів зі статусом 429')
    expect(consoleError).toHaveBeenCalledTimes(1)
  })

  it('cancels the previous search when a new one starts', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
    const fetchMock = stubFetch(() => new Promise<Response>(() => {}))
    await renderCatalog()

    typeQuery('girl')
    act(() => jest.advanceTimersByTime(400))
    typeQuery('girls')
    act(() => jest.advanceTimersByTime(400))

    const searches = fetchMock.mock.calls.filter(([input]) => String(input).startsWith(SEARCH_URL))
    expect(searches).toHaveLength(2)
    expect(searches[0][1]?.signal?.aborted).toBe(true)
    expect(searches[1][1]?.signal?.aborted).toBe(false)
    expect(consoleError).not.toHaveBeenCalled()
  })
})
