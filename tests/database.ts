// The accounts' database (worker/migrations/) in memory, for tests: Cloudflare's D1 as the Worker
// sees it, over the SQLite that comes with Node, so that the SQL is run and not pretended.

// @ts-expect-error (the types of Node are no part of this project)
import { readdirSync, readFileSync } from 'node:fs';
// @ts-expect-error (nor are these)
import { DatabaseSync } from 'node:sqlite';
import type { Database } from '../worker/account';

interface Sql {
  exec(sql: string): void;
  prepare(sql: string): { all(...v: unknown[]): unknown[]; get(...v: unknown[]): unknown; run(...v: unknown[]): { changes: number | bigint } };
}
type Statement = ReturnType<Database['prepare']>;
type Done = { results: unknown[]; meta: { changes: number } };

export function memoryDatabase(): Database & { sql: Sql } {
  const sql: Sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys = ON');
  const dir = new URL('../worker/migrations/', import.meta.url);
  for (const f of (readdirSync(dir) as string[]).sort()) sql.exec(readFileSync(new URL(f, dir), 'utf8'));
  const statement = (query: string, values: unknown[] = []): Statement & { go(): Done } => {
    const go = (): Done => {
      const p = sql.prepare(query);
      if (/^\s*SELECT|\bRETURNING\b/.test(query)) return { results: p.all(...values), meta: { changes: 0 } };
      return { results: [], meta: { changes: Number(p.run(...values).changes) } };
    };
    return {
      go,
      bind: (...more) => statement(query, more),
      first: async <T>() => (go().results[0] as T | undefined) ?? null,
      all: async <T>() => go() as { results: T[] },
      run: async () => go(),
    };
  };
  return {
    sql,
    prepare: (query) => statement(query),
    async batch(all) {
      sql.exec('BEGIN');
      try {
        const done = all.map((s) => (s as ReturnType<typeof statement>).go());
        sql.exec('COMMIT');
        return done;
      } catch (e) {
        sql.exec('ROLLBACK');
        throw e;
      }
    },
  };
}
