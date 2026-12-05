// Read-only access to OpenCode's local SQLite store.
//
// V2 is the source of truth: `session_message` contains V2 sessions *and* the
// messages migrated from the old `message` table (message IDs are preserved).
// Do NOT add both stores together or the migrated history is counted twice.
// The legacy `message` table is only used on a pure-V1 installation.

export type UsageRow = {
  ts: number
  providerID: string
  modelID: string
  input: number
  output: number
  reasoning: number
  cacheRead: number
  cacheWrite: number
  cost: number
}

type DbHandle = {
  queryAll: (sql: string, params?: unknown[]) => Record<string, unknown>[]
  queryOne: (sql: string, params?: unknown[]) => Record<string, unknown> | undefined
  close: () => void
}

export function defaultDbPath(): string {
  const override = process.env.OPENCODE_DB
  if (override) return override
  const home = process.env.HOME ?? process.env.USERPROFILE ?? ""
  const xdg = process.env.XDG_DATA_HOME ?? `${home}/.local/share`
  if (process.platform === "darwin") {
    return `${home}/Library/Application Support/opencode/opencode.db`
  }
  if (process.platform === "win32") {
    return `${process.env.LOCALAPPDATA ?? `${home}/AppData/Local`}/opencode/opencode.db`
  }
  return `${xdg}/opencode/opencode.db`
}

async function openDb(): Promise<DbHandle> {
  const path = defaultDbPath()

  // Prefer bun:sqlite, which is what the TUI runs on.
  try {
    const mod = (await import("bun:sqlite")) as any
    const db = new mod.Database(path, { readonly: true })
    try {
      db.exec("PRAGMA busy_timeout = 2000")
    } catch {
      // best effort
    }
    return {
      queryAll: (sql, params = []) => db.query(sql).all(...params) as Record<string, unknown>[],
      queryOne: (sql, params = []) => db.query(sql).get(...params) as Record<string, unknown> | undefined,
      close: () => db.close(),
    }
  } catch {
    // fall through to node:sqlite (Node 22+)
  }

  try {
    const mod = (await import("node:sqlite")) as any
    let db: any
    try {
      db = new mod.DatabaseSync(path, { readOnly: true })
    } catch {
      db = new mod.DatabaseSync(path)
    }
    try {
      db.exec("PRAGMA busy_timeout = 2000")
    } catch {
      // best effort
    }
    return {
      queryAll: (sql, params = []) => db.prepare(sql).all(...params) as Record<string, unknown>[],
      queryOne: (sql, params = []) => db.prepare(sql).get(...params) as Record<string, unknown> | undefined,
      close: () => db.close(),
    }
  } catch {
    // fall through
  }

  throw new Error(`无法打开 OpenCode 数据库：${path}`)
}

