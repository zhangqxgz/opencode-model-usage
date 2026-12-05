import { loadRows, type UsageRow } from "./db"
import {
  addDays,
  dateKey,
  lastDays,
  startOfDay,
  startOfMonth,
  startOfWeek,
  type Period,
} from "./time"

export type Bucket = {
  tokens: number
  nonCache: number
  input: number
  output: number
  reasoning: number
  cacheRead: number
  cacheWrite: number
  cost: number
  requests: number
}

export type ModelUsage = {
  key: string
  providerID: string
  modelID: string
  providers: string[]
  buckets: Record<Period, Bucket>
  daily: Record<string, Bucket>
}

export type Snapshot = {
  models: ModelUsage[]
  totals: Record<Period, Bucket>
  days: string[]
  now: number
  generatedAt: number
  allLoaded: boolean
}

export const PERIODS: Period[] = ["day", "week", "month", "all"]

export function emptyBucket(): Bucket {
  return {
    tokens: 0,
    nonCache: 0,
    input: 0,
    output: 0,
    reasoning: 0,
    cacheRead: 0,
    cacheWrite: 0,
    cost: 0,
    requests: 0,
  }
}

export function emptyPeriodBuckets(): Record<Period, Bucket> {
  return {
    day: emptyBucket(),
    week: emptyBucket(),
    month: emptyBucket(),
    all: emptyBucket(),
  }
}

export function emptyTotals(): Record<Period, Bucket> {
  return emptyPeriodBuckets()
}

export function addRow(bucket: Bucket, row: UsageRow): void {
  const tokens =
    row.input + row.output + row.reasoning + row.cacheRead + row.cacheWrite
  bucket.tokens += tokens
  bucket.nonCache += row.input + row.output + row.reasoning
  bucket.input += row.input
  bucket.output += row.output
  bucket.reasoning += row.reasoning
  bucket.cacheRead += row.cacheRead
  bucket.cacheWrite += row.cacheWrite
  bucket.cost += row.cost
  bucket.requests += 1
}

export function addBucket(target: Bucket, source: Bucket): void {
  target.tokens += source.tokens
  target.nonCache += source.nonCache
  target.input += source.input
  target.output += source.output
  target.reasoning += source.reasoning
  target.cacheRead += source.cacheRead
  target.cacheWrite += source.cacheWrite
  target.cost += source.cost
  target.requests += source.requests
}

export function mergeBuckets(buckets: Bucket[]): Bucket {
  const result = emptyBucket()
  for (const bucket of buckets) addBucket(result, bucket)
  return result
}

export function buildSnapshot(
  rows: UsageRow[],
  options: { now?: Date | number; all?: boolean } = {},
): Snapshot {
  const now = new Date(options.now ?? Date.now())
  const dayStart = startOfDay(now).getTime()
  const weekStart = startOfWeek(now).getTime()
  const monthStart = startOfMonth(now).getTime()
  const days = lastDays(now, 7)
  const daySet = new Set(days)
  const models = new Map<string, ModelUsage>()

  for (const row of rows) {
    if (!row.modelID) continue
    let model = models.get(row.modelID)
    if (!model) {
      model = {
        key: row.modelID,
        providerID: row.providerID,
        modelID: row.modelID,
        providers: [],
        buckets: emptyPeriodBuckets(),
        daily: {},
      }
      models.set(row.modelID, model)
    }
    if (!model.providers.includes(row.providerID)) {
      model.providers.push(row.providerID)
    }

    if (row.ts >= dayStart) addRow(model.buckets.day, row)
    if (row.ts >= weekStart) addRow(model.buckets.week, row)
    if (row.ts >= monthStart) addRow(model.buckets.month, row)
    if (options.all) addRow(model.buckets.all, row)

    const key = dateKey(row.ts)
    if (daySet.has(key)) {
      if (!model.daily[key]) model.daily[key] = emptyBucket()
      addRow(model.daily[key], row)
    }
  }

  const totals = emptyTotals()
  for (const model of models.values()) {
    for (const period of PERIODS) addBucket(totals[period], model.buckets[period])
  }

  return {
    models: [...models.values()],
    totals,
    days,
    now: now.getTime(),
    generatedAt: Date.now(),
    allLoaded: options.all === true,
  }
}

function sidebarSortValue(model: ModelUsage): number {
  return (
    model.buckets.month.tokens ||
    model.buckets.week.tokens ||
    model.buckets.day.tokens ||
    model.buckets.all.tokens
  )
}

export function sortModelsForSidebar(models: ModelUsage[]): ModelUsage[] {
  return [...models].sort(
    (a, b) =>
      sidebarSortValue(b) - sidebarSortValue(a) ||
      a.modelID.localeCompare(b.modelID),
  )
}

export function sortModelsByPeriod(models: ModelUsage[], period: Period): ModelUsage[] {
  return [...models].sort(
    (a, b) =>
      b.buckets[period].tokens - a.buckets[period].tokens ||
      sidebarSortValue(b) - sidebarSortValue(a) ||
      a.modelID.localeCompare(b.modelID),
  )
}

export function sidebarRows(
  snapshot: Snapshot,
  limit = 4,
): { models: ModelUsage[]; other?: ModelUsage } {
  const sorted = sortModelsForSidebar(snapshot.models).filter((model) =>
    Boolean(
      model.buckets.month.tokens ||
        model.buckets.week.tokens ||
        model.buckets.day.tokens ||
        model.buckets.all.tokens,
    ),
  )
  const top = sorted.slice(0, limit)
  const rest = sorted.slice(limit)
  if (rest.length === 0) return { models: top }

  const other: ModelUsage = {
    key: "__other",
    providerID: "",
    modelID: "__other",
    providers: [],
    buckets: emptyPeriodBuckets(),
    daily: {},
  }
  for (const model of rest) {
    for (const period of PERIODS) addBucket(other.buckets[period], model.buckets[period])
  }
  return { models: top, other }
}

const cache: Record<string, { at: number; snapshot: Snapshot }> = {}

export async function loadSnapshot(options: {
  all?: boolean
  now?: Date | number
  force?: boolean
} = {}): Promise<Snapshot> {
  const key = options.all ? "all" : "recent"
  const useCache = options.now === undefined
  if (useCache && !options.force && cache[key] && Date.now() - cache[key].at < 5000) {
    return cache[key].snapshot
  }

  const now = new Date(options.now ?? Date.now())
  const sparkStart = addDays(startOfDay(now), -6).getTime()
  const weekStart = startOfWeek(now).getTime()
  const monthStart = startOfMonth(now).getTime()
  const since = options.all
    ? 0
    : Math.min(sparkStart, weekStart, monthStart)

  const rows = await loadRows(since)
  const snapshot = buildSnapshot(rows, { now, all: options.all })
  if (useCache) cache[key] = { at: Date.now(), snapshot }
  return snapshot
}
