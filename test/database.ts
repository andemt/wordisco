import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import type { Database, Statement } from "../src/account-store.ts";

const folder = new URL("../migrations/", import.meta.url);
export const migrations = readdirSync(folder).filter((name) => name.endsWith(".sql")).sort()
  .map((name) => ({ name, sql: readFileSync(new URL(name, folder), "utf8") }));

/** Tom databas i minnet, och det vi använder av D1 ovanpå den */
export function openDatabase() {
  const db = new DatabaseSync(":memory:");
  const run = (query: string, values: any[]) => db.prepare(query).all(...values).map((row) => ({ ...row })) as any[];
  type Prepared = Statement & { run(): any[] };
  const prepare = (query: string, values: any[] = []): Prepared => ({
    bind: (...next) => prepare(query, next),
    // Svaret dröjer, som på Cloudflare, så att samtidiga anrop hinner blandas
    first: async () => { await null; return run(query, values)[0] ?? null; },
    run: () => run(query, values),
  });
  const d1: Database = {
    prepare,
    batch: async (statements) => {
      await null;
      db.exec("BEGIN");
      try {
        const results = statements.map((statement) => ({ results: (statement as Prepared).run() }));
        db.exec("COMMIT");
        return results;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
  return { db, d1 };
}
