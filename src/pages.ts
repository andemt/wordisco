import en from "../public/i18n/en.json";
import es from "../public/i18n/es.json";
import fr from "../public/i18n/fr.json";
import no from "../public/i18n/no.json";
import sv from "../public/i18n/sv.json";
import { FALLBACK, isPage, LANGS, LOCALES, splitPath, withLang } from "../public/site.js";
import type { Lang } from "./languages.ts";

const share: Record<Lang, { description: string }> = { sv: sv.share, en: en.share, no: no.share, fr: fr.share, es: es.share };

/**
 * Alla sidor är samma index.html. Den som bygger en förhandsvisning av en länk (iMessage, WhatsApp, Slack)
 * kör inte vår JavaScript, så texterna för delning måste skrivas in här, på språket i adressen.
 * Ger null om adressen inte finns.
 */
export async function handlePage(request: Request, env: Env, url: URL): Promise<Response | null> {
  if (!["GET", "HEAD"].includes(request.method)) return null;
  const { prefix, lang: found, path } = splitPath(url.pathname);
  if (!isPage(path)) return null;
  const lang = (found ?? FALLBACK) as Lang;
  // /se -> /sv och /fi -> /en. 302, så att ingen minns det när finska finns.
  if (prefix && prefix !== lang) return Response.redirect(url.origin + withLang(lang, path) + url.search, 302);

  const page = await env.ASSETS.fetch(new Request(new URL("/", url), { method: request.method }));
  if (!page.ok) return page;
  const set = (name: string, value: string) => ({ element(node: Element) { node.setAttribute(name, value); } });
  const others = LANGS.filter((other) => other !== lang) as Lang[];
  const links = [
    ...LANGS.map((other) => `<link rel="alternate" hreflang="${other}" href="${url.origin}${withLang(other, path)}">`),
    `<link rel="alternate" hreflang="x-default" href="${url.origin}${path}">`,
    ...others.map((other) => `<meta property="og:locale:alternate" content="${LOCALES[other]}">`),
  ].join("");
  const html = new HTMLRewriter()
    // Kommentarerna i index.html är till för oss och ska inte skickas till spelarna.
    .onDocument({ comments(comment) { comment.remove(); } })
    .on("html", set("lang", lang))
    .on('meta[name="description"], meta[property="og:description"]', set("content", share[lang].description))
    .on('meta[property="og:locale"]', set("content", LOCALES[lang]))
    .on('meta[property="og:url"]', set("content", url.origin + (prefix ? withLang(lang, path) : path)))
    .on('meta[property="og:image"]', set("content", `${url.origin}/icons/icon-512.png`))
    // Utan språk i adressen vet bara webbläsaren vilket det blir. Då sätts länken i i18n.js, så att fel manifest inte hinner läsas.
    .on('link[rel="manifest"]', prefix ? set("href", `/manifest.webmanifest?lang=${lang}`) : { element(node) { node.removeAttribute("href"); } })
    .on("head", { element(node) { node.append(links, { html: true }); } })
    .transform(page);
  const response = new Response(html.body, html);
  response.headers.delete("ETag");             // samma fil blir olika sidor
  response.headers.set("Cache-Control", "no-cache");
  response.headers.set("Content-Language", lang);
  return response;
}

/**
 * Manifestet, som används när spelet läggs på hemskärmen: beskrivning och startsida på språket i ?lang.
 * `id` i filen är detsamma för alla språk, så att det räknas som samma app.
 */
export async function handleManifest(env: Env, url: URL): Promise<Response> {
  const wanted = url.searchParams.get("lang") ?? "";
  const lang = (LANGS.includes(wanted) ? wanted : FALLBACK) as Lang;
  const file = await env.ASSETS.fetch(new Request(new URL("/manifest.webmanifest", url)));
  if (!file.ok) return file;
  const manifest = { ...(await file.json<object>()), lang, description: share[lang].description, start_url: withLang(lang, "/") };
  return Response.json(manifest, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-cache" } });
}
