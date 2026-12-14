import { useState } from 'react'
import { Star } from 'lucide-react'
import type { TvShow } from '@/api/tvmaze'
import { ImagePlaceholder } from '@/components/ImagePlaceholder'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

/** A show's card; the whole card is one button that hands the show, and itself, to onSelect. */
export function ShowCard({
  show,
  onSelect,
}: {
  show: TvShow
  onSelect: (show: TvShow, button: HTMLButtonElement) => void
}) {
  const year = show.premiered ? show.premiered.slice(0, 4) : null
  const rating = show.rating?.average ?? null
  const [imageFailed, setImageFailed] = useState(false)

  return (
    // The name is the button: its ::after covers the card, so a click anywhere on it counts and Tab stops once
    <Card className="relative cursor-pointer gap-3 overflow-hidden pt-0 pb-4 transition-shadow hover:shadow-md has-[button:focus-visible]:border-ring has-[button:focus-visible]:ring-[3px] has-[button:focus-visible]:ring-ring/50">
      {show.image && !imageFailed ? (
        <img
          src={show.image.medium}
          alt=""
          loading="lazy"
          onError={() => {
            console.warn(`Не вдалося завантажити картинку «${show.name}»:`, show.image?.medium)
            setImageFailed(true)
          }}
          className="aspect-[210/295] w-full object-cover"
        />
      ) : (
        <ImagePlaceholder className="aspect-[210/295]" />
      )}
      <CardHeader className="gap-1.5 px-4">
        <CardTitle className="leading-snug">
          <button
            type="button"
            onClick={(e) => onSelect(show, e.currentTarget)}
            className="line-clamp-2 cursor-pointer text-left outline-none after:absolute after:inset-0"
          >
            {show.name}
          </button>
        </CardTitle>
        <CardDescription>{year ?? 'Рік невідомий'}</CardDescription>
      </CardHeader>
      <CardContent className="px-4 text-sm">
        {rating !== null ? (
          <span className="inline-flex items-center gap-1 font-medium">
            <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden />
            {rating.toFixed(1)}
          </span>
        ) : (
          <span className="text-muted-foreground">Немає рейтингу</span>
        )}
      </CardContent>
    </Card>
  )
}
