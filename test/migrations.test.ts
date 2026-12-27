import assert from "node:assert/strict";
import { test } from "node:test";
import { migrations, openDatabase } from "./database.ts";

test("migreringarna är numrerade i följd", () => {
  migrations.forEach(({ name }, i) => assert.match(name, new RegExp(`^${String(i + 1).padStart(4, "0")}_[a-z0-9_]+\\.sql$`)));
});

test("innehållet finns kvar efter alla migreringar", () => {
  const { db } = openDatabase();
  db.exec(migrations[0].sql);
  db.exec(`INSERT INTO accounts (id, username, name, avatar, color, salt, pin_hash, created_at) VALUES (1, 'anna7', 'Discoanna', 'dog', 'green', 's', 'h', 0);
    INSERT INTO sessions VALUES ('t', 1, 9);
    INSERT INTO stats VALUES (1, 'daily', 'sv', 3, 2, 1, 'x')`);
  for (const { sql } of migrations.slice(1)) db.exec(sql);
  for (const table of ["accounts", "sessions", "stats"]) assert.equal(db.prepare(`SELECT count(*) AS n FROM ${table}`).get()!.n, 1, table);
  assert.equal(db.prepare("SELECT username FROM accounts").get()!.username, "anna7");
});
