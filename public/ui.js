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
const openStore = (storage, prefix) => ({
  get(key) { try { return JSON.parse(storage().getItem(prefix + key)); } catch { return null; } },
  set(key, value) { try { storage().setItem(prefix + key, JSON.stringify(value)); } catch {} },
});
export const store = openStore(() => localStorage, "wordisco:");
/** Demons egen lagring, så att den aldrig rör det riktiga. Försvinner när fliken stängs. */
export const demoStore = openStore(() => sessionStorage, "wordisco-demo:");

/**
 * En meny som öppnas från en knapp. Stängs när man väljer något, trycker utanför, går därifrån med Tab eller trycker Esc.
 * style.css visar den efter knappens aria-expanded. Med `blur` släpper knappen fokus när menyn stängs.
 */
export function dropdown(toggle, menu, { blur = false } = {}) {
  const isOpen = () => toggle.getAttribute("aria-expanded") === "true";
  const close = () => {
    if (!isOpen()) return;
    toggle.setAttribute("aria-expanded", "false");
    if (blur) toggle.blur();
  };
  menu.addEventListener("click", (e) => e.target.closest("button") && close());
  for (const event of ["pointerdown", "focusin"]) {
    document.addEventListener(event, (e) => !menu.contains(e.target) && !toggle.contains(e.target) && close());
  }
  document.addEventListener("keydown", (e) => e.key === "Escape" && close());
  return { close, toggle: () => (isOpen() ? close() : toggle.setAttribute("aria-expanded", "true")) };
}

export async function api(path, body) {
  const options = body && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
  const response = await fetch(path, options || undefined);
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), { code: data.error, left: data.left });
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

/** Ordet som gröna rutor, som på brädet. Betyder rutorna flera ord ("pêche, péché") får varje ord sina egna. */
export function answerTiles(lang, words) {
  return words.split(", ").flatMap((word) => {
    const box = el("b", { className: "answer" }, ...[...word.toLocaleUpperCase(lang)].map((letter, i) => {
      const tile = el("i", { textContent: letter });
      // Rutorna gungar i tur och ordning. Klockan avgör var vågen är, så att den inte börjar om när sidan ritas om.
      tile.style.animationDelay = `${i * 110 - 3000 - performance.now() % 3000}ms`;
      return tile;
    }));
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", word);
    return [box, " "];
  });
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
  // För liggande mobil, där tangentbordet delas: --lefts och --rights är tangenterna i den längsta raden på var sida,
  // och --lead hur många färre radens vänstra halva har. De ligger på #game, för brädet och motståndarna räknar också med dem.
  const lefts = keyboard.map((letters) => Math.ceil(letters.length / 2));
  const right = Math.max(...keyboard.slice(0, last).map((letters, r) => letters.length - lefts[r]));
  // Sista raden delas så att Sudda (en tangent bred) och Gissa (två) inte sticker ut utanför raderna ovanför
  lefts[last] = keyboard[last].length - (right - 3);
  const left = Math.max(...lefts);
  $("game").style.setProperty("--lefts", left);
  $("game").style.setProperty("--rights", right);
  $("keyboard").replaceChildren(...keyboard.map((letters, r) => {
    const row = el("div", { className: "keys" });
    row.style.setProperty("--lead", left - lefts[r]);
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

let toastTimer;
export function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 1900);
}

/** Spelarens lokala datum, som 2026-12-30 */
export const today = () => {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
};
