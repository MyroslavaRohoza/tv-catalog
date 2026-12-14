import type { TvShow } from '@/api/tvmaze'

/**
 * One show from GET /shows, in the full shape TVmaze returns
 * (the app reads only some of these fields).
 */
export function makeShow(id: number, overrides: Partial<TvShow> = {}) {
  return {
    id,
    url: `https://www.tvmaze.com/shows/${id}/show-${id}`,
    name: `Show ${id}`,
    type: 'Scripted',
    language: 'English',
    genres: ['Drama'],
    status: 'Ended',
    runtime: 60,
    averageRuntime: 60,
    premiered: '2013-06-24',
    ended: '2015-09-10',
    officialSite: null,
    schedule: { time: '22:00', days: ['Thursday'] },
    rating: { average: 6.6 },
    weight: 98,
    network: null,
    webChannel: null,
    dvdCountry: null,
    externals: { tvrage: null, thetvdb: null, imdb: null },
    image: {
      medium: `https://static.tvmaze.com/medium/${id}.jpg`,
      original: `https://static.tvmaze.com/original/${id}.jpg`,
    },
    summary: '<p>Summary</p>',
    updated: 1704794065,
    _links: { self: { href: `https://api.tvmaze.com/shows/${id}` } },
    ...overrides,
  }
}

/** Shows with ids 1..count. */
export function makeShows(count: number) {
  return Array.from({ length: count }, (_, i) => makeShow(i + 1))
}

/** A fetch stub that answers with this body as JSON. */
export function jsonResponse(body: unknown, init: ResponseInit = { status: 200 }) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** One show as the app holds it after normalization (plain-text summary, every field set). */
export function makeTvShow(id: number, overrides: Partial<TvShow> = {}): TvShow {
  return {
    id,
    name: `Show ${id}`,
    premiered: '2013-06-24',
    ended: '2015-09-10',
    rating: { average: 6.6 },
    image: {
      medium: `https://static.tvmaze.com/medium/${id}.jpg`,
      original: `https://static.tvmaze.com/original/${id}.jpg`,
    },
    genres: ['Drama', 'Science-Fiction'],
    status: 'Ended',
    language: 'English',
    network: { name: 'CBS' },
    webChannel: null,
    runtime: 60,
    averageRuntime: 60,
    summary: 'A small town is cut off from the world.',
    officialSite: 'https://www.cbs.com/shows/under-the-dome/',
    ...overrides,
  }
}
