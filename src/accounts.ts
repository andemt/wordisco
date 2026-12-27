import { DurableObject } from "cloudflare:workers";
import { AccountStore, SESSION_DAYS, type Mode, type Stats } from "./account-store.ts";
import type { MatchResult } from "./room-state.ts";

type Fields = Record<string, unknown>;

/** Databasen med alla konton. Ett enda objekt med egen SQLite. Reglerna finns i account-store.ts. */
export class Accounts extends DurableObject<Env> {
  private store: AccountStore;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.store = new AccountStore(ctx.storage.sql);
  }

  signUp(body: Fields) { return this.store.signUp(body, Date.now()); }
  logIn(body: Fields) { return this.store.logIn(body, Date.now()); }
  logOut(token: string) { return this.store.logOut(token); }
  get(token: string) { return this.store.get(token, Date.now()); }
  update(token: string, body: Fields) { return this.store.update(token, body, Date.now()); }
  accountId(token: string) { return this.store.accountId(token, Date.now()); }

  /** Ett färdigt spel för en. Ger null om inloggningen inte gäller. */
  async recordSolo(token: string, mode: Mode, lang: string, won: boolean, game: string): Promise<Stats | null> {
    const id = await this.store.accountId(token, Date.now());
    return id === null ? null : this.store.record(id, mode, lang, won, game);
  }

  /** En färdig match i ett rum */
  recordDisco(results: MatchResult[], game: string) {
    for (const { account, won } of results) this.store.record(account, "disco", "", won, game);
  }
}

export const accounts = (env: Env) =>
  (env.ACCOUNTS as unknown as DurableObjectNamespace<Accounts>).getByName("all");

// ---------- Inloggningen i webbläsaren ----------

const COOKIE = "wordisco_session";

/** Inloggningen ligger i en kaka som sidans egen kod inte kan läsa */
export const sessionOf = (request: Request): string | null =>
  request.headers.get("Cookie")?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`))?.[1] ?? null;

function cookie(request: Request, token: string, days: number) {
  // Lokalt på wifi används http, och då skulle webbläsaren kasta en Secure-kaka
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${days * 86_400}${secure}`;
}

/** Andra webbplatser ska inte kunna göra något från en spelares webbläsare */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("Origin");
  return !origin || URL.parse(origin)?.host === new URL(request.url).host;
}

const fail = (error: string, headers?: HeadersInit) => {
  const status = { bad_login: 401, logged_out: 401, username_taken: 409, locked: 429 }[error] ?? 400;
  return Response.json({ error }, { status, headers });
};

/**
 * GET  /api/account           mitt konto, { account: null } om man inte är inloggad
 * POST /api/account           skapar konto { username, pin, name, avatar, color, stats }
 * POST /api/account/login     { username, pin }
 * POST /api/account/profile   { name, avatar, color }
 * POST /api/account/logout
 */
export async function handleAccount(request: Request, env: Env, path: string): Promise<Response> {
  const token = sessionOf(request);
  const forget = { "Set-Cookie": cookie(request, "", 0) };
  if (request.method === "GET" && path === "") {
    const account = token && (await accounts(env).get(token));
    return Response.json({ account: account || null }, { headers: token && !account ? forget : {} });
  }
  if (request.method !== "POST" || !["", "login", "profile", "logout"].includes(path)) return new Response("Not found", { status: 404 });
  if (!sameOrigin(request)) return new Response("Forbidden", { status: 403 });
  if (path === "logout") {
    if (token) await accounts(env).logOut(token);
    return Response.json({ ok: true }, { headers: forget });
  }

  const raw = await request.text();
  let body: Fields | null = null;
  try { if (raw.length <= 2000) body = JSON.parse(raw); } catch { /* svarar bad_request nedan */ }
  if (typeof body !== "object" || body === null) return fail("bad_request");

  if (path === "profile") {
    if (!token) return fail("logged_out");
    const result = await accounts(env).update(token, body);
    if ("error" in result) return fail(result.error, result.error === "logged_out" ? forget : {});
    return Response.json({ account: result });
  }
  const result = path === "login" ? await accounts(env).logIn(body) : await accounts(env).signUp(body);
  if ("error" in result) return fail(result.error);
  return Response.json({ account: result.account }, { headers: { "Set-Cookie": cookie(request, result.token, SESSION_DAYS) } });
}
