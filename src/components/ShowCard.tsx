import { useState } from 'react'
import { ImageOff, Star } from 'lucide-react'
import type { TvShow } from '@/api/tvmaze'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function ShowCard({ show }: { show: TvShow }) {
  const year = show.premiered ? show.premiered.slice(0, 4) : null
  const rating = show.rating?.average ?? null
  const [imageFailed, setImageFailed] = useState(false)

  return (
    <Card className="gap-3 overflow-hidden pt-0 pb-4">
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
        <div className="flex aspect-[210/295] w-full flex-col items-center justify-center gap-2 bg-muted text-muted-foreground">
          <ImageOff className="size-8" aria-hidden />
          <span className="text-sm">Немає зображення</span>
        </div>
      )}
      <CardHeader className="gap-1.5 px-4">
        <CardTitle className="line-clamp-2 leading-snug">{show.name}</CardTitle>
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
