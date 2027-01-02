// Delar som alla spellägen använder: brädet, tangentbordet, meddelanden och delning.

import { setLabel, t } from "/i18n.js";

export const $ = (id) => document.getElementById(id);
export const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
export const flag = (lang) => el("img", { src: `/flags/${lang}.svg`, alt: "" });   // storleken står i style.css
/** Texten och knappen i stället för tangentbordet, när ordet inte gick att hämta */
export function offline(onclick) {
  const button = el("button", { type: "button", id: "retry", className: "secondary", onclick });
  button.innerHTML = '<svg width="28" height="30" aria-hidden="true"><use href="#i-restart-stripes-color"/></svg>';
  button.append(t("message.retry"));
  return [el("p", { id: "offline", textContent: t("message.offline") }), button];
}
export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const calm = matchMedia("(prefers-reduced-motion: reduce)");

/** Figuren `face` med hörlurar, som visar vem som är admin i lobbyn: den som är DJ. Används också på designsidan. */
export function adminFace(face) {
  const mark = el("span", { className: "headphones", title: t("room.admin") });
  mark.setAttribute("role", "img");
  mark.setAttribute("aria-label", t("room.admin"));
  mark.innerHTML = '<svg width="56" height="56" aria-hidden="true"><use href="#i-headphones-color"/></svg>';
  return el("span", { className: "admin-face" }, face, mark);
}

/** Slutar texten med "…" tänds prickarna en i taget, om och om igen, se .dots i style.css. Ritas bara om när texten ändras, så att de inte börjar om. */
export function setWaiting(node, text) {
  if (node.dataset.text === text) return;
  node.dataset.text = text;
  const dots = el("span", { className: "dots" }, ...[1, 2, 3].map(() => el("i", { textContent: "." })));
  dots.setAttribute("aria-hidden", "true");
  node.replaceChildren(...(text.endsWith("…") ? [text.slice(0, -1), dots] : [text]));
}

/**
 * Den runda plattan där admin har Starta eller nästa runda: admins figur `face` och ordet Väntar.
 * Hela texten läses upp, och visas i bubblan efter plattan när man trycker. Utan `text` göms den. Används också på designsidan.
 */
export function drawWaiter(plate, face, text) {
  const tip = plate.nextElementSibling;
  plate.hidden = !text;
  if (!text) return void (tip.hidden = true);
  setLabel(plate, text);
  tip.textContent = text;
  setWaiting(plate.querySelector(".word"), t("room.waiting"));
  plate.querySelector(".face").replaceChildren(adminFace(face));
}

/** Ett namn i spelarlistan, i poänglistan, på prispallen eller under en motståndares bräde. Får det inte plats glider det fram och tillbaka, se .glide i style.css. */
export function glidingName(name) {
  const text = el("span", { textContent: name });
  // Listan ritas om vid varje ändring. Klockan avgör var namnet är, så att det inte börjar om då. Ett varv, fram och tillbaka, är 5 s.
  text.style.animationDelay = `-${performance.now() % 5000}ms`;
  const fit = el("b", { className: "glide-fit" }, el("span", { className: "glide" }, text));
  fit.dataset.text = name;
  return fit;
}
/** Namnen som får plats i `list` står still */
export function stillNames(list) {
  const names = [...list.querySelectorAll(".glide")];
  const fits = names.map((name) => name.firstChild.offsetWidth <= name.clientWidth - 2 * parseFloat(getComputedStyle(name).paddingLeft) + 1);   // 1 px för avrundning
  names.forEach((name, i) => name.classList.toggle("fits", fits[i]));
}

/** "Anna vann!" som delar, med namnet för sig, så att det aldrig delas mitt i. Ett utropstecken intill namnet följer med det. */
export function wonBy(name) {
  const [before, after] = t("room.wonBy").split("{name}");
  const lead = before.match(/\S*$/)[0], tail = after.match(/^\S*/)[0];
  return [before.slice(0, before.length - lead.length), el("span", { className: "winner-name" }, el("span", { textContent: lead + name + tail })), after.slice(tail.length)];
}
const SMALLEST = .6;   // så mycket av rubrikens storlek har namnet minst kvar
/** Ryms inte vinnarens namn på en egen rad i rubriken krymper det. Räcker inte det glider det, se .glide i style.css. */
export function fitWinner(title) {
  const name = title.querySelector(".winner-name");
  if (!name) return;
  name.classList.remove("glide");
  name.style.fontSize = name.style.width = "";
  const { paddingLeft, paddingRight } = getComputedStyle(title);
  const room = title.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
  if (room <= 0 || name.offsetWidth <= room) return;   // 0: rubriken visas inte
  const size = Math.floor(room / name.offsetWidth * 100) / 100;
  name.style.fontSize = `${Math.max(size, SMALLEST)}em`;
  if (size >= SMALLEST) return;
  name.style.width = `${room}px`;
  name.classList.add("glide");
}

/** En pallplats: figuren `face` på en högtalarlåda med placeringen (1–3) i baselementet. Används också på designsidan. */
export function podiumStep(face, name, score, place) {
  const step = el("div", { className: `step ${["top", "silver", "bronze"][place - 1]}` },
    face,
    glidingName(name),
    el("span", { textContent: t("room.points", { n: score }) }),
    el("div", { className: "block" }, el("div", { className: "woofer", textContent: place })));
  if (place === 1) step.insertAdjacentHTML("afterbegin", '<svg width="26" height="26" aria-hidden="true"><use href="#i-crown"/></svg>');
  return step;
}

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

