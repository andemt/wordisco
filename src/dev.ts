import { accounts, sessionOf } from "./accounts.ts";
import { dayNumber } from "./dates.ts";
import designFrame from "./design-frame.html";
import designPage from "./design.html";
import panel from "./dev-panel.html";
import { judge } from "./judge.ts";
import { isLang, type Lang } from "./languages.ts";
import type { Room } from "./room.ts";
import { findSolution, getSetup, MAX_GUESSES } from "./solo.ts";
import { solutionWords } from "./words.ts";

// Testpanelen, med låtsasspelare i rummen och rätt svar när man spelar. Finns bara när spelet körs med `pnpm dev`, aldrig på det publicerade
// spelet. Själva panelen är dev-panel.html.

/** Sätts i wrangler.config.ts */
declare const DEV: boolean;

export const isDev = () => DEV;

/** Lägger till panelen sist på sidan */
export function addPanel(page: Response): Response {
  return new HTMLRewriter().on("body", { element(node) { node.append(panel, { html: true }); } }).transform(page);
}

/**
 * GET /design: alla tangentbord och knappar på en sida. Ramarna i den, /design/<nummer>/frame, är spelets egen index.html utan app.js.
 * Numret är nytt varje gång sidan laddas, och under det ligger också spelets filer. Därför får webbläsaren spara allt: flera hundra ramar
 * delar på en hämtning, och efter en omladdning är allt ändå färskt.
 */
