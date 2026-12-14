import { ImageOff } from 'lucide-react'
import { cn } from 'cn'

/** Stands in for a poster that is missing or failed to load. */
export function ImagePlaceholder({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex w-full flex-col items-center justify-center gap-2 bg-muted text-muted-foreground',
        className,
      )}
    >
      <ImageOff className="size-8" aria-hidden />
      <span className="text-sm">Немає зображення</span>
    </div>
  )
}
