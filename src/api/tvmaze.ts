const API_URL = 'https://api.tvmaze.com/shows?page=0'
const SEARCH_URL = 'https://api.tvmaze.com/search/shows?q='

export interface TvShow {
  id: number
  name: string
  premiered: string | null
  rating: { average: number | null }
  image: { medium: string; original: string } | null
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

  const premiered = check(
    'premiered',
    typeof raw.premiered === 'string' && /^\d{4}-/.test(raw.premiered) ? raw.premiered : null,
  )

  // The rating is nested: { average: number | null }. Either level may be off.
  const givenAverage = isObject(raw.rating) ? raw.rating.average : raw.rating
  const average = check(
    'rating',
    isObject(raw.rating) && typeof givenAverage === 'number' && Number.isFinite(givenAverage) ? givenAverage : null,
    givenAverage,
  )

  const image = check(
    'image',
    // An empty src never loads or fails (React drops it), so onError could not show the placeholder
    isObject(raw.image) && isNonBlank(raw.image.medium)
      ? { medium: raw.image.medium, original: typeof raw.image.original === 'string' ? raw.image.original : raw.image.medium }
      : null,
  )

  return { show: { id: raw.id, name: raw.name, premiered, rating: { average }, image }, badFields }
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
