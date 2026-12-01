import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import migrationSql from '../../migrations/0001_initial_schema.sql?raw'

const PY_BRIDGE = `
import json, sqlite3, sys

req = json.load(sys.stdin)
db_path = req["db_path"]
mode = req["mode"]

conn = sqlite3.connect(db_path, timeout=10.0)
conn.row_factory = sqlite3.Row
conn.execute("PRAGMA foreign_keys = ON;")

try:
    if mode == "exec":
        conn.executescript(req["sql"])
        conn.commit()
        print(json.dumps({"results": []}))
    elif mode == "run":
        with conn:
            cur = conn.execute(req["sql"], req.get("params", []))
            rows = [dict(r) for r in cur.fetchall()] if cur.description else []
            print(json.dumps({"rows": rows, "changes": cur.rowcount}))
    elif mode == "batch":
        out = []
        with conn:
            for item in req["statements"]:
                cur = conn.execute(item["sql"], item.get("params", []))
                rows = [dict(r) for r in cur.fetchall()] if cur.description else []
                out.append({"rows": rows, "changes": cur.rowcount})
        print(json.dumps({"results": out}))
finally:
    conn.close()
`

function execSqlite(dbPath: string, payload: Record<string, unknown>): Record<string, unknown> {
  const stdout = execFileSync('python3', ['-c', PY_BRIDGE], {
    input: JSON.stringify({ db_path: dbPath, ...payload }),
    encoding: 'utf-8',
  })
  return JSON.parse(stdout) as Record<string, unknown>
}

class SqlitePreparedStatement {
  private params: unknown[] = []

  constructor(
    private readonly dbPath: string,
    private readonly sql: string,
  ) {}

  bind(...values: unknown[]): D1PreparedStatement {
    const clone = new SqlitePreparedStatement(this.dbPath, this.sql)
    clone.params = values
    return clone as unknown as D1PreparedStatement
  }

  getQuery(): { sql: string; params: unknown[] } {
    return { sql: this.sql, params: this.params }
  }

  async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
    const res = execSqlite(this.dbPath, {
      mode: 'run',
      sql: this.sql,
      params: this.params,
    }) as { rows: Record<string, unknown>[] }
    if (res.rows.length === 0) return null
    const row = res.rows[0]
    if (colName) {
      return (row[colName] ?? null) as T | null
    }
    return row as T
  }

  async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const res = execSqlite(this.dbPath, {
      mode: 'run',
      sql: this.sql,
      params: this.params,
    }) as { rows: T[]; changes: number }
    return {
      results: res.rows,
      success: true,
      meta: {
        duration: 0,
        size_after: 0,
        rows_read: res.rows.length,
        rows_written: res.changes,
        last_row_id: 0,
        changed_db: res.changes > 0,
        changes: res.changes,
      },
    }
  }

  async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    return this.run<T>()
  }

  async raw<T = unknown[]>(): Promise<T[]> {
    const res = await this.run<Record<string, unknown>>()
    return res.results.map((r) => Object.values(r)) as T[]
  }
}

export interface TestD1Context {
  db: D1Database
  cleanup: () => void
}

/** Create a real SQLite-backed D1Database test harness initialized with 0001_initial_schema.sql. */
export function createTestD1Database(): TestD1Context {
  const dir = mkdtempSync(join(tmpdir(), 'crewvalue-d1-'))
  const dbPath = join(dir, 'test.sqlite')
  execSqlite(dbPath, { mode: 'exec', sql: migrationSql })

  const db = {
    prepare(query: string): D1PreparedStatement {
      return new SqlitePreparedStatement(dbPath, query) as unknown as D1PreparedStatement
    },
    async exec(query: string): Promise<D1ExecResult> {
      execSqlite(dbPath, { mode: 'exec', sql: query })
      return { count: 1, duration: 0 }
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      const payload = statements.map((stmt) =>
        (stmt as unknown as SqlitePreparedStatement).getQuery(),
      )
      const res = execSqlite(dbPath, { mode: 'batch', statements: payload }) as {
        results: Array<{ rows: T[]; changes: number }>
      }
      return res.results.map((item) => ({
        results: item.rows,
        success: true,
        meta: {
          duration: 0,
          size_after: 0,
          rows_read: item.rows.length,
          rows_written: item.changes,
          last_row_id: 0,
          changed_db: item.changes > 0,
          changes: item.changes,
        },
      }))
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0)
    },
    withSession(): D1DatabaseSession {
      return this as unknown as D1DatabaseSession
    },
  } as unknown as D1Database

  return {
    db,
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  }
}
