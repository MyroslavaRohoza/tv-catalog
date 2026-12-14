const API_URL = 'https://api.tvmaze.com/shows?page=0'
const SEARCH_URL = 'https://api.tvmaze.com/search/shows?q='

export interface TvShow {
  id: number
  name: string
  premiered: string | null
  ended: string | null
  rating: { average: number | null }
  image: { medium: string; original: string } | null
  /** Empty when TVmaze gives none. */
  genres: string[]
  status: string | null
  language: string | null
  network: { name: string } | null
  webChannel: { name: string } | null
  /** Minutes per episode. */
  runtime: number | null
  averageRuntime: number | null
  /** Plain text: tags removed, entities decoded, paragraphs separated by a blank line. */
  summary: string | null
  /** An http(s) URL. */
  officialSite: string | null
}

export async function fetchShows(limit = 20, signal?: AbortSignal): Promise<TvShow[]> {
  return toShows(await requestArray(API_URL, signal), limit)
}

/** Shows whose name matches the query, in the order TVmaze ranks them (by score). */
export async function searchShows(query: string, signal?: AbortSignal): Promise<TvShow[]> {
  const results = await requestArray(`${SEARCH_URL}${encodeURIComponent(query)}`, signal)
  // Each result is { score, show }; one without a show object is passed on as is and skipped by toShows
  return toShows(results.map((item) => (isObject(item) && isObject(item.show) ? item.show : item)))
}

/** GET url and return its JSON body, which must be an array; errors are in Ukrainian, an abort is rethrown as is. */
async function requestArray(url: string, signal?: AbortSignal): Promise<unknown[]> {
  let res: Response
  try {
    res = await fetch(url, { signal })
  } catch (err) {
    if (signal?.aborted) throw err
    throw new Error("Немає зв'язку з сервером TVmaze", { cause: err })
  }
  if (!res.ok) {
    throw new Error(`TVmaze API відповів зі статусом ${res.status}`)
  }
  let data: unknown
  try {
    data = await res.json()
  } catch (err) {
    if (signal?.aborted) throw err
    throw new Error('Некоректна відповідь від TVmaze', { cause: err })
  }
  if (!Array.isArray(data)) {
    throw new Error('Некоректна відповідь від TVmaze')
  }
  return data
}

/** Keeps the items a card can show (at most limit), normalized, and warns about the rest. */
function toShows(data: unknown[], limit = Infinity): TvShow[] {
  const records = data.filter(isRecord)
  if (records.length < data.length) {
    const skipped = data.filter((item) => !isRecord(item))
    console.warn(`TVmaze: пропущено ${countRecords(skipped.length)} у неочікуваному форматі:`, skipped)
  }

  const shows = records.slice(0, limit).map(normalize)
  const malformed = shows.filter((s) => s.badFields.length > 0).map((s) => ({ id: s.show.id, fields: s.badFields }))
  if (malformed.length > 0) {
    console.warn(
      `TVmaze: поля в неочікуваному форматі показано як відсутні (${countRecords(malformed.length)}):`,
      malformed,
    )
  }
  return shows.map((s) => s.show)
}

type RawRecord = Record<string, unknown> & { id: number; name: string }

/** The minimum a card needs to render and be keyed: a numeric id and a non-blank name. */
function isRecord(item: unknown): item is RawRecord {
  if (typeof item !== 'object' || item === null) return false
  const { id, name } = item as Record<string, unknown>
  return typeof id === 'number' && isNonBlank(name)
}

