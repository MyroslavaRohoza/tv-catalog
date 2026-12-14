import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import App from './App'
import { jsonResponse, makeShow, makeShows } from '@/test/fixtures'

const SEARCH_URL = 'https://api.tvmaze.com/search/shows?q='

/** The catalog gets shows 1..20 (show 3 is running on Netflix); a search for "girls" finds Gilmore Girls. */
function stubFetch() {
  const catalog = makeShows(20)
  catalog[2] = makeShow(3, { name: 'Running Show', status: 'Running', ended: null, webChannel: { id: 1, name: 'Netflix' } as never })
  return jest.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = String(input)
    if (url.startsWith(SEARCH_URL)) {
      return Promise.resolve(
        jsonResponse([
          { score: 2, show: makeShow(101, { name: 'Gilmore Girls', premiered: '2000-10-05', ended: '2007-05-15' }) },
          { score: 1, show: makeShow(102, { name: 'Girls', premiered: '2012-04-15', ended: '2017-04-16' }) },
        ]),
      )
    }
    return Promise.resolve(jsonResponse(catalog))
  })
}

async function renderCatalog() {
  stubFetch()
  const view = render(<App />)
  expect(await screen.findByText('Show 20')).toBeInTheDocument()
  return view
}

async function search(text: string) {
  fireEvent.change(screen.getByRole('searchbox', { name: 'Пошук серіалу за назвою' }), { target: { value: text } })
  act(() => jest.advanceTimersByTime(400))
}

function openCard(name: string) {
  fireEvent.click(screen.getByRole('button', { name }))
  return screen.getByRole('dialog', { name })
}

describe('App show details', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.useRealTimers()
  })

  it('opens the details of the clicked catalog card', async () => {
    await renderCatalog()

    const dialog = openCard('Running Show')

    expect(dialog).toHaveTextContent('2013 – досі виходить')
    expect(dialog).toHaveTextContent('Виходить')
    expect(dialog).toHaveTextContent('Netflix')
    expect(dialog).not.toHaveTextContent('Show 1')
  })

  it('opens the details of the clicked search result', async () => {
    await renderCatalog()
    await search('girls')
    expect(await screen.findByText('Gilmore Girls')).toBeInTheDocument()

    const dialog = openCard('Girls')

    expect(dialog).toHaveTextContent('2012 – 2017')
    expect(dialog).not.toHaveTextContent('Gilmore')
  })

  it('closes on Escape and leaves the query and the results as they were', async () => {
    const { container } = await renderCatalog()
    await search('girls')
    expect(await screen.findByText('Gilmore Girls')).toBeInTheDocument()
    const cardsBefore = container.querySelectorAll('[data-slot="card"]').length

    openCard('Gilmore Girls')
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('searchbox')).toHaveValue('girls')
    expect(container.querySelectorAll('[data-slot="card"]')).toHaveLength(cardsBefore)
    expect(screen.getByText('Gilmore Girls')).toBeInTheDocument()
    expect(screen.getByText('Girls')).toBeInTheDocument()
  })

  it('closes with the close button', async () => {
    await renderCatalog()

    const dialog = openCard('Show 1')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Закрити' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Show 20')).toBeInTheDocument()
  })

  it('gives the focus back to the card the window was opened from', async () => {
    await renderCatalog()
    const card = screen.getByRole('button', { name: 'Show 2' })
    card.focus()

    fireEvent.click(card)
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    // Radix moves the focus out of a closed window on a timer
    act(() => jest.runOnlyPendingTimers())

    expect(card).toHaveFocus()
  })

  it('keeps the window open when the search results replace the catalog behind it', async () => {
    await renderCatalog()

    // A card clicked while the catalog is still shown, before the 400 ms debounce sends the search
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'girls' } })
    openCard('Show 1')
    act(() => jest.advanceTimersByTime(400))
    expect(await screen.findByText('Gilmore Girls')).toBeInTheDocument()

    expect(screen.getByRole('dialog', { name: 'Show 1' })).toBeInTheDocument()
  })

  it('puts the focus in the search field when the card the window came from is gone', async () => {
    await renderCatalog()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'girls' } })
    openCard('Show 1')
    act(() => jest.advanceTimersByTime(400))
    expect(await screen.findByText('Gilmore Girls')).toBeInTheDocument()

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    act(() => jest.runOnlyPendingTimers())

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('searchbox')).toHaveFocus()
    expect(screen.getByRole('searchbox')).toHaveValue('girls')
  })

  it('opens another show after the first one is closed', async () => {
    await renderCatalog()

    openCard('Show 1')
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    const dialog = openCard('Show 2')

    expect(dialog).toHaveAccessibleName('Show 2')
  })
})
