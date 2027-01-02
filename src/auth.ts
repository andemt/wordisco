// Inloggning med Telegram för adminsidan. Spelarna loggar aldrig in här. De har användarnamn och pinkod, se accounts.ts.
//
// 1. /admin utan inloggning visar knappen Logga in med Telegram, som leder till Telegrams egen sida.
// 2. Telegram skickar tillbaka till /auth/return, som läser svaret efter # och skickar det vidare.
// 3. /auth/telegram kontrollerar Telegrams signatur med botens token, sätter kakan och går till /admin.
//
// Vem som kommer in står i ADMIN_TELEGRAM_IDS. Listan läses vid varje anrop, så den som tas bort kommer inte in igen trots kakan.
// Saknas en hemlighet är allt låst. Hur man ställer in det står i docs/admin.md.

export interface Admin {
  /** Telegram-id, eller null med `pnpm dev` */
  id: number | null;
  name: string;
}
type Secrets = Pick<Env, "TELEGRAM_BOT_TOKEN" | "SESSION_SECRET" | "ADMIN_TELEGRAM_IDS">;

const COOKIE = "wordisco_admin";
const COOKIE_RULES = "Path=/; HttpOnly; Secure; SameSite=Lax";
const SESSION_DAYS = 7;
const DAY = 86_400_000;

const bytes = (value: string) => new TextEncoder().encode(value);
const hex = (buffer: ArrayBuffer) => Array.from(new Uint8Array(buffer), (n) => n.toString(16).padStart(2, "0")).join("");

async function hmac(secret: BufferSource, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, bytes(message)));
}
/** Tar lika lång tid var felet än är, så att det inte går att gissa sig fram tecken för tecken */
function same(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---------- Telegrams svar och kakan ----------

const FIELDS = ["auth_date", "first_name", "id", "last_name", "photo_url", "username"];

/** Kommer svaret verkligen från Telegram? Se https://core.telegram.org/widgets/login#checking-authorization */
export async function verifyLogin(params: URLSearchParams, botToken: string, now = Date.now()): Promise<{ id: number; name: string } | null> {
  const check = FIELDS.filter((key) => params.has(key)).map((key) => `${key}=${params.get(key)}`).join("\n");
  const secret = await crypto.subtle.digest("SHA-256", bytes(botToken));
  if (!same(await hmac(secret, check), params.get("hash") ?? "")) return null;
  const age = now - Number(params.get("auth_date")) * 1000;
  const id = Number(params.get("id"));
  if (!(age > -300_000 && age < DAY) || !Number.isSafeInteger(id) || id <= 0) return null;
  const name = [params.get("first_name"), params.get("last_name")].filter(Boolean).join(" ");
  return { id, name: name || params.get("username") || String(id) };
}

export async function makeSession({ id, name }: { id: number; name: string }, secret: string, now = Date.now()): Promise<string> {
  const payload = hex(bytes(JSON.stringify({ id, name, until: now + SESSION_DAYS * DAY })).buffer as ArrayBuffer);
  return `${payload}.${await hmac(bytes(secret), payload)}`;
}

export async function readSession(request: Request, secret: string, now = Date.now()): Promise<{ id: number; name: string } | null> {
  const [, payload, signature] = request.headers.get("Cookie")?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]+)\\.([0-9a-f]{64})(?:;|$)`)) ?? [];
  if (!payload || !same(await hmac(bytes(secret), payload), signature)) return null;
  const { id, name, until } = JSON.parse(new TextDecoder().decode(Uint8Array.from(payload.match(/../g)!, (pair) => parseInt(pair, 16))));
  return until > now ? { id, name } : null;
}

// ---------- Vem får komma in? ----------

/** En hemlighet som saknas i GitHub kommer hit som "-", se tools/secrets.ts */
export const isSet = (value: string | undefined): value is string => !!value && value !== "-";

function ready(env: Secrets): env is Required<Secrets> {
  return /^\d+:./.test(env.TELEGRAM_BOT_TOKEN ?? "") && (env.SESSION_SECRET?.length ?? 0) >= 32;
}
const isAdmin = (env: Secrets, id: number) => (env.ADMIN_TELEGRAM_IDS ?? "").split(",").some((part) => part.trim() === String(id));

type Gate = { admin: Admin } | { locked: "no_secrets" | "logged_out" } | { locked: "no_access"; id: number; name: string };

/** `dev` är sant bara med `pnpm dev`. Där behövs ingen inloggning, för Telegrams fungerar inte på localhost. */
async function gate(request: Request, env: Secrets, dev: boolean): Promise<Gate> {
  if (dev) return { admin: { id: null, name: "Lokalt" } };
  if (!ready(env)) return { locked: "no_secrets" };
  const user = await readSession(request, env.SESSION_SECRET);
  if (!user) return { locked: "logged_out" };
  return isAdmin(env, user.id) ? { admin: user } : { locked: "no_access", ...user };
}

/** För en sida: vem som är inloggad, eller sidan som ska visas i stället */
export async function adminForPage(request: Request, env: Secrets, dev: boolean): Promise<Admin | Response> {
  const result = await gate(request, env, dev);
  if ("admin" in result) return result.admin;
  if (result.locked === "no_secrets") return page(503, "Låst", "<p>Inloggningen är inte inställd på servern. Se docs/admin.md.</p>");
  if (result.locked === "no_access") {
    return page(403, "Ingen behörighet", `<p>Du är inloggad som <b>${escape(result.name)}</b>, men kontot får inte använda adminsidan.</p>
      <p>Ditt Telegram-id är <code>${result.id}</code>.</p><form method="post" action="/auth/logout"><button>Logga ut</button></form>`);
  }
  const origin = `https://${new URL(request.url).host}`;   // kakan sparas bara med https
  const login = new URL("https://oauth.telegram.org/auth");
  login.search = new URLSearchParams({ bot_id: env.TELEGRAM_BOT_TOKEN!.split(":")[0], origin, return_to: `${origin}/auth/return` }).toString();
  return page(200, "Logga in", `<p>Sidan är bara för Wordiscos admins.</p><p><a class="button" href="${escape(login.href)}">Logga in med Telegram</a></p>`);
}