export async function showDesign(env: Env, url: URL): Promise<Response> {
  if (url.pathname === "/design") return new Response(designPage, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  const [, base, path] = url.pathname.match(/^(\/design\/\d+)(\/.+)$/) ?? [];
  if (!path) return new Response("Not found", { status: 404 });
  const found = path === "/api/solo" ? getSetup(url)
    : path === "/frame" ? framePage(await env.ASSETS.fetch(new Request(new URL("/", url))), base)
    : await env.ASSETS.fetch(new Request(new URL(path, url)));
  const response = new Response(found.body, found);
  response.headers.delete("ETag");
  if (found.ok) response.headers.set("Cache-Control", "private, max-age=86400, immutable");
  return response;
}

function framePage(page: Response, base: string): Response {
  const remove = { element(node: Element) { node.remove(); } };
  const move = (name: string) => ({ element(node: Element) { node.setAttribute(name, base + node.getAttribute(name)); } });
  // Importkartan gör att också filernas egna "/ui.js" och liknande hämtas under numret
  const imports = `<script type="importmap">${JSON.stringify({ imports: { "/": `${base}/` } })}</script>`;
  return new HTMLRewriter()
    .on('script[src="/app.js"], link[rel="manifest"], link[rel~="icon"], link[rel="apple-touch-icon"]', remove)
    .on('link[rel="stylesheet"]', move("href"))
    .on('img[src^="/"]', move("src"))
    .on("head", { element(node) { node.prepend(imports, { html: true }); } })
    .on("body", { element(node) { node.append(designFrame, { html: true }); } })
    .transform(page);
}

/** Låtsasspelare använder aldrig ditt konto, annars skulle de räknas i din egen statistik */
export function asGuest(request: Request): Request {
  const headers = new Headers(request.headers);
  headers.delete("Cookie");
  return new Request(request, { headers });
}

/**
 * POST /api/dev/guess { lang, length, guesses, marks, smart } -> { word }
 * En smart gissning passar med allt man vet hittills. Annars blir det vilket ord som helst.
 */
export async function pickGuess(request: Request): Promise<Response> {
  const { lang, length, guesses, marks, smart } = await request.json<{ lang: unknown; length: number; guesses: string[]; marks: string[]; smart: boolean }>();
  if (!isLang(lang)) return Response.json({ error: "bad_lang" }, { status: 400 });
  const all = solutionWords(lang, length).filter((word) => !guesses.includes(word));
  const fits = smart ? all.filter((word) => guesses.every((guess, i) => judge(guess, word).join("") === marks[i])) : [];
  const words = fits.length ? fits : all;
  return Response.json({ word: words[Math.floor(Math.random() * words.length)] });
}

/** POST /api/dev/shorten { room, seconds }: bara så många sekunder kvar av rundan */
export async function shortenRound(request: Request, env: Env): Promise<Response> {
  const { room, seconds } = await request.json<{ room: string; seconds: number }>();
  await (env.ROOMS as unknown as DurableObjectNamespace<Room>).getByName(room).shorten(seconds);
  return Response.json({ ok: true });
}

/** POST /api/dev/win { room, tokens }: en av låtsasspelarna vinner, om ingen annan redan leder ensam */
export async function letBotWin(request: Request, env: Env): Promise<Response> {
  const { room, tokens } = await request.json<{ room: string; tokens: string[] }>();
  await (env.ROOMS as unknown as DurableObjectNamespace<Room>).getByName(room).letOneWin(tokens);
  return Response.json({ ok: true });
}

/** POST /api/dev/place { room, token, place }: rundan tar slut och spelaren hamnar på den platsen */
export async function finishAs(request: Request, env: Env): Promise<Response> {
  const { room, token, place } = await request.json<{ room: string; token: string; place: number }>();
  await (env.ROOMS as unknown as DurableObjectNamespace<Room>).getByName(room).finishAs(token, place);
  return Response.json({ ok: true });
}

/** POST /api/dev/solution { lang, mode, ... } -> { answer, display, wrong, maxGuesses }. `wrong` är andra ord, för att missa med flit. */
export async function showSolution(request: Request): Promise<Response> {
  const body = await request.json<Record<string, unknown>>();
  if (!isLang(body.lang)) return Response.json({ error: "bad_lang" }, { status: 400 });
  const found = findSolution(body.lang, body);
  if (typeof found === "string") return Response.json({ error: found }, { status: 400 });
  const { word: answer, display } = found.solution;
  return Response.json({ answer, display, wrong: wrongWords(body.lang, answer), maxGuesses: MAX_GUESSES });
}

/** Andra ord än svaret. Dubbelt så många som behövs, om spelaren redan har gissat på några av dem. */
function wrongWords(lang: Lang, answer: string): string[] {
  const others = solutionWords(lang, answer.length).filter((word) => word !== answer);
  const start = Math.floor(Math.random() * (others.length - 2 * MAX_GUESSES));
  return others.slice(start, start + 2 * MAX_GUESSES);
}

/** POST /api/dev/lost-bots { room, prefix } -> { bots }: låtsasspelare i rummet som ingen panel styr */
export async function lostBots(request: Request, env: Env): Promise<Response> {
  const { room, prefix } = await request.json<{ room: string; prefix: string }>();
  return Response.json({ bots: await (env.ROOMS as unknown as DurableObjectNamespace<Room>).getByName(room).lostBots(prefix) });
}

/** POST /api/dev/room-solution { room, token } -> { lang, answer, display } */
export async function showRoomSolution(request: Request, env: Env): Promise<Response> {
  const { room, token } = await request.json<{ room: string; token: string }>();
  const found = await (env.ROOMS as unknown as DurableObjectNamespace<Room>).getByName(room).solution(token);
  return found ? Response.json(found) : Response.json({ error: "no_round" }, { status: 400 });
}

/** POST /api/dev/miss { room, token } -> { last }: fel på alla gissningar utom den sista. `last` är ett fel ord till den. */
export async function missRound(request: Request, env: Env): Promise<Response> {
  const { room, token } = await request.json<{ room: string; token: string }>();
  const stub = (env.ROOMS as unknown as DurableObjectNamespace<Room>).getByName(room);
  const found = await stub.solution(token);
  return Response.json({ last: found && await stub.missUntilLast(token, wrongWords(found.lang, found.answer)) });
}

/** POST /api/dev/forget-daily { lang, date, won }: tar bort dagens ord från kontot */
export async function forgetDaily(request: Request, env: Env): Promise<Response> {
  const { lang, date, won } = await request.json<{ lang: string; date: string; won: boolean }>();
  const [token, number] = [sessionOf(request), dayNumber(date, Date.now())];
  if (number === null) return Response.json({ error: "bad_date" }, { status: 400 });
  if (token) await accounts(env).forgetDaily(token, lang, number, won);
  return Response.json({ ok: true });
}
