// Local-time period boundaries. Weeks start on Monday (Chinese convention).

export type Period = "day" | "week" | "month" | "all"

export function startOfDay(input: Date | number = new Date()): Date {
  const d = new Date(input)
  d.setHours(0, 0, 0, 0)
  return d
}

export function startOfWeek(input: Date | number = new Date(), weekStartsOn = 1): Date {
  const d = startOfDay(input)
  const day = (d.getDay() - weekStartsOn + 7) % 7
  d.setDate(d.getDate() - day)
  return d
}

export function startOfMonth(input: Date | number = new Date()): Date {
  const d = startOfDay(input)
  d.setDate(1)
  return d
}

export function addDays(input: Date | number, days: number): Date {
  const d = new Date(input)
  d.setDate(d.getDate() + days)
  return d
}

export function dateKey(input: Date | number): string {
  const d = new Date(input)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function lastDays(now: Date | number, count: number): string[] {
  const result: string[] = []
  for (let i = count - 1; i >= 0; i--) {
    result.push(dateKey(addDays(startOfDay(now), -i)))
  }
  return result
}

export function fmtDateShort(input: Date | number): string {
  const d = new Date(input)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function periodRange(period: Period, now: Date | number = new Date()): string {
  if (period === "all") return "全部时间"
  const today = startOfDay(now)
  if (period === "day") return fmtDateShort(today)
  if (period === "week") {
    const start = startOfWeek(today)
    return `${fmtDateShort(start)} ~ ${fmtDateShort(addDays(start, 6))}`
  }
  const start = startOfMonth(today)
  const end = addDays(startOfMonth(addDays(start, 31)), -1)
  return `${fmtDateShort(start)} ~ ${fmtDateShort(end)}`
}

export function nowLabel(now: Date | number = new Date()): string {
  const d = new Date(now)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
