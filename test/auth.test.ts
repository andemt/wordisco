import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { test } from "node:test";
import { adminForApi, adminForPage, handleAuth, makeSession, readSession, verifyLogin } from "../src/auth.ts";

const TOKEN = "123456:TEST-token";
const SECRET = "s".repeat(64);
const DAY = 86_400_000;
const env = { TELEGRAM_BOT_TOKEN: TOKEN, SESSION_SECRET: SECRET, ADMIN_TELEGRAM_IDS: "7, 42" };
const now = Date.now();
const anna = { id: "42", first_name: "Anna", last_name: "Admin", auth_date: String(Math.floor(now / 1000)) };

/** Ett svar som Telegram hade signerat det */
function signed(fields: Record<string, string>, token = TOKEN) {
  const check = Object.keys(fields).sort().map((key) => `${key}=${fields[key]}`).join("\n");
  const hash = createHmac("sha256", createHash("sha256").update(token).digest()).update(check).digest("hex");
  return new URLSearchParams({ ...fields, hash });
}
const open = (session: string | null, path = "/admin") => new Request(`http://wordisco.com${path}`, { headers: session ? { Cookie: `a=b; wordisco_admin=${session}` } : {} });
const auth = (path: string, init?: RequestInit) => {
  const request = new Request(`https://wordisco.com${path}`, init);
  return handleAuth(request, env, new URL(request.url));
};
const status = (result: unknown) => (result instanceof Response ? result.status : "inne");

test("bara svar som Telegram har signerat godkänns", async () => {
  assert.deepEqual(await verifyLogin(signed(anna), TOKEN), { id: 42, name: "Anna Admin" });
  const changed = signed(anna);
  changed.set("id", "7");
  assert.equal(await verifyLogin(changed, TOKEN), null, "ändrat id");
  assert.equal(await verifyLogin(signed(anna, "1:annan"), TOKEN), null, "en annan bot");
  assert.equal(await verifyLogin(new URLSearchParams(anna), TOKEN), null, "ingen signatur");
  assert.equal(await verifyLogin(signed(anna), TOKEN, now + 2 * DAY), null, "för gammalt");
  assert.equal(await verifyLogin(signed({ ...anna, id: "-1" }), TOKEN), null, "konstigt id");
});

test("kakan går inte att ändra, och gäller i en vecka", async () => {
  const session = await makeSession({ id: 42, name: "Åsa 🕺" }, SECRET, now);
  assert.deepEqual(await readSession(open(session), SECRET, now), { id: 42, name: "Åsa 🕺" });
  assert.equal(await readSession(open(session), SECRET, now + 8 * DAY), null);
  assert.equal(await readSession(open(session), "x".repeat(64), now), null, "en annan hemlighet");
  const [, signature] = session.split(".");
  const forged = Buffer.from(JSON.stringify({ id: 7, name: "X", until: now + DAY })).toString("hex");
  assert.equal(await readSession(open(`${forged}.${signature}`), SECRET, now), null);
  for (const rubbish of ["", "x.y", session.split(".")[0]]) assert.equal(await readSession(open(rubbish), SECRET, now), null);
});

test("vem som kommer in", async () => {
  const session = (id: number) => makeSession({ id, name: "<b>X</b>" }, SECRET);
  const page = async (id: number | null, secrets: object = env) => adminForPage(open(id === null ? null : await session(id)), secrets, false);
  assert.equal(status(await page(42)), "inne");
  const login = await page(null) as Response;
  assert.equal(login.status, 200);
  const html = await login.text();
  assert.ok(html.includes("https://oauth.telegram.org/auth?bot_id=123456&#38;origin=https%3A%2F%2Fwordisco.com"));
  assert.ok(!html.includes("TEST-token"));
  const refused = await page(99) as Response;
  assert.equal(refused.status, 403);
  const text = await refused.text();
  assert.ok(text.includes("<code>99</code>") && !text.includes("<b>X</b>"), "visar id, och namnet är ofarligt");
  assert.equal(status(await page(4)), 403, "en del av ett id räcker inte");
  assert.equal(status(await page(42, { ...env, ADMIN_TELEGRAM_IDS: "7" })), 403, "borttagen ur listan");

  const api = async (id: number | null, secrets: object = env) => status(await adminForApi(open(id === null ? null : await session(id)), secrets, false));
  assert.deepEqual([await api(42), await api(99), await api(null)], ["inne", 403, 401]);
});

test("saknas en hemlighet är allt låst", async () => {
  const session = await makeSession({ id: 42, name: "Anna" }, SECRET);
  for (const secrets of [{}, { ...env, SESSION_SECRET: "-" }, { ...env, SESSION_SECRET: undefined }, { ...env, TELEGRAM_BOT_TOKEN: "-" }]) {
    assert.equal(status(await adminForPage(open(session), secrets, false)), 503);
    assert.equal(status(await adminForApi(open(session), secrets, false)), 401);
  }
  assert.equal(status(await adminForPage(open(session), { ...env, ADMIN_TELEGRAM_IDS: "-" }, false)), 403);
});

test("logga in och ut", async () => {
  const inside = await auth(`/auth/telegram?${signed(anna)}`);
  assert.deepEqual([inside.status, inside.headers.get("Location")], [303, "/admin"]);
  const cookie = inside.headers.get("Set-Cookie")!;
  assert.match(cookie, /; HttpOnly; Secure; SameSite=Lax; Max-Age=604800$/);
  assert.equal(status(await adminForPage(open(cookie.match(/=([^;]+)/)![1]), env, false)), "inne");

  const forged = signed(anna);
  forged.set("id", "7");
  assert.equal((await auth(`/auth/telegram?${forged}`)).status, 403);
  const logOut = (Origin: string) => auth("/auth/logout", { method: "POST", headers: { Origin } });
  assert.match((await logOut("https://wordisco.com")).headers.get("Set-Cookie")!, /^wordisco_admin=;.*Max-Age=0$/);
  assert.equal((await logOut("https://annan.example")).status, 404);
});
