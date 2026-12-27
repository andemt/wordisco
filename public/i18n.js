// Gränssnittets texter, från i18n/<språk>.json.
//
//   t("mode.daily")                texten på valt språk (nyckel under "ui" i JSON-filen)
//   t("start.solved", { n: 3 })    {n} i texten ersätts med värdet
//   data-i18n="mode.daily"         i HTML: sätter texten
//   data-i18n-aria="game.home"     i HTML: sätter aria-label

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

/** Byter språk på alla texter i sidans HTML. Det som ritas från app.js ritas om där. */
export function setTextLang(lang) {
  current = lang;
  document.documentElement.lang = lang;
  setHeadLang(lang);
  document.querySelectorAll("[data-i18n]").forEach((node) => { node.textContent = t(node.dataset.i18n); });
  document.querySelectorAll("[data-i18n-aria]").forEach((node) => { node.setAttribute("aria-label", t(node.dataset.i18nAria)); });
}