let pressed = null;   // den senaste knappen man tryckte på, och när
document.addEventListener("click", (e) => { pressed = { button: e.target.closest?.("button"), time: performance.now() }; }, true);
/**
 * Öppnar en låda. På dator och surfplatta svävar den ovanför knappen man tryckte på, med en pil ner mot den, se .pointed i style.css.
 * Språklådan ligger i stället under sin knapp, med pilen uppåt. Kom man hit utan knapp, till exempel med webbläsarens bakåtknapp, är den en vanlig låda i mitten.
 */
export function openDrawer(drawer, button = pressed && performance.now() - pressed.time < 500 ? pressed.button : null) {
  if (drawer.open) return;
  aimDrawer(drawer, button);
  drawer.showModal();
}
/** --from är hur långt från fönstrets mitt knappen ligger, --lift hur långt från nederkanten dess överkant är, och --drop hur långt ner dess underkant är */
export function aimDrawer(drawer, button) {
  const box = button?.getBoundingClientRect();
  drawer.classList.toggle("pointed", !!box?.width);
  if (!box?.width) return;
  drawer.style.setProperty("--from", `${Math.round(box.left + box.width / 2 - document.documentElement.clientWidth / 2)}px`);
  drawer.style.setProperty("--lift", `${Math.round(innerHeight - box.top)}px`);
  drawer.style.setProperty("--drop", `${Math.round(box.bottom)}px`);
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

/** En väg genom punkterna med rundade hörn. Radien blir mindre där två hörn ligger tätt. */
function roundedPath(points, radius) {
  const toward = ([x, y], [u, v], by) => {
    const length = Math.hypot(u - x, v - y) || 1;
    const part = Math.min(by, length / 2) / length;
    return `${x + (u - x) * part} ${y + (v - y) * part}`;
  };
  return `${points.map((point, i) => {
    const [before, after] = [points.at(i - 1), points[(i + 1) % points.length]];
    return `${i ? "L" : "M"}${toward(point, before, radius)}Q${point.join(" ")} ${toward(point, after, radius)}`;
  }).join("")}Z`;
}

/** Gissa på bred dator har en form som Enter: den går in till vänster vid den nedersta raden, lika långt på alla språk. Ritar formen efter knappens storlek. Lagren är framkanten, den ljusa överkanten, ytan och den inre ramen, som på de andra tangenterna. */
function drawGuessShape(button) {
  const svg = button.querySelector(".guess-shape");
  if (getComputedStyle(svg).display === "none") return;
  const [w, h] = [button.offsetWidth, button.offsetHeight];
  const inset = parseFloat(getComputedStyle(button).paddingLeft);
  const step = 2 * (h + 7) / 3;   // där den nedersta av tre rader börjar, med 7 px emellan
  const shape = (top, bottom, side, radius) => roundedPath([[inset + side, top], [w - side, top], [w - side, h - bottom], [side, h - bottom], [side, step + top], [inset + side, step + top]], radius);
  svg.querySelector(".lip").setAttribute("d", shape(4, 0, 0, 7));
  svg.querySelector(".shine").setAttribute("d", shape(0, 4, 0, 7));
  svg.querySelector(".top").setAttribute("d", shape(2, 4, 0, 7));
  svg.querySelector(".line").setAttribute("d", shape(4, 8, 4, 4));
}
const guessSize = new ResizeObserver((entries) => entries.forEach(({ target }) => target.isConnected && drawGuessShape(target)));

/** Gissa. Varje bokstav är ett eget element och pilen ligger sist, för på bred dator är knappen hög med bokstäverna under varandra, se .word i style.css. */
function guessKey() {
  const text = t("game.enter");
  const button = keyButton("Enter", "", true);
  button.setAttribute("aria-label", text);
  const word = el("span", { className: "word" }, ...[...text].map((letter) => el("i", { textContent: letter })));
  word.style.setProperty("--count", text.length);
  button.append(word);
  button.insertAdjacentHTML("afterbegin", '<svg class="guess-shape" aria-hidden="true"><path class="lip"/><g><path class="shine"/><path class="top"/><path class="line"/></g></svg>');
  guessSize.disconnect();
  guessSize.observe(button);
  button.insertAdjacentHTML("beforeend", '<svg class="enter-arrow" width="26" height="26" aria-hidden="true"><use href="#i-enter"/></svg>');
  return button;
}

export function drawKeyboard(keyboard) {
  const last = keyboard.length - 1;
  // För liggande mobil, där tangentbordet delas: --lefts och --rights är tangenterna i den längsta raden på var sida,
  // och --lead hur många färre radens vänstra halva har. De ligger på #game, för brädet och motståndarna räknar också med dem.
  const lefts = keyboard.map((letters) => Math.ceil(letters.length / 2));
  const right = Math.max(...keyboard.slice(0, last).map((letters, r) => letters.length - lefts[r]));
  // Sista raden delas så att Sudda och Gissa (en och en halv tangent var) inte sticker ut utanför raderna ovanför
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
      row.append(keyButton("Backspace", "⌫", true), guessKey());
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