/** För API:t: vem som är inloggad, eller ett fel */
export async function adminForApi(request: Request, env: Secrets, dev: boolean): Promise<Admin | Response> {
  const result = await gate(request, env, dev);
  if ("admin" in result) return result.admin;
  return Response.json({ error: result.locked }, { status: result.locked === "no_access" ? 403 : 401, headers: { "Cache-Control": "no-store" } });
}

/** Ändringar får bara komma från vår egen sida. Webbläsare skickar alltid med Origin då. */
export const isOwnPage = (request: Request) => request.headers.get("Origin") === new URL(request.url).origin;

// ---------- /auth/... ----------

export async function handleAuth(request: Request, env: Secrets, url: URL): Promise<Response> {
  const go = (cookie: string) => new Response(null, { status: 303, headers: { Location: "/admin", "Set-Cookie": cookie, "Cache-Control": "no-store" } });
  switch (`${request.method} ${url.pathname}`) {
    case "GET /auth/return":
      return page(200, "Loggar in …", RETURN);
    case "GET /auth/telegram": {
      if (!ready(env)) return page(503, "Låst", "<p>Inloggningen är inte inställd på servern.</p>");
      const user = await verifyLogin(url.searchParams, env.TELEGRAM_BOT_TOKEN);
      if (!user) return page(403, "Det gick inte", `<p>Inloggningen kunde inte kontrolleras.</p><p><a class="button" href="/admin">Försök igen</a></p>`);
      return go(`${COOKIE}=${await makeSession(user, env.SESSION_SECRET)}; ${COOKIE_RULES}; Max-Age=${SESSION_DAYS * DAY / 1000}`);
    }
    case "POST /auth/logout":
      if (!isOwnPage(request)) break;
      return go(`${COOKIE}=; ${COOKIE_RULES}; Max-Age=0`);
  }
  return new Response("Not found", { status: 404 });
}

// ---------- De små sidorna ----------

export const escape = (value: string) => value.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Huvuden för sidor som bara admins ska se: sparas inte, hittas inte av sökmotorer och kan inte läggas i en ram på en annan sida */
export const PRIVATE = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "same-origin",
};

function page(status: number, title: string, body: string): Response {
  return new Response(`<!doctype html>
<html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} – Wordisco</title><link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
<style>
  @font-face { font-family: "Familjen Grotesk"; src: url(/fonts/familjen-grotesk.woff2) format("woff2"); font-weight: 400 700; }
  @font-face { font-family: Shrikhand; src: url(/fonts/shrikhand.woff2) format("woff2"); }
  * { box-sizing: border-box; }
  body { display: grid; place-items: center; min-height: 100dvh; margin: 0; padding: 20px; background: #34175f; color: #fff1e0; font: 17px/1.45 "Familjen Grotesk", system-ui, sans-serif; }
  main { width: 100%; max-width: 420px; padding: 24px 26px; border-radius: 16px; background: #26104a; }
  h1 { margin: 0 0 12px; color: #ffb627; font: 400 28px/1.2 Shrikhand, serif; }
  a { color: #ffb627; }
  .button, button { display: inline-block; padding: 11px 22px; border: 0; border-radius: 999px; background: #ffb627; color: #1f0b3d; font: 700 17px/1.2 inherit; font-family: inherit; text-decoration: none; cursor: pointer; }
  code { padding: 2px 6px; border-radius: 6px; background: #4c2a80; }
</style></head><body><main><h1>${title}</h1>${body}</main></body></html>`, { status, headers: PRIVATE });
}

/** Telegram lägger svaret efter # i adressen, och det skickas aldrig till servern. Därför läser sidan det och skickar det vidare. */
const RETURN = `<p id="text">Ett ögonblick.</p><script>
  const fail = (text) => { document.getElementById("text").innerHTML = text + ' <a href="/admin">Försök igen</a>'; };
  const answer = location.hash.match(/tgAuthResult=([^&]+)/)?.[1];
  if (!answer) fail("Inloggningen avbröts.");
  else try {
    const binary = atob(decodeURIComponent(answer).replaceAll("-", "+").replaceAll("_", "/"));
    const user = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
    if (!user) fail("Inloggningen avbröts.");
    else location.replace("/auth/telegram?" + new URLSearchParams(Object.entries(user).filter(([, value]) => value != null)));
  } catch { fail("Inloggningen misslyckades."); }
</script>`;
