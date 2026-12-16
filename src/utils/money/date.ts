export function dateInputValue(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function isoToday(): string {
  return new Date().toISOString().slice(0, 10)
}

export function dateDaysAgo(days: number, from = new Date()): string {
  const date = new Date(from)
  date.setDate(date.getDate() - days)
  return dateInputValue(date)
}

export function daysBetween(start: string, end: string): number {
  const left = new Date(`${start}T00:00:00Z`).getTime()
  const right = new Date(`${end}T00:00:00Z`).getTime()
  if (!Number.isFinite(left) || !Number.isFinite(right) || right < left) return 0
  return Math.floor((right - left) / 86_400_000) + 1
}
