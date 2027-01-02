import { AccountStore, readShare, SESSION_DAYS } from "./account-store.ts";
import { record, sharedBy, whereFrom } from "./stats.ts";

type Fields = Record<string, unknown>;

/** Kontona i D1-databasen. Reglerna finns i account-store.ts. */
export const accounts = (env: Env) => new AccountStore(env.DB);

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

const fail = (error: string, headers?: HeadersInit, left?: number) => {
  const status = { bad_login: 401, wrong_pin: 401, logged_out: 401, username_taken: 409, locked: 429 }[error] ?? 400;
  return Response.json({ error, left }, { status, headers });
};

/**
 * GET  /api/account           mitt konto, { account: null } om man inte är inloggad
 * POST /api/account           skapar konto { username, pin, name, avatar, color, stats, share }
 * POST /api/account/login     { username, pin }
 * POST /api/account/profile   { name, avatar, color }
 * POST /api/account/pin       { pin, newPin }
 * POST /api/account/delete    { pin }
 * POST /api/account/logout
 */
export async function handleAccount(request: Request, env: Env, path: string): Promise<Response> {
  const token = sessionOf(request);
  const forget = { "Set-Cookie": cookie(request, "", 0) };
  if (request.method === "GET" && path === "") {
    const account = token && (await accounts(env).get(token));
    return Response.json({ account: account || null }, { headers: token && !account ? forget : {} });
  }
  if (request.method !== "POST" || !["", "login", "profile", "pin", "delete", "logout"].includes(path)) return new Response("Not found", { status: 404 });
  if (!sameOrigin(request)) return new Response("Forbidden", { status: 403 });
  if (path === "logout") {
    if (token) await accounts(env).logOut(token);
    return Response.json({ ok: true }, { headers: forget });
  }

  const raw = await request.text();
  let body: Fields | null = null;
  try { if (raw.length <= 2000) body = JSON.parse(raw); } catch { /* svarar bad_request nedan */ }
  if (typeof body !== "object" || body === null) return fail("bad_request");

  if (path === "delete") {
    if (!token) return fail("logged_out");
    const refused = await accounts(env).remove(token, body);
    if (refused) return fail(refused.error, refused.error === "logged_out" ? forget : {}, refused.left);
    return Response.json({ ok: true }, { headers: forget });
  }
  if (path === "profile" || path === "pin") {
    if (!token) return fail("logged_out");
    const result = path === "pin" ? await accounts(env).changePin(token, body) : await accounts(env).update(token, body);
    if ("error" in result) return fail(result.error, result.error === "logged_out" ? forget : {}, result.left);
    return Response.json({ account: result });
  }
  const result = path === "login" ? await accounts(env).logIn(body) : await accounts(env).signUp(body);
  if ("error" in result) return fail(result.error, {}, result.left);
  if (path === "") record(env, { event: "signup", ...sharedBy(readShare(body.share)), ...whereFrom(request) });
  return Response.json({ account: result.account }, { headers: { "Set-Cookie": cookie(request, result.token, SESSION_DAYS) } });
}
