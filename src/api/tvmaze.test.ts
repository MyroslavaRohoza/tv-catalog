import { describe, expect, it, jest } from '@jest/globals'
import { fetchShows, searchShows } from './tvmaze'
import { jsonResponse, makeShow, makeShows } from '@/test/fixtures'

/** fetchShows on a single show built with these overrides; console.warn silenced. */
async function fetchOne(overrides: Record<string, unknown>) {
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([{ ...makeShow(1), ...overrides }]))
  const [show] = await fetchShows()
  return show
}

describe('fetchShows field normalization', () => {
  it('keeps fields that have the expected format', async () => {
    const show = await fetchOne({
      premiered: '2013-06-24',
      rating: { average: 6.6 },
      image: { medium: 'https://static.tvmaze.com/m.jpg', original: 'https://static.tvmaze.com/o.jpg' },
    })

    expect(show).toEqual({
      id: 1,
      name: 'Show 1',
      premiered: '2013-06-24',
      ended: '2015-09-10',
      rating: { average: 6.6 },
      image: { medium: 'https://static.tvmaze.com/m.jpg', original: 'https://static.tvmaze.com/o.jpg' },
      genres: ['Drama'],
      status: 'Ended',
      language: 'English',
      network: null,
      webChannel: null,
      runtime: 60,
      averageRuntime: 60,
      summary: 'Summary',
      officialSite: null,
    })
  })

  it('keeps the network, web channel and official site in the expected format', async () => {
    const show = await fetchOne({
      network: { id: 2, name: 'CBS', country: { name: 'United States' } },
      webChannel: { id: 1, name: 'Netflix' },
      officialSite: 'https://www.cbs.com/shows/under-the-dome/',
    })

    expect(show.network).toEqual({ name: 'CBS' })
    expect(show.webChannel).toEqual({ name: 'Netflix' })
    expect(show.officialSite).toBe('https://www.cbs.com/shows/under-the-dome/')
  })

  it('turns the HTML summary into plain text with decoded entities and paragraph breaks', async () => {
    const show = await fetchOne({
      summary: '<p><b>Under the Dome</b> is the story of a small town &amp; its   people.</p><p>Second<br>line &lt;3</p>',
    })

    expect(show.summary).toBe('Under the Dome is the story of a small town & its people.\n\nSecond\nline <3')
  })

  it('treats a line break in the HTML source as a space, as the browser does', async () => {
    const show = await fetchOne({ summary: '<p>A small town\nis cut off.</p>\n<p>Second\r\n  paragraph<br>\nnext line</p>' })

    expect(show.summary).toBe('A small town is cut off.\n\nSecond paragraph\nnext line')
  })

  it.each([
    ['empty paragraphs', '<p></p>'],
    ['only spaces', '  <p> &nbsp; </p> '],
    ['an empty string', ''],
  ])('treats a summary of %s as missing', async (_label, summary) => {
    expect((await fetchOne({ summary })).summary).toBeNull()
  })

  it('keeps only the text genres, and an absent genre list is an empty one', async () => {
    expect((await fetchOne({ genres: ['Drama', ' ', 'Thriller'] })).genres).toEqual(['Drama', 'Thriller'])
    expect((await fetchOne({ genres: null })).genres).toEqual([])
  })

  it.each([
    ['ended', 2015, null],
    ['ended', 'later', null],
    ['status', 5, null],
    ['status', '  ', null],
    ['language', { name: 'English' }, null],
    ['genres', 'Drama', []],
    ['genres', ['Drama', 7], ['Drama']],
    ['network', 'CBS', null],
    ['network', { name: '' }, null],
    ['webChannel', { id: 1 }, null],
    ['runtime', '60', null],
    ['runtime', 0, null],
    ['runtime', true, null],
    ['averageRuntime', -5, null],
    ['summary', { text: 'x' }, null],
    ['officialSite', 'javascript:alert(1)', null],
    ['officialSite', 'not a url', null],
    ['officialSite', 42, null],
  ])('treats %s given as %p as missing and warns about it', async (field, value, expected) => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([{ ...makeShow(1), [field]: value }]))

    const [show] = await fetchShows()

    expect(show[field as keyof typeof show]).toEqual(expected)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][1]).toEqual([{ id: 1, fields: [field] }])
  })

  it('uses the medium image when there is no original, and the original when there is no medium', async () => {
    expect((await fetchOne({ image: { medium: 'https://m.jpg', original: null } })).image).toEqual({
      medium: 'https://m.jpg',
      original: 'https://m.jpg',
    })
    expect((await fetchOne({ image: { original: 'https://o.jpg' } })).image).toEqual({
      medium: 'https://o.jpg',
      original: 'https://o.jpg',
    })
    expect((await fetchOne({ image: { medium: '   ', original: 'https://o.jpg' } })).image).toEqual({
      medium: 'https://o.jpg',
      original: 'https://o.jpg',
    })
  })

  it('keeps a rating of 0', async () => {
    expect((await fetchOne({ rating: { average: 0 } })).rating).toEqual({ average: 0 })
  })

  it.each([
    ['a number', 2013],
    ['text that is not a date', 'soon'],
    ['an object', { year: 2013 }],
  ])('treats a premiere date given as %s as missing', async (_label, premiered) => {
    expect((await fetchOne({ premiered })).premiered).toBeNull()
  })

  it.each([
    ['a text rating', { average: '8.5' }],
    ['null instead of the rating object', null],
    ['a bare number instead of the rating object', 8.5],
  ])('treats %s as a missing rating', async (_label, rating) => {
    expect((await fetchOne({ rating })).rating).toEqual({ average: null })
  })

  it.each([
    ['a text instead of the image object', 'https://static.tvmaze.com/m.jpg'],
    ['an image with numeric URLs', { medium: 5, original: 6 }],
    ['an image without any URL', {}],
    ['an image with empty URLs', { medium: '', original: '' }],
    ['an image with blank URLs', { medium: '   ', original: ' ' }],
  ])('treats %s as a missing image', async (_label, image) => {
    expect((await fetchOne({ image })).image).toBeNull()
  })

  it('warns about an image with an empty medium URL', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([makeShow(1, { image: { medium: '', original: '' } })]))

    await fetchShows()

    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][1]).toEqual([{ id: 1, fields: ['image'] }])
  })

  it.each([
    ['an empty name', ''],
    ['a blank name', '   '],
  ])('skips a record with %s and warns about it', async (_label, name) => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const nameless = { ...makeShow(1), name }
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([nameless, makeShow(2)]))

    const shows = await fetchShows()

    expect(shows.map((s) => s.id)).toEqual([2])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('пропущено 1 запис')
    expect(warn.mock.calls[0][1]).toEqual([nameless])
  })

  it('warns which records had fields in an unexpected format', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse([makeShow(1, { premiered: 2013 as never, rating: { average: '8.5' as never } }), makeShow(2)]),
    )

    await fetchShows()

    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('1 запис')
    expect(warn.mock.calls[0][1]).toEqual([{ id: 1, fields: ['premiered', 'rating'] }])
  })

  it('does not warn about fields that are simply missing', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse([
        makeShow(1, {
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
        }),
      ]),
    )

    await fetchShows()

    expect(warn).not.toHaveBeenCalled()
  })
})

