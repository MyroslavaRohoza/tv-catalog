import { describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react'
import App from './App'
import { jsonResponse, makeShows } from '@/test/fixtures'

/** Replaces fetch with one that never answers until the request is aborted. */
function stubPendingFetch() {
  return jest.spyOn(globalThis, 'fetch').mockImplementation(
    (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(new DOMException('The operation was aborted.', 'AbortError')),
        )
      }),
  )
}

describe('App', () => {
  it('shows 20 skeleton cards and a loading status while shows are loading', () => {
    stubPendingFetch()

    render(<App />)

    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Завантаження серіалів…')
    expect(status.querySelectorAll('[data-slot="card"]')).toHaveLength(20)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the first 20 shows once they are loaded', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(makeShows(25)))

    render(<App />)

    expect(await screen.findByText('Show 1')).toBeInTheDocument()
    expect(screen.getByText('Show 20')).toBeInTheDocument()
    expect(screen.queryByText('Show 21')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows an error alert and logs the error when the server cannot be reached', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))

    render(<App />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Не вдалося завантажити серіали')
    expect(alert).toHaveTextContent("Немає зв'язку з сервером TVmaze")
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(consoleError).toHaveBeenCalledTimes(1)
    const logged = consoleError.mock.calls[0][1] as Error
    expect(logged.message).toBe("Немає зв'язку з сервером TVmaze")
    expect((logged.cause as Error).message).toBe('Failed to fetch')
  })

  it('shows the status code in the alert when the API answers with an error status', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({}, { status: 500 }))

    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent('TVmaze API відповів зі статусом 500')
  })

  it('still shows the valid shows when the API list contains a null item', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([null, ...makeShows(20)]))

    render(<App />)

    expect(await screen.findByText('Show 1')).toBeInTheDocument()
    expect(screen.getByText('Show 20')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows placeholders, not an error, when a show has fields of the wrong type', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    const broken = { ...makeShows(1)[0], premiered: 2013, rating: { average: '8.5' }, image: 'poster.jpg' }
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([broken, ...makeShows(20).slice(1)]))

    render(<App />)

    expect(await screen.findByText('Show 1')).toBeInTheDocument()
    expect(screen.getByText('Show 20')).toBeInTheDocument()
    expect(screen.getByText('Рік невідомий')).toBeInTheDocument()
    expect(screen.getByText('Немає рейтингу')).toBeInTheDocument()
    expect(screen.getByText('Немає зображення')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the image placeholder, without a React error, when the image URL is empty', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
    const noPoster = { ...makeShows(1)[0], image: { medium: '', original: '' } }
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([noPoster]))

    const { container } = render(<App />)

    expect(await screen.findByText('Show 1')).toBeInTheDocument()
    expect(screen.getByText('Немає зображення')).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('cancels the request on unmount without reporting an error', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
    const fetchMock = stubPendingFetch()

    const { unmount } = render(<App />)
    unmount()
    await new Promise((r) => setTimeout(r, 0))

    const signal = fetchMock.mock.calls[0][1]?.signal
    expect(signal?.aborted).toBe(true)
    expect(consoleError).not.toHaveBeenCalled()
  })
})
