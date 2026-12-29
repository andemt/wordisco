import { LANGS } from "../public/site.js";
import { playDemo, type Request as DemoRequest } from "./demo-state.ts";
import { isLang, type Lang } from "./languages.ts";
import type { Words } from "./room-state.ts";
import { isValidWord, randomSolution, solutionWords } from "./words.ts";

const words: Words = { pick: randomSolution, isValid: isValidWord, solutions: solutionWords };
/** Läget är ungefär 10 kB med alla spelare */
const MAX_SIZE = 40_000;

/**
 * POST /api/demo { state, lang, settings, message } -> { state, now, updates }
 *
 * Demon sparas inte på servern, och rör varken rummen eller databasen. `state` är det webbläsaren
 * fick förra gången, så det går att fuska med. Det gör inget, för man lurar bara sig själv.
 */
export async function handleDemo(request: Request): Promise<Response> {
  const refuse = (error: string) => Response.json({ error }, { status: 400 });
  try {
    const text = await request.text();
    if (text.length > MAX_SIZE) return refuse("bad_request");
    const body: DemoRequest = JSON.parse(text);
    if (!isLang(body.lang)) return refuse("bad_lang");
    const result = playDemo(body, Date.now(), words, LANGS as Lang[]);
    return "error" in result ? refuse(result.error) : Response.json(result);
  } catch {
    return refuse("bad_request");      // till exempel ett läge från en äldre version
  }
}