describe('fetchShows warning wording', () => {
  it.each([
    [1, 'пропущено 1 запис у'],
    [2, 'пропущено 2 записи у'],
    [4, 'пропущено 4 записи у'],
    [5, 'пропущено 5 записів у'],
    [11, 'пропущено 11 записів у'],
    [21, 'пропущено 21 запис у'],
    [22, 'пропущено 22 записи у'],
  ])('uses the right form of «запис» for %i skipped records', async (count, phrase) => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const broken = Array.from({ length: count }, () => null)
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([...broken, ...makeShows(1)]))

    await fetchShows()

    expect(warn.mock.calls[0][0]).toContain(phrase)
  })
})

describe('fetchShows', () => {
  it('requests the first page of /shows', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(makeShows(3)))

    await fetchShows()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.tvmaze.com/shows?page=0')
  })

  it('returns only the first 20 shows, in API order', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(makeShows(25)))

    const shows = await fetchShows()

    expect(shows).toHaveLength(20)
    expect(shows[0].name).toBe('Show 1')
    expect(shows[19].name).toBe('Show 20')
  })

  it('passes the abort signal to fetch', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(makeShows(1)))
    const controller = new AbortController()

    await fetchShows(20, controller.signal)

    expect(fetchMock.mock.calls[0][1]).toEqual({ signal: controller.signal })
  })

  it('throws an error with the status code when the API answers with an error status', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ name: 'Not Found' }, { status: 404 }))

    await expect(fetchShows()).rejects.toThrow('TVmaze API відповів зі статусом 404')
  })

  it('turns a network failure into a Ukrainian error and keeps the original as cause', async () => {
    const networkError = new TypeError('Failed to fetch')
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(networkError)

    const error = await fetchShows().catch((e: unknown) => e)

    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe("Немає зв'язку з сервером TVmaze")
    expect((error as Error).cause).toBe(networkError)
  })

  it('rethrows the abort error unchanged when the request was cancelled', async () => {
    const controller = new AbortController()
    const abortError = new DOMException('The operation was aborted.', 'AbortError')
    jest.spyOn(globalThis, 'fetch').mockImplementation(() => {
      controller.abort()
      return Promise.reject(abortError)
    })

    await expect(fetchShows(20, controller.signal)).rejects.toBe(abortError)
  })

  it('rethrows the abort error unchanged when the request is cancelled while the body is being read', async () => {
    const controller = new AbortController()
    const abortError = new DOMException('The operation was aborted.', 'AbortError')
    const response = jsonResponse(makeShows(1))
    jest.spyOn(response, 'json').mockImplementation(() => {
      controller.abort()
      return Promise.reject(abortError)
    })
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(response)

    await expect(fetchShows(20, controller.signal)).rejects.toBe(abortError)
  })

  it('skips items without a numeric id or a text name and still returns 20 valid shows', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    const broken = [null, 'show', { id: '7', name: 'String id' }, { id: 8 }]
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([...broken, ...makeShows(25)]))

    const shows = await fetchShows()

    expect(shows).toHaveLength(20)
    expect(shows[0].name).toBe('Show 1')
    expect(shows[19].name).toBe('Show 20')
  })

  it('logs a warning with the skipped items', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const broken = [null, { id: 8 }]
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([...broken, ...makeShows(3)]))

    await fetchShows()

    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('2')
    expect(warn.mock.calls[0][1]).toEqual([null, { id: 8 }])
  })

  it('does not warn when every item is valid', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(makeShows(3)))

    await fetchShows()

    expect(warn).not.toHaveBeenCalled()
  })

  it('reports a body that is not JSON as an invalid response', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('<!doctype html><html></html>', { status: 200 }))

    await expect(fetchShows()).rejects.toThrow('Некоректна відповідь від TVmaze')
  })

  it('reports JSON that is not a list as an invalid response', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ shows: [] }))

    await expect(fetchShows()).rejects.toThrow('Некоректна відповідь від TVmaze')
  })
})

