import { AdminStore } from "./admin-store.ts";
import adminPage from "./admin.html";
import { adminForApi, adminForPage, escape, isOwnPage, isSet, PRIVATE } from "./auth.ts";
import { dayOf } from "./dates.ts";
import { isLang } from "./languages.ts";
import { QUERIES, runQuery, type Row } from "./stats-queries.ts";
import { solutionDisplays } from "./words.ts";

// Adminsidan. Vem som kommer in avgörs i auth.ts, och det som görs med kontona står i admin-store.ts. Mer i docs/admin.md.

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (error: string) => json({ error }, { not_found: 404 }[error] ?? 400);

/** GET /admin. Sidan ligger inte i public/, för där skulle Cloudflare visa den för alla. */
export async function showAdmin(request: Request, env: Env, dev: boolean): Promise<Response> {
  if (!["GET", "HEAD"].includes(request.method)) return new Response("Not found", { status: 404 });
  const admin = await adminForPage(request, env, dev);
  if (admin instanceof Response) return admin;
  return new Response(adminPage.replace("{{admin}}", () => escape(admin.name)).replace("{{dev}}", String(dev)), { headers: PRIVATE });
}

/**
 * GET  /api/admin/accounts?q=&sort=     { total, rows }. sort: created, seen, played eller username
 * GET  /api/admin/accounts/<id>         { account, stats, logins, daily, referrer, recruits, shares }
 * POST /api/admin/accounts/<id>/unlock
 * POST /api/admin/accounts/<id>/pin     { pin? } -> { pin }, som bara visas den gången
 * POST /api/admin/accounts/<id>/name    { name }
 * POST /api/admin/accounts/<id>/photo   { image }, en JPEG som data:-adress, eller null för att ta bort bilden
 * POST /api/admin/accounts/<id>/delete  { username }
 * GET  /api/admin/log                   { rows }
 * GET  /api/admin/stats?days=           { sections }, alla frågorna i stats-queries.ts
 */
export async function handleAdmin(request: Request, env: Env, url: URL, dev: boolean): Promise<Response> {
  const admin = await adminForApi(request, env, dev);
  if (admin instanceof Response) return admin;
  const store = new AdminStore(env.DB);
  const [, path, id, action] = url.pathname.match(/^\/api\/admin\/([a-z]+)(?:\/(\d{1,15})(?:\/([a-z]+))?)?$/) ?? [];

  if (request.method === "GET" && !action) {
    if (path === "accounts" && id) {
      const found = await store.get(Number(id));
      if (!found) return fail("not_found");
      const daily = found.daily.map(({ number, ...game }) => ({ ...game, date: dayOf(number, Date.now()).date }));
      return json({ ...found, daily });
    }
    if (path === "accounts") return json(await store.list(url.searchParams.get("q") ?? "", url.searchParams.get("sort") ?? ""));
    if (path === "log" && !id) return json({ rows: await store.log() });
    if (path === "stats" && !id) return showStats(env, Number(url.searchParams.get("days")));
  }
  if (request.method !== "POST" || path !== "accounts" || !action) return fail("not_found");
  if (!isOwnPage(request)) return json({ error: "forbidden" }, 403);

  const body = await request.json<Record<string, unknown> | null>().catch(() => null);
  if (typeof body !== "object" || body === null) return fail("bad_request");
  const account = Number(id);
  if (action === "pin") {
    const result = await store.resetPin(account, body.pin, admin);
    return "error" in result ? fail(result.error) : json(result);
  }
  const failed = action === "unlock" ? await store.unlock(account, admin)
    : action === "name" ? await store.rename(account, body.name, admin)
    : action === "photo" ? await (body.image === null ? store.removePhoto(account, admin) : store.setPhoto(account, body.image, admin))
    : action === "delete" ? await store.remove(account, body.username, admin)
    : { error: "not_found" };
  return failed ? fail(failed.error) : json({ ok: true });
}

/** Alla frågor i ett anrop till servern. Går en fråga inte att köra visas de andra ändå. */
async function showStats(env: Env, days: number): Promise<Response> {
  if (![7, 30, 90].includes(days)) return fail("bad_request");
  const { CF_ACCOUNT_ID: account, CF_ANALYTICS_TOKEN: token } = env;
  if (!isSet(account) || !isSet(token)) return json({ error: "no_token" }, 503);
  const sections = await Promise.all(Object.entries(QUERIES).map(async ([name, { title, note }]) => {
    try {
      const rows = await runQuery(name, days, account, token);
      return { name, title, note, rows: name === "words" ? withWords(rows) : rows };
    } catch (e) {
      console.error(name, e);
      return { name, title, note, rows: null };
    }
  }));
  return json({ sections });
}

/** Dagens ord med datum. Ordet syns först när dagen är slut överallt, så att admin själv kan spela. */
function withWords(rows: Row[]): Row[] {
  const words = new Map<string, string[]>();
  return rows.map(({ number, lang, ...counts }) => {
    const { date, over } = dayOf(Number(number), Date.now());
    if (!over || !isLang(lang)) return { date, lang, word: "?", ...counts };
    const list = words.get(lang) ?? solutionDisplays(lang, 5);
    words.set(lang, list);
    return { date, lang, word: list[(Number(number) - 1) % list.length], ...counts };
  }).reverse();
}
