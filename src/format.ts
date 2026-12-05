function trimNumber(value: number): string {
  if (value >= 100) return value.toFixed(0)
  if (value >= 10) return value.toFixed(1)
  return value.toFixed(2)
}

export function fmtTokens(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "0"
  if (n >= 999_500_000) return `${trimNumber(n / 1_000_000_000)}B`
  if (n >= 999_500) return `${trimNumber(n / 1_000_000)}M`
  if (n >= 1_000) return `${trimNumber(n / 1_000)}K`
  return String(Math.round(n))
}

// Used in the matrix: a model that has no usage in a period shows a dash
// instead of a wall of zeros.
export function fmtTokensCell(n: number): string {
  return n > 0 ? fmtTokens(n) : "—"
}

export function fmtCost(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "—"
  if (n < 0.01) return "<$0.01"
  return `$${n.toFixed(2)}`
}

export function fmtCostDetailed(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "—"
  if (n < 0.01) return "<$0.01"
  return `$${n.toFixed(3)}`
}

export function fmtRequests(n: number): string {
  return Number.isFinite(n) && n > 0 ? String(Math.round(n)) : "0"
}

const SPARK = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"]

export function sparkline(values: number[]): string {
  if (values.length === 0) return ""
  const max = Math.max(...values, 1)
  return values
    .map((value) => {
      if (!Number.isFinite(value) || value <= 0) return SPARK[0]
      const index = Math.min(SPARK.length - 1, Math.floor((value / max) * (SPARK.length - 1)))
      return SPARK[index]
    })
    .join("")
}
