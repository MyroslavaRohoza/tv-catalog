import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

// shadcn's bg-accent is almost white in the light theme and barely shows on a white card,
// so the light theme gets a darker gray; the dark theme keeps bg-accent.
const tone = 'bg-muted-foreground/25 dark:bg-accent'

export function ShowCardSkeleton() {
  return (
    <Card className="gap-3 overflow-hidden pt-0 pb-4" aria-hidden>
      <Skeleton className={`${tone} aspect-[210/295] w-full rounded-none`} />
      <CardHeader className="gap-1.5 px-4">
        <Skeleton className={`${tone} h-4 w-3/4`} />
        <Skeleton className={`${tone} h-4 w-1/3`} />
      </CardHeader>
      <CardContent className="px-4">
        <Skeleton className={`${tone} h-4 w-12`} />
      </CardContent>
    </Card>
  )
}