/** Search results in the shape GET /search/shows returns: { score, show }. */
function searchResults(ids: number[]) {
  return ids.map((id, i) => ({ score: 1 - i / 10, show: makeShow(id) }))
}

describe('searchShows', () => {
  it('requests /search/shows with the query encoded', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([]))

    await searchShows('girls & boys')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.tvmaze.com/search/shows?q=girls%20%26%20boys')
  })

  it('unwraps { score, show } and keeps the API order', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(searchResults([5, 2, 9])))

    const shows = await searchShows('show')

    expect(shows.map((s) => s.id)).toEqual([5, 2, 9])
    expect(shows[0]).toMatchObject({
      id: 5,
      name: 'Show 5',
      premiered: '2013-06-24',
      rating: { average: 6.6 },
      image: { medium: 'https://static.tvmaze.com/medium/5.jpg', original: 'https://static.tvmaze.com/original/5.jpg' },
      // The detail fields come with the search result too, no extra request needed
      genres: ['Drama'],
      status: 'Ended',
      summary: 'Summary',
    })
  })

  it('returns an empty list when nothing is found', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([]))

    await expect(searchShows('qwertyzxcv')).resolves.toEqual([])
  })

  it('normalizes fields of the found shows', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse([{ score: 1, show: makeShow(1, { premiered: 2013 as never }) }]))

    const [show] = await searchShows('show')

    expect(show.premiered).toBeNull()
  })

  it('skips results without a valid show and warns about them', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const broken = [null, { score: 1 }, { score: 1, show: { id: 8 } }]
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([...broken, ...searchResults([1])]))

    const shows = await searchShows('show')

    expect(shows.map((s) => s.id)).toEqual([1])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('пропущено 3 записи')
  })

  it('passes the abort signal to fetch', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([]))
    const controller = new AbortController()

    await searchShows('show', controller.signal)

    expect(fetchMock.mock.calls[0][1]).toEqual({ signal: controller.signal })
  })

  it('throws the same errors as fetchShows', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse({}, { status: 429 }))
    await expect(searchShows('show')).rejects.toThrow('TVmaze API відповів зі статусом 429')

    jest.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await expect(searchShows('show')).rejects.toThrow("Немає зв'язку з сервером TVmaze")

    jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('<html></html>', { status: 200 }))
    await expect(searchShows('show')).rejects.toThrow('Некоректна відповідь від TVmaze')
  })

  it('rethrows the abort error unchanged when the request was cancelled', async () => {
    const controller = new AbortController()
    const abortError = new DOMException('The operation was aborted.', 'AbortError')
    jest.spyOn(globalThis, 'fetch').mockImplementation(() => {
      controller.abort()
      return Promise.reject(abortError)
    })

    await expect(searchShows('show', controller.signal)).rejects.toBe(abortError)
  })
})
