import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { AccountStore, type Sql } from "../src/account-store.ts";

function setup() {
  const db = new DatabaseSync(":memory:");
  const sql: Sql = { exec: (query, ...values) => {
    const rows = db.prepare(query).all(...values) as Record<string, any>[];
    return { toArray: () => rows };
  } };
  return { db, store: new AccountStore(sql) };
}
const anna = { username: "Anna7", pin: "4829", name: " Discoanna ", avatar: "dog", color: "green" };
const MINUTE = 60_000;

test("skapa konto, logga ut och logga in", async () => {
  const { db, store } = setup();
  const created: any = await store.signUp(anna, 0);
  assert.deepEqual(created.account, { username: "anna7", name: "Discoanna", avatar: "dog", color: "green", stats: {} });
  assert.deepEqual(await store.get(created.token, 1), created.account);
  await store.logOut(created.token);
  assert.equal(await store.get(created.token, 1), null);

  const again: any = await store.logIn({ username: " ANNA7", pin: "4829" }, 2);
  assert.equal(again.account.name, "Discoanna");
  assert.equal(await store.get(again.token, 366 * 24 * 60 * MINUTE), null, "inloggningen går ut");
  const saved = JSON.stringify([db.prepare("SELECT * FROM accounts").all(), db.prepare("SELECT * FROM sessions").all()]);
  assert.ok(!saved.includes("4829") && !saved.includes(again.token), "varken pinkod eller inloggning sparas i klartext");
});

test("felaktiga uppgifter", async () => {
  const { store } = setup();
  const attempt = async (change: object) => ((await store.signUp({ ...anna, ...change }, 0)) as any).error;
  assert.equal(await attempt({ username: "ab" }), "bad_username");
  assert.equal(await attempt({ username: "åsa99" }), "bad_username");
  assert.equal(await attempt({ username: "a".repeat(17) }), "bad_username");
  assert.equal(await attempt({ name: "  " }), "bad_name");
  assert.equal(await attempt({ name: "ANNA 7" }), "same_name");
  for (const pin of ["482", "48291", "482a", 4829]) assert.equal(await attempt({ pin }), "bad_pin");
  for (const pin of ["0000", "1234", "9876", "7890"]) assert.equal(await attempt({ pin }), "weak_pin");
  assert.equal(await attempt({}), undefined);
  assert.equal(await attempt({ username: "ANNA7" }), "username_taken");
});

test("två som tar samma namn samtidigt", async () => {
  const { store } = setup();
  const results: any[] = await Promise.all([store.signUp(anna, 0), store.signUp(anna, 0)]);
  assert.deepEqual(results.map((r) => r.error).sort(), ["username_taken", undefined]);
});

test("kontot låses efter fem fel, även om de kommer samtidigt", async () => {
  const { store } = setup();
  await store.signUp(anna, 0);
  const wrong = { username: "anna7", pin: "1122" };
  const results: any[] = await Promise.all(Array.from({ length: 8 }, () => store.logIn(wrong, 0)));
  assert.equal(results.filter((r) => r.error === "bad_login").length, 4);
  assert.equal(((await store.logIn(anna, 14 * MINUTE)) as any).error, "locked");
  for (let i = 0; i < 5; i++) await store.logIn(wrong, 15 * MINUTE);
  assert.equal(((await store.logIn(anna, 44 * MINUTE)) as any).error, "locked", "dubbelt så länge andra gången");
  assert.ok(((await store.logIn(anna, 45 * MINUTE)) as any).token);
  assert.equal(((await store.logIn(wrong, 46 * MINUTE)) as any).error, "bad_login", "rätt kod nollställer");
  assert.equal(((await store.logIn({ username: "finnsinte", pin: "1122" }, 0)) as any).error, "bad_login");
});

test("ändra namn och figur", async () => {
  const { store } = setup();
  const { token }: any = await store.signUp(anna, 0);
  const changed: any = await store.update(token, { name: "Nya", avatar: "car", color: "<b>" }, 1);
  assert.deepEqual([changed.name, changed.avatar, changed.color], ["Nya", "car", "green"]);
  assert.equal(((await store.update(token, { name: "Nya", avatar: "alien" }, 1)) as any).avatar, "alien", "figur för inloggade");
  assert.deepEqual(await store.update(token, { name: "anna7" }, 1), { error: "same_name" });
  assert.deepEqual(await store.update("fel", { name: "Nya" }, 1), { error: "logged_out" });
});

test("statistik", async () => {
  const { store } = setup();
  const stats = {
    "daily:sv": { played: 4, won: 3, streak: 2, last: 9 },
    "random:sv": { played: 1, won: 5, streak: 0, last: 1 },
    "disco": { played: 9, won: 9, streak: 9, last: 9 },
  };
  const { token }: any = await store.signUp({ ...anna, stats }, 0);
  const id = (await store.accountId(token, 0))!;
  assert.deepEqual((await store.get(token, 0))!.stats, { "daily:sv": { played: 4, won: 3, streak: 2 } }, "orimliga värden följer inte med");

  assert.deepEqual(store.record(id, "daily", "sv", true, "10"), { played: 5, won: 4, streak: 3 });
  assert.deepEqual(store.record(id, "daily", "sv", true, "10"), { played: 5, won: 4, streak: 3 }, "samma dag räknas en gång");
  assert.deepEqual(store.record(id, "daily", "sv", true, "12"), { played: 6, won: 5, streak: 1 }, "en missad dag bryter raden");
  store.record(id, "random", "en", true, "1:0");
  store.record(id, "random", "en", true, "1:0");
  store.record(id, "random", "en", true, "77:5");
  store.record(id, "disco", "", true, "K7PX:1");
  store.record(id, "disco", "", false, "K7PX:2");
  const all = (await store.get(token, 0))!.stats;
  assert.deepEqual(all["random:en"], { played: 2, won: 2, streak: 2 });
  assert.deepEqual(all.disco, { played: 2, won: 1, streak: 0 });
});
