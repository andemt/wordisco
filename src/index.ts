import { accounts, handleAccount, sessionOf } from "./accounts.ts";
import { handleAdmin, showAdmin } from "./admin.ts";
import { handleAuth } from "./auth.ts";
import { handleDemo } from "./demo.ts";
import { addPanel, asGuest, finishAs, forgetDaily, isDev, letBotWin, lostBots, missRound, pickGuess, shortenRound, showDesign, showRoomSolution, showSolution } from "./dev.ts";
import { handleManifest, handlePage } from "./pages.ts";
import { showPhoto } from "./photos.ts";
import { connect, createRoom, findRoom } from "./rooms.ts";
import { BOT_ACCOUNT } from "./room-state.ts";
import { getDaily, getSetup, guess, hint } from "./solo.ts";
import { record, shareOf, visitOf } from "./stats.ts";

// Cloudflare hittar klassen här, se cloudflare.config.ts
export { Room } from "./room.ts";

/** Datorns adress på wifi när spelet körs lokalt, se wrangler.config.ts */
declare const LAN_ADDRESS: string;

// Filer i public/ skickas direkt av Cloudflare. Allt annat hamnar här, och även "/" och manifestet (se cloudflare.config.ts).
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    // www.wordisco.com -> wordisco.com, så att det som sparas i webbläsaren alltid hör till samma adress
    if (url.hostname.startsWith("www.")) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.href, 301);
    }
    const room = url.pathname.match(/^\/api\/rooms\/([^/]+)\/live$/);
    if (room && request.method === "GET") {
      const bot = isDev() ? url.searchParams.get("bot") : null;
      if (bot === null) return connect(request, env, room[1]);
      return connect(asGuest(request), env, room[1], bot === "member" ? BOT_ACCOUNT : null);
    }
    const lookup = url.pathname.match(/^\/api\/rooms\/([^/]+)$/);
    if (lookup && request.method === "GET") return findRoom(env, lookup[1]);
    const account = url.pathname.match(/^\/api\/account(?:\/([a-z]+))?$/);
    if (account) return handleAccount(request, env, account[1] ?? "");
    const photo = url.pathname.match(/^\/photo\/([0-9a-f]{16})$/);
    if (photo && request.method === "GET") return showPhoto(env, photo[1]);
    // Adminsidan. I "pnpm dev" behövs ingen inloggning.
    if (/^\/admin\/?$/.test(url.pathname)) return showAdmin(request, env, isDev());
    if (url.pathname.startsWith("/api/admin/")) return handleAdmin(request, env, url, isDev());
    if (url.pathname.startsWith("/auth/")) return handleAuth(request, env, url);
    if (isDev() && request.method === "GET" && /^\/design(\/|$)/.test(url.pathname)) return showDesign(env, url);
    switch (`${request.method} ${url.pathname}`) {
      case "GET /api/health":
        return Response.json({ ok: true });
      case "GET /api/lan":
        // Bara för den som sitter vid datorn, aldrig på det publicerade spelet
        if (!["localhost", "127.0.0.1"].includes(url.hostname)) break;
        return Response.json({ address: LAN_ADDRESS });
      case "POST /api/dev/guess":
        if (!isDev()) break;
        return pickGuess(request);
      case "POST /api/dev/shorten":
        if (!isDev()) break;
        return shortenRound(request, env);
      case "POST /api/dev/win":
        if (!isDev()) break;
        return letBotWin(request, env);
      case "POST /api/dev/place":
        if (!isDev()) break;
        return finishAs(request, env);
      case "POST /api/dev/solution":
        if (!isDev()) break;
        return showSolution(request);
      case "POST /api/dev/lost-bots":
        if (!isDev()) break;
        return lostBots(request, env);
      case "POST /api/dev/room-solution":
        if (!isDev()) break;
        return showRoomSolution(request, env);
      case "POST /api/dev/miss":
        if (!isDev()) break;
        return missRound(request, env);
      case "POST /api/dev/forget-daily":
        if (!isDev()) break;
        return forgetDaily(request, env);
      case "GET /manifest.webmanifest":
        return handleManifest(env, url);
      case "GET /api/solo":
        return getSetup(url);
      case "GET /api/solo/daily":
        return getDaily(request, env, url);
      case "POST /api/solo/guess":
        return guess(request, env);
      case "POST /api/solo/hint":
        return hint(request);
      case "POST /api/demo":
        return handleDemo(request);
      case "POST /api/rooms":
        return createRoom(request, env);
    }
    const page = await handlePage(request, env, url);
    if (!page) return new Response("Not found", { status: 404 });
    const visit = page.ok && visitOf(request);
    if (visit) {
      record(env, visit);
      // Sidan väntar inte på att den delade länken räknas
      const share = shareOf(url);
      if (share && share.code !== "-") ctx.waitUntil(accounts(env).countShare(share, sessionOf(request)).catch((e: unknown) => console.error(e)));
    }
    return page.ok && isDev() ? addPanel(page) : page;
  },
} satisfies ExportedHandler<Env>;
