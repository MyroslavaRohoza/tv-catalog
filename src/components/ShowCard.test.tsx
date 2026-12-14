import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react'
import { ShowCard } from './ShowCard'
import { makeShow } from '@/test/fixtures'

const noop = () => {}

describe('ShowCard', () => {
  it('is a button named after the show that hands this show to onSelect when clicked', () => {
    const onSelect = jest.fn()
    const show = makeShow(7, { name: 'Under the Dome' })
    render(<ShowCard show={show} onSelect={onSelect} />)

    fireEvent.click(screen.getByRole('button', { name: 'Under the Dome' }))

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith(show, screen.getByRole('button', { name: 'Under the Dome' }))
  })

  it('takes the keyboard focus as a single tab stop', () => {
    render(<ShowCard show={makeShow(7, { name: 'Under the Dome' })} onSelect={noop} />)

    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button')
  })

  it('shows the poster, name, premiere year and rating', () => {
    const { container } = render(
      <ShowCard onSelect={noop}
        show={makeShow(1, {
          name: 'Under the Dome',
          premiered: '2013-06-24',
          rating: { average: 6.5 },
          image: { medium: 'https://static.tvmaze.com/medium/1.jpg', original: 'https://static.tvmaze.com/original/1.jpg' },
        })}
      />,
    )

    expect(screen.getByText('Under the Dome')).toBeInTheDocument()
    expect(screen.getByText('2013')).toBeInTheDocument()
    expect(screen.getByText('6.5')).toBeInTheDocument()
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://static.tvmaze.com/medium/1.jpg')
  })

  it('shows the rating with one decimal place', () => {
    render(<ShowCard onSelect={noop} show={makeShow(1, { rating: { average: 8 } })} />)

    expect(screen.getByText('8.0')).toBeInTheDocument()
  })

  it('shows a rating of 0 as a number, not as missing', () => {
    render(<ShowCard onSelect={noop} show={makeShow(1, { rating: { average: 0 } })} />)

    expect(screen.getByText('0.0')).toBeInTheDocument()
    expect(screen.queryByText('Немає рейтингу')).not.toBeInTheDocument()
  })

  it('shows a placeholder instead of the poster when there is no image', () => {
    const { container } = render(<ShowCard onSelect={noop} show={makeShow(1, { image: null })} />)

    expect(screen.getByText('Немає зображення')).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })

  it('shows a placeholder when there is no premiere date', () => {
    render(<ShowCard onSelect={noop} show={makeShow(1, { premiered: null })} />)

    expect(screen.getByText('Рік невідомий')).toBeInTheDocument()
  })

  it('shows a placeholder when there is no rating', () => {
    render(<ShowCard onSelect={noop} show={makeShow(1, { rating: { average: null } })} />)

    expect(screen.getByText('Немає рейтингу')).toBeInTheDocument()
  })

  it('never prints null or undefined when every optional field is missing', () => {
    const { container } = render(
      <ShowCard onSelect={noop} show={makeShow(1, { image: null, premiered: null, rating: { average: null } })} />,
    )

    expect(container.textContent).not.toMatch(/null|undefined|NaN/)
  })

  it('swaps a poster that fails to load for the placeholder and logs a warning', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const { container } = render(
      <ShowCard onSelect={noop}
        show={makeShow(1, {
          name: 'Under the Dome',
          image: { medium: 'https://static.tvmaze.com/broken.jpg', original: '' },
        })}
      />,
    )

    fireEvent.error(container.querySelector('img')!)

    expect(screen.getByText('Немає зображення')).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0].join(' ')).toContain('Under the Dome')
    expect(warn.mock.calls[0].join(' ')).toContain('https://static.tvmaze.com/broken.jpg')
  })
})
