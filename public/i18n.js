// Gränssnittets texter, från i18n/<språk>.json.
//
//   t("mode.daily")                texten på valt språk (nyckel under "ui" i JSON-filen)
//   t("start.solved", { n: 3 })    {n} i texten ersätts med värdet
//   data-i18n="mode.daily"         i HTML: sätter texten
//   data-i18n-aria="game.home"     i HTML: sätter aria-label, och title på knappar

import { LANGS, LOCALES } from "/site.js";

const dicts = {};
let current = LANGS[0];

export async function loadTexts() {
  await Promise.all(LANGS.map(async (lang) => {
    const response = await fetch(`/i18n/${lang}.json`);
    if (!response.ok) throw new Error(`${lang}.json: ${response.status}`);
    dicts[lang] = await response.json();
  }));
}

export function t(key, values = {}) {
  const text = key.split(".").reduce((node, part) => node?.[part], dicts[current].ui);
  if (text === undefined) {
    console.warn("Text saknas:", current, key);
    return key;
  }
  if (typeof text !== "string") return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
}

/** Språket som texterna visas på */
export const textLang = () => current;

/** Språkets namn på språket självt */
export const langName = (lang) => dicts[lang].meta.name;

/** Spelets korta beskrivning, samma som vid delning */
export const description = () => dicts[current].share.description;

/** Bokstäverna på tangentbordet där man skriver sitt namn */
export const fieldRows = () => dicts[current].meta.keyboard;

/** Samma taggar som servern skriver in, se src/pages.ts. Delning läser dem från servern, men installation läser den öppna sidan. */
function setHeadLang(lang) {
  const set = (selector, name, value) => document.querySelector(selector)?.setAttribute(name, value);
  const { description } = dicts[lang].share;
  set('meta[name="description"]', "content", description);
  set('meta[property="og:description"]', "content", description);
  set('meta[property="og:locale"]', "content", LOCALES[lang]);
  set('link[rel="manifest"]', "href", `/manifest.webmanifest?lang=${lang}`);
}

/** Texten till en knapp eller bild med bara en ikon: för skärmläsare, och som ruta när man håller musen över */
export function setLabel(node, text) {
  node.setAttribute("aria-label", text);
  node.title = text;
}

// Knappar som bara ibland är en ikon, oftast på liggande mobil. style.css gömmer texten där, och då får knappen den som ruta.
document.addEventListener("pointerover", (e) => {
  const button = e.target.closest?.("button.primary, button.pick");
  const text = button?.querySelector(":scope > span");
  if (!text) return;
  if (text.offsetWidth <= 1) button.title = button.getAttribute("aria-label") ?? text.textContent;
  else button.removeAttribute("title");
});

/** Sätter en text som kan ligga i .glide-fit, alltså glida när den inte får plats, se style.css */
export function setText(node, text) {
  node.textContent = text;
  const fit = node.closest(".glide-fit");
  if (fit) fit.dataset.text = text;
}

/** Byter språk på alla texter i sidans HTML. Det som ritas från app.js ritas om där. */
export function setTextLang(lang) {
  current = lang;
  document.documentElement.lang = lang;
  setHeadLang(lang);
  document.querySelectorAll("[data-i18n]").forEach((node) => setText(node, t(node.dataset.i18n)));
  document.querySelectorAll("[data-i18n-aria]").forEach((node) => {
    const text = t(node.dataset.i18nAria);
    if (node.matches("button:not(#ask-hint)")) setLabel(node, text);   // Hjälp har namnet på banderollen, så den behöver ingen ruta
    else node.setAttribute("aria-label", text);
  });
}