/** A string with something other than whitespace in it. */
function isNonBlank(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

/**
 * Keeps only the fields the app shows, each in its expected type. A field in any
 * other format becomes "missing", so the card shows its placeholder instead of
 * failing; such fields are listed in badFields (plain null/absent ones are not).
 */
function normalize(raw: RawRecord): { show: TvShow; badFields: string[] } {
  const badFields: string[] = []
  /** Returns value; if it is null although something was given, records the field. */
  const check = <T>(field: string, value: T | null, given: unknown = raw[field]): T | null => {
    if (value === null && given != null) badFields.push(field)
    return value
  }

  const date = (field: string) =>
    check(field, typeof raw[field] === 'string' && /^\d{4}-/.test(raw[field]) ? raw[field] : null)
  const text = (field: string) => check(field, isNonBlank(raw[field]) ? raw[field] : null)
  const minutes = (field: string) => {
    const value = raw[field]
    return check(field, typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null)
  }
  const channel = (field: string) => {
    const value = raw[field]
    return check(field, isObject(value) && isNonBlank(value.name) ? { name: value.name } : null)
  }

  const premiered = date('premiered')

  // The rating is nested: { average: number | null }. Either level may be off.
  const givenAverage = isObject(raw.rating) ? raw.rating.average : raw.rating
  const average = check(
    'rating',
    isObject(raw.rating) && typeof givenAverage === 'number' && Number.isFinite(givenAverage) ? givenAverage : null,
    givenAverage,
  )

  // An empty src never loads or fails (React drops it), so onError could not show the placeholder.
  // Either size stands in for the other one.
  const medium = isObject(raw.image) && isNonBlank(raw.image.medium) ? raw.image.medium : null
  const original = isObject(raw.image) && isNonBlank(raw.image.original) ? raw.image.original : null
  const image = check('image', medium ?? original ? { medium: (medium ?? original)!, original: (original ?? medium)! } : null)

  // Genres: the text items of a list; a list with other items keeps its text ones and is reported
  const genres = Array.isArray(raw.genres) ? raw.genres.filter(isNonBlank) : []
  if (raw.genres != null && (!Array.isArray(raw.genres) || raw.genres.some((g) => typeof g !== 'string'))) {
    badFields.push('genres')
  }

  // A summary that is text but holds no words (say "<p></p>") is simply missing, not malformed
  const summary =
    typeof raw.summary === 'string' ? htmlToText(raw.summary) : check<string>('summary', null)

  const show: TvShow = {
    id: raw.id,
    name: raw.name,
    premiered,
    ended: date('ended'),
    rating: { average },
    image,
    genres,
    status: text('status'),
    language: text('language'),
    network: channel('network'),
    webChannel: channel('webChannel'),
    runtime: minutes('runtime'),
    averageRuntime: minutes('averageRuntime'),
    summary,
    officialSite: check('officialSite', isWebUrl(raw.officialSite) ? raw.officialSite : null),
  }
  return { show, badFields }
}

/** An absolute http: or https: URL, so a link never runs javascript: or the like. */
function isWebUrl(value: unknown): value is string {
  if (!isNonBlank(value)) return false
  try {
    const { protocol } = new URL(value)
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * The text of an HTML fragment: tags dropped, entities decoded, runs of spaces collapsed,
 * <br> as a line break and block elements (<p>, <div>, <li>…) as paragraphs. Null when no text is left.
 * DOMParser builds an inert document: no scripts run, no images load.
 */
function htmlToText(html: string): string | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  // A line break in the HTML source is plain whitespace, as in the browser; collapse it first,
  // so every \n left is one of the breaks inserted below
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    node.nodeValue = node.nodeValue!.replace(/[ \t\n\r\f]+/g, ' ')
  }
  doc.querySelectorAll('br').forEach((br) => br.replaceWith('\n'))
  doc.querySelectorAll('p, div, li, h1, h2, h3, h4, h5, h6, blockquote').forEach((block) => {
    block.prepend('\n\n')
    block.append('\n\n')
  })
  const text = (doc.body.textContent ?? '')
    .split(/\n{2,}/)
    .map((paragraph) =>
      paragraph
        .split('\n')
        .map((line) => line.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join('\n'),
    )
    .filter(Boolean)
    .join('\n\n')
  return text || null
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

const pluralRules = new Intl.PluralRules('uk')
const RECORD_FORMS: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'запис', few: 'записи', many: 'записів' }

/** "1 запис", "2 записи", "5 записів", "21 запис"… */
function countRecords(n: number): string {
  return `${n} ${RECORD_FORMS[pluralRules.select(n)] ?? 'записів'}`
}
