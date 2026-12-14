import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { ShowDetailsDialog } from './ShowDetailsDialog'
import { statusLabel, yearsLabel } from '@/lib/show-details'
import type { TvShow } from '@/api/tvmaze'
import { makeTvShow } from '@/test/fixtures'

function renderDialog(show: TvShow | null, onOpenChange = jest.fn()) {
  render(<ShowDetailsDialog show={show} onOpenChange={onOpenChange} />)
  return onOpenChange
}

/** The term → value pairs of the details list. */
function rows() {
  const dialog = screen.getByRole('dialog')
  return Object.fromEntries(
    Array.from(dialog.querySelectorAll('dt')).map((dt) => [dt.textContent, dt.nextElementSibling?.textContent]),
  )
}

const allMissing: Partial<TvShow> = {
  premiered: null,
  ended: null,
  rating: { average: null },
  image: null,
  genres: [],
  status: null,
  language: null,
  network: null,
  webChannel: null,
  runtime: null,
  averageRuntime: null,
  summary: null,
  officialSite: null,
}

describe('ShowDetailsDialog', () => {
  it('renders nothing while no show is selected', () => {
    renderDialog(null)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows every detail of the selected show', () => {
    renderDialog(makeTvShow(1, { name: 'Under the Dome', rating: { average: 6.5 } }))

    const dialog = screen.getByRole('dialog', { name: 'Under the Dome' })
    expect(rows()).toEqual({
      Жанри: 'Drama, Science-Fiction',
      'Роки показу': '2013 – 2015',
      Рейтинг: '6.5',
      Статус: 'Завершено',
      Мова: 'English',
      Телеканал: 'CBS',
      'Тривалість серії': '60 хв',
    })
    expect(dialog).toHaveTextContent('A small town is cut off from the world.')
    const link = within(dialog).getByRole('link', { name: /Офіційний сайт/ })
    expect(link).toHaveAttribute('href', 'https://www.cbs.com/shows/under-the-dome/')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noreferrer')
    expect(dialog.querySelector('img')).toHaveAttribute('src', 'https://static.tvmaze.com/original/1.jpg')
  })

  it('leaves out every row whose field is missing, without any placeholder text', () => {
    renderDialog(makeTvShow(1, allMissing))

    const dialog = screen.getByRole('dialog', { name: 'Show 1' })
    expect(dialog.querySelector('dl')).toBeNull()
    expect(within(dialog).queryByRole('link')).not.toBeInTheDocument()
    expect(dialog).not.toHaveTextContent(/невідом|undefined|null|NaN|</i)
    // The image is the one field with a placeholder
    expect(within(dialog).getByText('Немає зображення')).toBeInTheDocument()
  })

  it('never prints undefined, null, NaN, tags or empty rows when only some fields are missing', () => {
    renderDialog(makeTvShow(1, { genres: [], language: null, runtime: null, averageRuntime: null, summary: null }))

    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).not.toMatch(/undefined|null|NaN|</)
    expect(Object.keys(rows())).toEqual(['Роки показу', 'Рейтинг', 'Статус', 'Телеканал'])
    for (const dd of dialog.querySelectorAll('dd')) expect(dd.textContent?.trim()).not.toBe('')
  })

  it('names the streaming service when there is no TV network', () => {
    renderDialog(makeTvShow(1, { network: null, webChannel: { name: 'Netflix' } }))

    expect(rows()).toMatchObject({ Стрімінг: 'Netflix' })
    expect(rows()).not.toHaveProperty('Телеканал')
  })

  it('falls back to the average runtime', () => {
    renderDialog(makeTvShow(1, { runtime: null, averageRuntime: 44 }))

    expect(rows()).toMatchObject({ 'Тривалість серії': '44 хв' })
  })

  it('shows a rating of 0 as a number', () => {
    renderDialog(makeTvShow(1, { rating: { average: 0 } }))

    expect(rows()).toMatchObject({ Рейтинг: '0.0' })
  })

  it('keeps the paragraphs of the summary', () => {
    renderDialog(makeTvShow(1, { summary: 'First.\n\nSecond.' }))

    expect(screen.getByText(/First\.\s+Second\./)).toHaveClass('whitespace-pre-line')
  })

  it('falls back from the original image to the medium one and then to the placeholder', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    renderDialog(makeTvShow(1))
    const dialog = screen.getByRole('dialog')

    fireEvent.error(dialog.querySelector('img')!)
    expect(dialog.querySelector('img')).toHaveAttribute('src', 'https://static.tvmaze.com/medium/1.jpg')

    fireEvent.error(dialog.querySelector('img')!)
    expect(dialog.querySelector('img')).toBeNull()
    expect(within(dialog).getByText('Немає зображення')).toBeInTheDocument()
    expect(warn).toHaveBeenCalled()
  })

  it('starts with the original image again for the next show', () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    const { rerender } = render(<ShowDetailsDialog show={makeTvShow(1, { image: null })} onOpenChange={() => {}} />)

    rerender(<ShowDetailsDialog show={makeTvShow(2)} onOpenChange={() => {}} />)

    expect(screen.getByRole('dialog').querySelector('img')).toHaveAttribute('src', 'https://static.tvmaze.com/original/2.jpg')
  })

  it('shows an error inside the window, still closable, when the details fail to render', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
    // genres that slipped past normalization make the details throw
    const onOpenChange = renderDialog(makeTvShow(1, { name: 'Under the Dome', genres: null as never }))

    const dialog = screen.getByRole('dialog', { name: 'Under the Dome' })
    expect(dialog).toHaveTextContent('Не вдалося показати деталі серіалу')
    const ourLog = consoleError.mock.calls.find((call) => call[0] === 'Не вдалося показати деталі серіалу:')
    expect(ourLog?.[1]).toBeInstanceOf(TypeError)

    fireEvent.click(within(dialog).getByRole('button', { name: 'Закрити' }))
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
  })

  it('shows the details of the next show after one failed to render', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    const { rerender } = render(
      <ShowDetailsDialog show={makeTvShow(1, { genres: null as never })} onOpenChange={() => {}} />,
    )

    rerender(<ShowDetailsDialog show={makeTvShow(2, { name: 'Glee' })} onOpenChange={() => {}} />)

    const dialog = screen.getByRole('dialog', { name: 'Glee' })
    expect(dialog).not.toHaveTextContent('Не вдалося показати деталі серіалу')
    expect(dialog).toHaveTextContent('Завершено')
  })

  it('asks to close on Escape and on the close button', () => {
    const onOpenChange = renderDialog(makeTvShow(1))

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onOpenChange).toHaveBeenLastCalledWith(false)

    onOpenChange.mockClear()
    fireEvent.click(screen.getByRole('button', { name: 'Закрити' }))
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
  })
})

describe('yearsLabel', () => {
  it.each([
    ['with an end date', { premiered: '2013-06-24', ended: '2015-09-10', status: 'Ended' }, '2013 – 2015'],
    ['still running', { premiered: '1989-12-17', ended: null, status: 'Running' }, '1989 – досі виходить'],
    ['without an end date, not running', { premiered: '2020-01-01', ended: null, status: 'To Be Determined' }, '2020'],
    ['without a premiere', { premiered: null, ended: '2015-09-10', status: 'Ended' }, null],
  ])('%s', (_label, fields, expected) => {
    expect(yearsLabel(makeTvShow(1, fields))).toBe(expected)
  })
})

describe('statusLabel', () => {
  it.each([
    ['Ended', 'Завершено'],
    ['Running', 'Виходить'],
    ['To Be Determined', 'Майбутнє невідоме'],
    ['In Development', 'У розробці'],
    ['Something New', 'Something New'],
  ])('%s → %s', (status, label) => {
    expect(statusLabel(status)).toBe(label)
  })
})
