import panel from "./dev-panel.html";
import { judge } from "./judge.ts";
import { isLang } from "./languages.ts";
import { solutionWords } from "./words.ts";

// Testpanelen med låtsasspelare. Finns bara när spelet körs med `pnpm dev`, aldrig på det publicerade
// spelet. Den visar sig bara på datorer, så att mobilen ser spelet som vanligt. Själva panelen är dev-panel.html.

/** Sätts i wrangler.config.ts */
declare const DEV: boolean;

export const isDev = () => DEV;

/** Lägger till panelen sist på sidan */
export function addPanel(page: Response): Response {
  return new HTMLRewriter().on("body", { element(node) { node.append(panel, { html: true }); } }).transform(page);
}

/** Låtsasspelare är aldrig inloggade, annars skulle de räknas i din egen statistik */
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
