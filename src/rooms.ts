import { accounts, sameOrigin, sessionOf } from "./accounts.ts";
import { isLang } from "./languages.ts";
import type { Room } from "./room.ts";

// Utan 0/O, 1/I/L, som är lätta att blanda ihop när koden läses upp
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE = new RegExp(`^[${LETTERS}]{4}$`);

function newCode(): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => LETTERS[n % LETTERS.length]).join("");
}

/** POST /api/rooms { lang, settings? } -> { code } */
export async function createRoom(request: Request, env: Env): Promise<Response> {
  const body = await request.json<{ lang?: unknown; settings?: unknown } | null>().catch(() => null);
  const lang = body?.lang;
  if (!isLang(lang)) return Response.json({ error: "bad_lang" }, { status: 400 });
  const rooms = env.ROOMS as unknown as DurableObjectNamespace<Room>;
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newCode();
    if (await rooms.getByName(code).create(code, lang, body?.settings)) return Response.json({ code });
  }
  return Response.json({ error: "try_again" }, { status: 503 });
}

/** GET /api/rooms/K7PX -> { exists }. Så att startsidan kan säga till innan man lämnar den. */
export async function findRoom(env: Env, code: string): Promise<Response> {
  if (!CODE.test(code)) return Response.json({ exists: false });
  const rooms = env.ROOMS as unknown as DurableObjectNamespace<Room>;
  return Response.json({ exists: await rooms.getByName(code).exists() });
}

/** GET /api/rooms/K7PX/live – öppnar liveanslutningen till rummet. `botAccount` är bara för testpanelen. */
export async function connect(request: Request, env: Env, code: string, botAccount: number | null = null): Promise<Response> {
  if (!CODE.test(code)) return new Response("Not found", { status: 404 });
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
    return new Response("Expected a WebSocket", { status: 426 });
  }
  if (!sameOrigin(request)) return new Response("Forbidden", { status: 403 });
  // Rummet får veta vilket konto det är, så att matchen kan räknas i statistiken, och kontots egen bild.
  // Rubrikerna sätts alltid här, så att ingen kan skicka med någon annans.
  const token = sessionOf(request);
  const player = token ? await accounts(env).player(token).catch(() => null) : null;
  const headers = new Headers(request.headers);
  headers.set("X-Account", String(player?.id || botAccount || ""));
  headers.set("X-Photo", player?.photo ?? "");
  headers.delete("Cookie");
  return env.ROOMS.getByName(code).fetch(new Request(request, { headers }));
}
