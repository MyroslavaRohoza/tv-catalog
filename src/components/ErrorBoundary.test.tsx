import { describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react'
import { ErrorBoundary } from './ErrorBoundary'

function Throws(): never {
  throw new Error('render failed')
}

describe('ErrorBoundary', () => {
  it('renders its children when they render fine', () => {
    render(
      <ErrorBoundary fallback={<p>fallback</p>}>
        <p>content</p>
      </ErrorBoundary>,
    )

    expect(screen.getByText('content')).toBeInTheDocument()
    expect(screen.queryByText('fallback')).not.toBeInTheDocument()
  })

  it('renders the fallback and logs the error with the component stack when a child throws', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})

    render(
      <ErrorBoundary fallback={<p>fallback</p>}>
        <Throws />
      </ErrorBoundary>,
    )

    expect(screen.getByText('fallback')).toBeInTheDocument()
    const ourLog = consoleError.mock.calls.find((call) => call[0] === 'Не вдалося показати серіали:')
    expect(ourLog?.[1]).toEqual(expect.objectContaining({ message: 'render failed' }))
    expect(ourLog?.[2]).toEqual(expect.stringContaining('Throws'))
  })
})
