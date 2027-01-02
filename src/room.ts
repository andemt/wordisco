import { DurableObject } from "cloudflare:workers";
import { accounts } from "./accounts.ts";
import type { Lang } from "./languages.ts";
import * as rules from "./room-state.ts";
import { matchEvent, record } from "./stats.ts";
import { isValidWord, randomSolution, solutionWords } from "./words.ts";

const words: rules.Words = { pick: randomSolution, isValid: isValidWord, solutions: solutionWords };

// Koder som webbläsaren känner igen när anslutningen stängs
const NO_ROOM = 4004;
const LEFT = 4001;
const CLOSED = 4002;

/** Det vi vet om en anslutning. token saknas tills spelaren har gått med. */
interface Attachment { account: number | null; photo?: string | null; token?: string }

/**
 * Ett rum. Alla i rummet är anslutna till samma objekt. Det kan läggas i vila
 * mellan meddelandena, så rummets läge sparas vid varje ändring.
 */
export class Room extends DurableObject<Env> {
  private room: rules.Room | undefined;
  /** När väckarklockan ringer. Ställs bara om när tiden ändras, för att spara kvot. */
  private wakeAt = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const stored = ctx.storage.kv.get<rules.Room>("room");
    this.room = stored && rules.upgradeRoom(stored);
    // Svarar på webbläsarens livstecken utan att väcka rummet
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    // Efter en omstart kan anslutningar ha försvunnit utan att vi fått veta det
    if (this.room) {
      for (const [token, player] of Object.entries(this.room.players)) {
        if (!player.bot && player.offlineAt === null && !this.socketsOf(token).length) player.offlineAt = Date.now();
      }
    }
  }

  /** Ger false om koden redan används */
  create(code: string, lang: Lang, saved?: unknown): boolean {
    if (this.room) return false;
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    this.room = rules.createRoom(code, lang, seed, Date.now(), saved);
    this.commit();
    return true;
  }

  exists(): boolean {
    return !!this.room;
  }

  /** Kortar rundan så att `seconds` är kvar. Bara för testpanelen, se dev.ts. */
  shorten(seconds: number) {
    if (this.room?.phase !== "playing") return;
    const endsAt = Math.max(Date.now(), this.room.startsAt) + seconds * 1000;
    for (const player of Object.values(this.room.players)) player.endsAt = Math.min(player.endsAt, endsAt);
    this.commit();
  }

  /** Låter en låtsasspelare vinna om ingen annan gör det. Bara för testpanelen, se dev.ts. */
  letOneWin(tokens: string[]) {
    if (!this.room) return;
    rules.letOneWin(this.room, tokens, Date.now());
    this.commit();
  }

  /** Testpanelens låtsasspelare som har tappat anslutningen. Panelen känner igen sina på början av token. Bara för testpanelen, se dev.ts. */
  lostBots(prefix: string) {
    return Object.entries(this.room?.players ?? {}).filter(([token, p]) => token.startsWith(prefix) && p.offlineAt !== null)
      .map(([token, { name, avatar, color, lang, account }]) => ({ token, look: { name, avatar, color, lang }, member: account === rules.BOT_ACCOUNT }));
  }

  /** Rätt svar för spelaren i rundan som pågår. Bara för testpanelen, se dev.ts. */
  solution(token: string) {
    const player = this.room?.players[token];
    if (this.room?.phase !== "playing" || !player) return null;
    // En värd som tittar kan ha ett språk som ingen spelar på
    const lang = rules.langOf(this.room, player);
    const [found, { word, display }] = this.room.words[lang] ? [lang, this.room.words[lang]] : Object.entries(this.room.words)[0] as [Lang, { word: string; display: string }];
    return { lang: found, answer: word, display };
  }

  /** Gissar på `wrong` tills spelaren har en gissning kvar. Ger ett ord till den, eller null. Bara för testpanelen, se dev.ts. */
  missUntilLast(token: string, wrong: string[]): string | null {
    const player = this.room?.players[token];
    if (!this.room || !player) return null;
    const unused = wrong.filter((word) => !player.guesses.includes(word));
    const last = unused.pop() ?? null;
    while (player.guesses.length < player.maxGuesses - 1) {
      if (rules.act(this.room, token, { type: "guess", word: unused.pop() ?? "", round: this.room.round }, Date.now(), words)) return null;
    }
    this.commit();
    return last;
  }

  /** Avslutar rundan med spelaren på en viss plats. Bara för testpanelen, se dev.ts. */
  finishAs(token: string, place: number) {
    if (!this.room) return;
    rules.finishAs(this.room, token, place, Date.now());
    this.commit();
  }

  async fetch(request: Request): Promise<Response> {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    // Satt av connect() i rooms.ts
    this.attach(server, { account: Number(request.headers.get("X-Account")) || null, photo: request.headers.get("X-Photo") || null });
    if (!this.room) {
      // Meddelandet kommer fram direkt. Själva stängningen kan dröja någon sekund.
      server.send(JSON.stringify({ type: "gone" }));
      server.close(NO_ROOM, "no_room");
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(socket: WebSocket, data: string | ArrayBuffer) {
    if (!this.room) return socket.close(NO_ROOM, "no_room");
    let message: any;
    try {
      if (typeof data !== "string" || data.length > 1000) throw new Error();
      message = JSON.parse(data);
      if (typeof message?.type !== "string") throw new Error();
    } catch {
      return this.sendError(socket, "bad_request");
    }

    const now = Date.now();
    if (message.type === "join") {
      if (typeof message.token !== "string" || !/^[\w-]{20,64}$/.test(message.token)) {
        return this.sendError(socket, "bad_request");
      }
      const { account, photo } = this.attachment(socket);
      const look = { avatar: message.avatar, color: message.color };
      const error = rules.join(this.room, message.token, message.name, message.lang, now, look, account, photo);
      if (error) return this.sendError(socket, error);
      this.attach(socket, { account, photo, token: message.token });
      return this.commit();
    }

    const token = this.tokenOf(socket);
    if (!token) return this.sendError(socket, "not_joined");
    if (message.type === "close") {
      if (!rules.mayClose(this.room, token)) return this.sendError(socket, "not_admin");
      return this.closeRoom(token);
    }
    const { phase } = this.room;
    const error = rules.act(this.room, token, message, now, words);
    if (error) return this.sendError(socket, error);
    if (message.type === "start" && phase === "lobby") record(this.env, matchEvent("match_start", this.room));
    if (message.type === "lobby" && phase !== "finished") record(this.env, matchEvent("match_cancel", this.room));
    if (message.type === "leave") for (const s of this.socketsOf(token)) s.close(LEFT, "left");
    this.commit(message.type === "guess" ? { guesser: token } : {});
  }

  async webSocketClose(socket: WebSocket) {
    this.disconnected(socket);
  }
  async webSocketError(socket: WebSocket) {
    this.disconnected(socket);
  }

  async alarm() {
    this.wakeAt = 0;
    if (!this.room) return;
    if (rules.isExpired(this.room, Date.now()) && !this.openSockets().length) return this.erase();
    // Någon är kvar i ett gammalt rum: låt det leva vidare
    if (rules.isExpired(this.room, Date.now())) this.room.usedAt = Date.now();
    this.commit({ alarm: true });
  }

  /** Admin stänger rummet: alla får veta det, och allt raderas */
  private async closeRoom(token: string) {
    const by = this.room!.players[token].name;
    const sockets = this.openSockets();
    if (["playing", "roundEnd"].includes(this.room!.phase)) record(this.env, matchEvent("match_cancel", this.room!));
    await this.erase();
    for (const socket of sockets) {
      socket.send(JSON.stringify({ type: "closed", by }));
      socket.close(CLOSED, "closed");
    }
  }

  private async erase() {
    this.room = undefined;
    this.wakeAt = 0;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  private disconnected(socket: WebSocket) {
    const token = this.tokenOf(socket);
    const player = token && this.room?.players[token];
    try { socket.close(); } catch { /* redan stängd */ }
    // Samma spelare kan ha rummet öppet i en flik till
    if (!player || this.socketsOf(token).some((other) => other !== socket)) return;
    player.offlineAt = Date.now();
    this.commit();
  }

  /**
   * Sparar rummet, ställer väckarklockan och visar det nya läget för alla.
   * Har någon bara gissat får de andra bara den nya raden, för att spara trafik. `guesser` är spelaren som
   * gissade. Med `alarm` är det väckarklockan som ringde, oftast för att en bot ska gissa.
   */
  private commit({ guesser, alarm }: { guesser?: string; alarm?: boolean } = {}) {
    const room = this.room!;
    const now = Date.now();
    const { phase: before, admin } = room;
    const guessers = [...(guesser ? [guesser] : []), ...rules.playBots(room, now)];
    rules.advance(room, now);
    this.ctx.storage.kv.put("room", room);
    if (before !== "finished" && room.phase === "finished") {
      this.saveResults(room, now);
      record(this.env, matchEvent("match_end", room));
    }
    const wakeAt = rules.nextWake(room, now);
    if (wakeAt !== this.wakeAt) this.ctx.storage.setAlarm((this.wakeAt = wakeAt));
    // Tog rundan slut, eller bytte rummet värd, behöver alla hela läget
    const onlyGuesses = (guesser || (alarm && guessers.length)) && room.phase === "playing" && room.admin === admin
      && new Set(guessers).size === guessers.length;   // bara den sista raden skickas, så två från samma bot kräver hela läget
    const changes = onlyGuesses ? guessers.map((who) => ({ who, text: JSON.stringify(rules.lastGuess(room, who, now)) })) : null;
    for (const socket of this.openSockets()) {
      const token = this.tokenOf(socket);
      if (!token || !room.players[token]) continue;
      if (changes && token !== guesser) {
        for (const { who, text } of changes) if (rules.seesGuess(room, token, who)) socket.send(text);
      } else socket.send(JSON.stringify(rules.viewFor(room, token, now)));
    }
  }

  /** Räknar matchen i statistiken för dem som har konto */
  private saveResults(room: rules.Room, now: number) {
    const results = rules.matchResults(room);
    if (!results.length) return;
    this.ctx.waitUntil(accounts(this.env).recordDisco(results, `${room.code}:${now}`).catch((e: unknown) => console.error(e)));
  }

  private sendError(socket: WebSocket, code: string) {
    socket.send(JSON.stringify({ type: "error", code }));
  }
  private attach(socket: WebSocket, attachment: Attachment) {
    socket.serializeAttachment(attachment);
  }
  private attachment(socket: WebSocket): Attachment {
    return socket.deserializeAttachment() ?? { account: null };
  }
  private tokenOf(socket: WebSocket): string | null {
    return this.attachment(socket).token ?? null;
  }
  private openSockets() {
    return this.ctx.getWebSockets().filter((socket) => socket.readyState === WebSocket.OPEN);
  }
  private socketsOf(token: string) {
    return this.openSockets().filter((socket) => this.tokenOf(socket) === token);
  }
}
