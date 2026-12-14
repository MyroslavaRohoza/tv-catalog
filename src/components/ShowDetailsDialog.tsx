import { useState, type ReactNode } from 'react'
import { ExternalLink, Star } from 'lucide-react'
import type { TvShow } from '@/api/tvmaze'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { ImagePlaceholder } from '@/components/ImagePlaceholder'
import { statusLabel, yearsLabel } from '@/lib/show-details'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/**
 * The details of the selected show in a modal window; closed while show is null.
 * onOpenChange(false) comes from the close button, Escape and a click outside the window.
 * On close the focus goes back to returnFocusTo (Radix does that only for a DialogTrigger, which this window has none of),
 * or to fallbackFocus once returnFocusTo has left the page.
 */
export function ShowDetailsDialog({
  show,
  onOpenChange,
  returnFocusTo,
  fallbackFocus,
}: {
  show: TvShow | null
  onOpenChange: (open: boolean) => void
  returnFocusTo?: HTMLElement | null
  fallbackFocus?: HTMLElement | null
}) {
  // Keep the last show while the window plays its closing animation
  const [shown, setShown] = useState(show)
  if (show && show !== shown) setShown(show)

  return (
    <Dialog open={show !== null} onOpenChange={onOpenChange}>
      {shown && (
        <DialogContent
          className="max-h-[90vh] overflow-y-auto sm:max-w-3xl"
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            // The card may be gone by now (the search results replaced the catalog): then the fallback
            const target = returnFocusTo?.isConnected ? returnFocusTo : fallbackFocus
            target?.focus()
          }}
        >
          {/* A key per show, so the image fallback and the error boundary start over for each show.
              The boundary keeps a render error inside the window: the page behind it stays. */}
          <ErrorBoundary
            key={shown.id}
            logMessage="Не вдалося показати деталі серіалу:"
            fallback={
              <DialogHeader className="pr-6">
                <DialogTitle className="text-2xl leading-tight">{shown.name}</DialogTitle>
                <DialogDescription>Не вдалося показати деталі серіалу.</DialogDescription>
              </DialogHeader>
            }
          >
            <ShowDetails show={shown} />
          </ErrorBoundary>
        </DialogContent>
      )}
    </Dialog>
  )
}

function ShowDetails({ show }: { show: TvShow }) {
  const channel = show.network
    ? { label: 'Телеканал', name: show.network.name }
    : show.webChannel
      ? { label: 'Стрімінг', name: show.webChannel.name }
      : null
  const minutes = show.runtime ?? show.averageRuntime
  const rating = show.rating.average
  const years = yearsLabel(show)

  const rows: [string, ReactNode][] = []
  if (show.genres.length > 0) rows.push(['Жанри', show.genres.join(', ')])
  if (years) rows.push(['Роки показу', years])
  if (rating !== null) {
    rows.push([
      'Рейтинг',
      <span key="rating" className="inline-flex items-center gap-1 font-medium">
        <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden />
        {rating.toFixed(1)}
      </span>,
    ])
  }
  if (show.status) rows.push(['Статус', statusLabel(show.status)])
  if (show.language) rows.push(['Мова', show.language])
  if (channel) rows.push([channel.label, channel.name])
  if (minutes !== null) rows.push(['Тривалість серії', `${minutes} хв`])

  return (
    <div className="grid gap-6 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Poster show={show} />
      <div className="flex min-w-0 flex-col gap-4">
        <DialogHeader className="pr-6">
          <DialogTitle className="text-2xl leading-tight">{show.name}</DialogTitle>
          <DialogDescription className="sr-only">Деталі серіалу</DialogDescription>
        </DialogHeader>

        {rows.length > 0 && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            {rows.map(([term, value]) => (
              <div key={term} className="contents">
                <dt className="text-muted-foreground">{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}

        {show.summary && <p className="text-sm leading-relaxed whitespace-pre-line">{show.summary}</p>}

        {show.officialSite && (
          <a
            href={show.officialSite}
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-fit items-center gap-1 text-sm font-medium text-primary underline underline-offset-4 hover:no-underline"
          >
            Офіційний сайт
            <ExternalLink className="size-4" aria-hidden />
          </a>
        )}
      </div>
    </div>
  )
}

/** The original image, then the medium one if it fails, then the placeholder. */
function Poster({ show }: { show: TvShow }) {
  const sources = show.image ? [...new Set([show.image.original, show.image.medium])] : []
  const [failed, setFailed] = useState(0)
  const src = sources[failed]

  if (!src) return <ImagePlaceholder className="aspect-[210/295] rounded-md" />
  return (
    <img
      src={src}
      alt=""
      onError={() => {
        console.warn(`Не вдалося завантажити картинку «${show.name}»:`, src)
        setFailed((n) => n + 1)
      }}
      className="aspect-[210/295] w-full rounded-md bg-muted object-cover"
    />
  )
}
