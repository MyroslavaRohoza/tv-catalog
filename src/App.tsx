import { useEffect, useMemo, useState } from 'react'
import { AlertCircle } from 'lucide-react'
import { fetchShows, searchShows, type TvShow } from '@/api/tvmaze'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { ModeToggle } from '@/components/mode-toggle'
import { ShowCard } from '@/components/ShowCard'
import { ShowCardSkeleton } from '@/components/ShowCardSkeleton'
import { ShowDetailsDialog } from '@/components/ShowDetailsDialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'

const SHOW_COUNT = 20
const SEARCH_DELAY_MS = 400

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; shows: TvShow[] }

const gridClass = 'grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'

type Loader = (signal: AbortSignal) => Promise<TvShow[]>

/**
 * Runs load() with an abort signal and returns its state; the previous request is
 * cancelled when load changes or the component unmounts. A result is kept together
 * with the load it came from, so a new load never shows the previous one's result.
 */
function useShows(load: Loader | null, logMessage: string): State {
  const [result, setResult] = useState<{ load: Loader; state: State } | null>(null)

  useEffect(() => {
    if (!load) return
    const controller = new AbortController()
    load(controller.signal)
      .then((shows) => setResult({ load, state: { status: 'success', shows } }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        console.error(logMessage, err)
        const message = err instanceof Error ? err.message : 'Невідома помилка'
        setResult({ load, state: { status: 'error', message } })
      })
    return () => controller.abort()
  }, [load, logMessage])

  return result && result.load === load ? result.state : { status: 'loading' }
}

const loadCatalog: Loader = (signal) => fetchShows(SHOW_COUNT, signal)

/** A cleared field is taken at once, so a query typed right after it does not bring back the old results. */
const isEmpty = (query: string) => query === ''

export default function App() {
  const [query, setQuery] = useState('')
  // The show whose details are open, kept here rather than in a view: the catalog and the search
  // results replace each other on their own, and the window must stay until it is closed.
  const [selected, setSelected] = useState<TvShow | null>(null)
  // The card button the window was opened from, to put the focus back on it; the search field if it is gone
  const [opener, setOpener] = useState<HTMLButtonElement | null>(null)
  const [searchField, setSearchField] = useState<HTMLInputElement | null>(null)
  const select = (show: TvShow, button: HTMLButtonElement) => {
    setOpener(button)
    setSelected(show)
  }
  const trimmed = query.trim()
  const debounced = useDebouncedValue(trimmed, SEARCH_DELAY_MS, isEmpty)

  const catalog = useShows(loadCatalog, 'Не вдалося завантажити серіали:')
  const loadSearch = useMemo<Loader | null>(
    () => (debounced ? (signal) => searchShows(debounced, signal) : null),
    [debounced],
  )
  const search = useShows(loadSearch, 'Не вдалося знайти серіали:')

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Каталог серіалів</h1>
        <ModeToggle />
      </header>

      <Input
        ref={setSearchField}
        type="search"
        aria-label="Пошук серіалу за назвою"
        placeholder="Пошук за назвою…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="mb-6 max-w-md"
      />

      {/* Cleared field: the catalog at once. Until the first search goes out, the catalog stays too.
          A key per view and per query gives each its own ErrorBoundary, so a render error does not outlive its data. */}
      {trimmed === '' || debounced === '' ? (
        <ShowsView
          key="catalog"
          state={catalog}
          loadingText="Завантаження серіалів…"
          errorTitle="Не вдалося завантажити серіали"
          onSelect={select}
        />
      ) : (
        <ShowsView
          key={`search:${debounced}`}
          state={search}
          loadingText="Пошук серіалів…"
          errorTitle="Не вдалося знайти серіали"
          onSelect={select}
        />
      )}

      <ShowDetailsDialog
        show={selected}
        onOpenChange={(open) => !open && setSelected(null)}
        returnFocusTo={opener}
        fallbackFocus={searchField}
      />
    </main>
  )
}

function ShowsView({
  state,
  loadingText,
  errorTitle,
  onSelect,
}: {
  state: State
  loadingText: string
  errorTitle: string
  onSelect: (show: TvShow, button: HTMLButtonElement) => void
}) {
  if (state.status === 'loading') {
    return (
      <div className={gridClass} role="status" aria-busy="true">
        <span className="sr-only">{loadingText}</span>
        {Array.from({ length: SHOW_COUNT }, (_, i) => (
          <ShowCardSkeleton key={i} />
        ))}
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertTitle>{errorTitle}</AlertTitle>
        <AlertDescription>{state.message}</AlertDescription>
      </Alert>
    )
  }

  if (state.shows.length === 0) {
    return <p className="py-12 text-center text-muted-foreground">Нічого не знайдено</p>
  }

  return (
    <ErrorBoundary
      fallback={
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Не вдалося показати серіали</AlertTitle>
          <AlertDescription>Дані від TVmaze мають неочікуваний формат.</AlertDescription>
        </Alert>
      }
    >
      <div className={gridClass}>
        {state.shows.map((show) => (
          <ShowCard key={show.id} show={show} onSelect={onSelect} />
        ))}
      </div>
    </ErrorBoundary>
  )
}
