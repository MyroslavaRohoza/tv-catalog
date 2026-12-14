import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

export function ShowCardSkeleton() {
  return (
    <Card className="gap-3 overflow-hidden pt-0 pb-4" aria-hidden>
      <Skeleton className="aspect-[210/295] w-full rounded-none" />
      <CardHeader className="gap-1.5 px-4">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/3" />
      </CardHeader>
      <CardContent className="px-4">
        <Skeleton className="h-4 w-12" />
      </CardContent>
    </Card>
  )
}
