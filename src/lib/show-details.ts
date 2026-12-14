import type { TvShow } from '@/api/tvmaze'

const STATUS_LABELS: Record<string, string> = {
  Ended: 'Завершено',
  Running: 'Виходить',
  'To Be Determined': 'Майбутнє невідоме',
  'In Development': 'У розробці',
}

/** The TVmaze status in Ukrainian; a status we do not know is shown as TVmaze gives it. */
export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status
}

/** "2013 – 2015", "1989 – досі виходить" or "2020"; null without a premiere date. */
export function yearsLabel(show: Pick<TvShow, 'premiered' | 'ended' | 'status'>): string | null {
  if (!show.premiered) return null
  const start = show.premiered.slice(0, 4)
  if (show.ended) return `${start} – ${show.ended.slice(0, 4)}`
  if (show.status === 'Running') return `${start} – досі виходить`
  return start
}