function num(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

function makeRow(
  ts: unknown,
  providerID: unknown,
  modelID: unknown,
  input: unknown,
  output: unknown,
  reasoning: unknown,
  cacheRead: unknown,
  cacheWrite: unknown,
  cost: unknown,
): UsageRow | null {
  const id = modelID == null ? "" : String(modelID)
  if (!id) return null
  const row: UsageRow = {
    ts: num(ts),
    providerID: providerID == null || providerID === "" ? "unknown" : String(providerID),
    modelID: id,
    input: num(input),
    output: num(output),
    reasoning: num(reasoning),
    cacheRead: num(cacheRead),
    cacheWrite: num(cacheWrite),
    cost: num(cost),
  }
  const tokenSum = row.input + row.output + row.reasoning + row.cacheRead + row.cacheWrite
  if (tokenSum === 0 && row.cost === 0) return null
  return row
}

function isJsonError(error: unknown): boolean {
  const message = String((error as any)?.message ?? error ?? "")
  return /json_extract|json_each|no such function|JSON/i.test(message)
}

const V2_SELECT = `
  SELECT
    time_created,
    json_extract(data, '$.model.id') AS model_id,
    json_extract(data, '$.model.providerID') AS provider_id,
    json_extract(data, '$.tokens.input') AS input,
    json_extract(data, '$.tokens.output') AS output,
    json_extract(data, '$.tokens.reasoning') AS reasoning,
    json_extract(data, '$.tokens.cache.read') AS cache_read,
    json_extract(data, '$.tokens.cache.write') AS cache_write,
    json_extract(data, '$.cost') AS cost
  FROM session_message
  WHERE type IN ('assistant', 'compaction')
    AND time_created >= ?
    AND json_extract(data, '$.tokens') IS NOT NULL
`

const V1_SELECT = `
  SELECT
    time_created,
    json_extract(data, '$.modelID') AS model_id,
    json_extract(data, '$.providerID') AS provider_id,
    json_extract(data, '$.tokens.input') AS input,
    json_extract(data, '$.tokens.output') AS output,
    json_extract(data, '$.tokens.reasoning') AS reasoning,
    json_extract(data, '$.tokens.cache.read') AS cache_read,
    json_extract(data, '$.tokens.cache.write') AS cache_write,
    json_extract(data, '$.cost') AS cost
  FROM message
  WHERE json_extract(data, '$.role') = 'assistant'
    AND time_created >= ?
    AND json_extract(data, '$.tokens') IS NOT NULL
`

function rowsFromV2(result: Record<string, unknown>[]): UsageRow[] {
  const rows: UsageRow[] = []
  for (const r of result) {
    const row = makeRow(
      r.time_created,
      r.provider_id,
      r.model_id,
      r.input,
      r.output,
      r.reasoning,
      r.cache_read,
      r.cache_write,
      r.cost,
    )
    if (row) rows.push(row)
  }
  return rows
}

function rowsFromV1(result: Record<string, unknown>[]): UsageRow[] {
  const rows: UsageRow[] = []
  for (const r of result) {
    const row = makeRow(
      r.time_created,
      r.provider_id,
      r.model_id,
      r.input,
      r.output,
      r.reasoning,
      r.cache_read,
      r.cache_write,
      r.cost,
    )
    if (row) rows.push(row)
  }
  return rows
}

function parseV2Data(result: Record<string, unknown>[]): UsageRow[] {
  const rows: UsageRow[] = []
  for (const r of result) {
    try {
      const d = JSON.parse(String(r.data ?? "{}"))
      const model = d?.model ?? {}
      const tokens = d?.tokens
      if (!model.id || !tokens) continue
      const cache = tokens.cache ?? {}
      const row = makeRow(
        r.time_created,
        model.providerID,
        model.id,
        tokens.input,
        tokens.output,
        tokens.reasoning,
        cache.read,
        cache.write,
        d.cost,
      )
      if (row) rows.push(row)
    } catch {
      // skip malformed message
    }
  }
  return rows
}

function parseV1Data(result: Record<string, unknown>[]): UsageRow[] {
  const rows: UsageRow[] = []
  for (const r of result) {
    try {
      const d = JSON.parse(String(r.data ?? "{}"))
      if (d?.role !== "assistant" || !d?.tokens) continue
      const cache = d.tokens.cache ?? {}
      const row = makeRow(
        r.time_created,
        d.providerID,
        d.modelID,
        d.tokens.input,
        d.tokens.output,
        d.tokens.reasoning,
        cache.read,
        cache.write,
        d.cost,
      )
      if (row) rows.push(row)
    } catch {
      // skip malformed message
    }
  }
  return rows
}

export async function loadRows(since: number): Promise<UsageRow[]> {
  const db = await openDb()
  try {
    const tables = new Set(
      db
        .queryAll("SELECT name FROM sqlite_master WHERE type = 'table'")
        .map((r) => String(r.name)),
    )

    let useV2 = false
    if (tables.has("session_message")) {
      const count = num(
        db.queryOne(
          "SELECT COUNT(*) AS n FROM session_message WHERE type IN ('assistant', 'compaction')",
        )?.n,
      )
      useV2 = count > 0
    }

    if (useV2) {
      try {
        return rowsFromV2(db.queryAll(V2_SELECT, [since]))
      } catch (error) {
        if (!isJsonError(error)) throw error
        return parseV2Data(
          db.queryAll(
            "SELECT time_created, data FROM session_message WHERE type IN ('assistant', 'compaction') AND time_created >= ?",
            [since],
          ),
        )
      }
    }

    if (!tables.has("message")) {
      throw new Error("数据库中找不到 session_message / message 表")
    }

    try {
      return rowsFromV1(db.queryAll(V1_SELECT, [since]))
    } catch (error) {
      if (!isJsonError(error)) throw error
      return parseV1Data(
        db.queryAll(
          "SELECT time_created, data FROM message WHERE time_created >= ?",
          [since],
        ),
      )
    }
  } finally {
    db.close()
  }
}
