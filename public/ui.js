// Delar som alla spellägen använder: brädet, tangentbordet, meddelanden och delning.

import { t } from "/i18n.js";

export const $ = (id) => document.getElementById(id);
export const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
export const flag = (lang) => el("img", { src: `/flags/${lang}.svg`, alt: "" });   // storleken står i style.css
export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const calm = matchMedia("(prefers-reduced-motion: reduce)");

// Webbläsaren kan neka lagring. Då går det ändå att spela, men inget sparas.
export const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(`wordisco:${key}`)); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(`wordisco:${key}`, JSON.stringify(value)); } catch {} },
};

export async function api(path, body) {
  const options = body && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
  const response = await fetch(path, options || undefined);
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), { code: data.error });
  return data;
}

/** Ritar ett tomt bräde med `rows` rader och `length` rutor per rad */
export function drawBoard(rows, length) {
  $("board").classList.remove("party");
  $("board").style.setProperty("--length", length);
  $("board").replaceChildren(...Array.from({ length: rows }, (_, r) => {
    const row = el("div", { className: "row" });
    for (let i = 0; i < length; i++) {
      const tile = el("div", { className: "tile" });
      tile.setAttribute("role", "img");
      tile.style.setProperty("--i", i);
      tile.style.setProperty("--beat", (r + i * 3) % 4);
      row.append(tile);
    }
    return row;
  }));
}

/** Markören hamnar i radens första tomma ruta, men inte under nedräkningen 3-2-1. Den syns bara på den aktiva raden. */
function placeCaret(row) {
  const tiles = [...row.children];
  const next = $("count").hidden ? tiles.find((tile) => !/\b(filled|g|y|x)\b/.test(tile.className)) : null;
  tiles.forEach((tile) => tile.classList.toggle("caret", tile === next));
}

/** Raden man skriver på är störst. Utan rad (null) är alla lika små, till exempel när spelet är slut. */
export function setActiveRow(active) {
  [...$("board").children].forEach((row, r) => row.classList.toggle("active", r === active));
  if ($("board").children[active]) placeCaret($("board").children[active]);
  // Bara om brädet inte får plats ovanför tangentbordet
  $("board").children[active]?.scrollIntoView({ block: "nearest", behavior: calm.matches ? "auto" : "smooth" });
}

/** `hint` är bokstäver man fått på rätt plats, med mellanslag däremellan. De syns svagt tills man skrivit något i rutan. */
export function drawRow(r, word = "", marks, hint = "") {
  [...$("board").children[r].children].forEach((tile, i) => {
    const letter = word[i] ?? "";
    tile.textContent = letter;
    tile.className = `tile ${marks?.[i] ?? (letter && "filled")}`;
    tile.setAttribute("aria-label", letter ? (marks ? `${letter}, ${t(`mark.${marks[i]}`)}` : letter) : t("game.empty"));
    const given = letter ? "" : (hint[i] ?? "").trim();
    tile.classList.toggle("hint", !!given);
    tile.dataset.hint = given;
    if (given) tile.setAttribute("aria-label", `${given}, ${t("mark.g")}`);
  });
  placeCaret($("board").children[r]);
}

/** Tänder en rad ruta för ruta. Klar när animationen är det. */
export async function revealRow(r, word, marks) {
  const row = $("board").children[r];
  row.classList.add("reveal");
  drawRow(r, word, marks);
  if (!calm.matches) await wait(word.length * 170 + 120);
  row.classList.remove("reveal");
}

/** Vinst: brädet blir ett dansgolv en stund */
export async function party() {
  $("board").classList.add("party");
  if (!calm.matches) await wait(1500);
}

export function shakeRow(r) {
  const row = $("board").children[r];
  row.classList.remove("shake");
  void row.offsetWidth;
  row.classList.add("shake");
}

/**
 * Lägger till en bokstav om den finns i språket och får plats. På ett vanligt tangentbord kan man
 * skriva É eller Ç, och då används språkets egen förenkling (`replace` i src/languages.ts).
 */
export function typeLetter(word, key, { keyboard, replace }, length) {
  const letters = replace[key] ?? key;
  const known = [...letters].every((letter) => keyboard.join("").includes(letter));
  return known && word.length + letters.length <= length ? word + letters : word;
}

export const keyButton = (key, text = key, wide = false) => {
  const button = el("button", { type: "button", className: wide ? "key wide" : "key", textContent: text });
  button.dataset.key = key;
  if (key === "Backspace") button.setAttribute("aria-label", t("game.back"));
  return button;
};

export function drawKeyboard(keyboard) {
  const last = keyboard.length - 1;
  // För liggande mobil, där tangentbordet delas, på samma sätt som i fields.js: --half är tangenterna i den längsta halvan
  // och --lead hur många färre radens vänstra halva har. Sudda är en tangent bred och Gissa två.
  const lefts = keyboard.map((letters) => Math.ceil(letters.length / 2));
  const rights = keyboard.map((letters, r) => letters.length - lefts[r] + (r === last ? 3 : 0));
  const half = Math.max(...lefts, ...rights);
  $("keyboard").style.setProperty("--half", half);
  $("keyboard").replaceChildren(...keyboard.map((letters, r) => {
    const row = el("div", { className: "keys" });
    row.style.setProperty("--lead", half - lefts[r]);
    row.append(...[...letters].map((letter) => keyButton(letter)));
    row.children[lefts[r]].dataset.split = "";   // första tangenten i högra halvan. Inte en klass, för colorKeys skriver över dem.
    if (r === last) {
      row.append(keyButton("Backspace", "⌫", true), keyButton("Enter", t("game.enter"), true));
    }
    return row;
  }));
}

/** `hint` är bokstäver man fått från start, se Hint i src/room-state.ts */
export function colorKeys({ guesses, marks, hint }) {
  const best = {};
  for (const letter of hint?.yellow ?? "") best[letter] = "y";
  for (const letter of hint?.green.replaceAll(" ", "") ?? "") best[letter] = "g";
  guesses.forEach((word, r) => [...word].forEach((letter, i) => {
    const mark = marks[r][i];
    if ("xyg".indexOf(mark) > "xyg".indexOf(best[letter] ?? "")) best[letter] = mark;
    best[letter] ??= mark;
  }));
  document.querySelectorAll("#keyboard .key:not(.wide)").forEach((key) => {
    const mark = best[key.dataset.key];
    key.className = `key ${mark ?? ""}`;
    if (mark) key.setAttribute("aria-label", `${key.dataset.key}, ${t(`mark.${mark}`)}`);
  });
}

/** Kopierar text. Det nya sättet kräver https, så på 192-adressen används det gamla. */
export async function copy(text) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  const area = el("textarea", { value: text, readOnly: true, style: "position:fixed;opacity:0" });
  // Utanför en öppen dialog går inget att markera
  (document.querySelector("dialog[open]") ?? document.body).append(area);
  area.select();
  const ok = document.execCommand("copy");
  area.remove();
  if (!ok) throw new Error("copy");
}

/** Öppnar mobilens delningsruta, eller kopierar */
export async function shareText(text, copied) {
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { return await navigator.share({ text }); } catch (error) { if (error.name === "AbortError") return; }
  }
  try {
    await copy(text);
    toast(copied);
  } catch { toast(t("message.shareFail")); }
}

let toastTimer;
export function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 1900);
}
