import { useEffect, useState } from 'react'
import { AlertCircle } from 'lucide-react'
import { fetchShows, type TvShow } from '@/api/tvmaze'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { ShowCard } from '@/components/ShowCard'
import { ShowCardSkeleton } from '@/components/ShowCardSkeleton'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

const SHOW_COUNT = 20

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; shows: TvShow[] }

const gridClass = 'grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'

export default function App() {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    fetchShows(SHOW_COUNT, controller.signal)
      .then((shows) => setState({ status: 'success', shows }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        console.error('Не вдалося завантажити серіали:', err)
        const message = err instanceof Error ? err.message : 'Невідома помилка'
        setState({ status: 'error', message })
      })
    return () => controller.abort()
  }, [])

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Каталог серіалів</h1>

      {state.status === 'loading' && (
        <div className={gridClass} role="status" aria-busy="true">
          <span className="sr-only">Завантаження серіалів…</span>
          {Array.from({ length: SHOW_COUNT }, (_, i) => (
            <ShowCardSkeleton key={i} />
          ))}
        </div>
      )}

      {state.status === 'error' && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Не вдалося завантажити серіали</AlertTitle>
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      )}

      {state.status === 'success' && (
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
              <ShowCard key={show.id} show={show} />
            ))}
          </div>
        </ErrorBoundary>
      )}
    </main>
  )
}
