// Spelets eget tangentbord till textfält, för pekskärm och smala fönster. Annars
// syns det bara med `always`, som i Gå med och kontostegen. Ett vanligt tangentbord fungerar alltid.

import { fieldRows, t } from "/i18n.js";
import { nameChars } from "/site.js";
import { calm, el, keyButton } from "/ui.js";

// Måtten är med för att Safaris läge för responsiv design inte låtsas ha pekskärm. Samma gräns som i style.css.
const touch = matchMedia("(pointer: coarse), (max-width: 599px), (max-height: 500px) and (orientation: landscape)");

/** Då är tangentbordet delat, med en halva på var sida om fältet. Samma gräns som i style.css. */
const split = matchMedia("(min-width: 560px) and (max-height: 500px) and (orientation: landscape)");

// Sant medan ett tryck hanteras, se focus
let inTap = false;
addEventListener("click", () => {
  inTap = true;
  setTimeout(() => { inTap = false; });
}, true);

/** Stänger tangentbordet. Finns både efter Sudda och efter mellanslag, och style.css visar den ena. */
function closeKey() {
  const key = keyButton("Close", "", true);
  key.classList.add("close");
  key.setAttribute("aria-label", t("keyboard.close"));
  key.innerHTML = '<svg width="24" height="24" aria-hidden="true"><use href="#i-keyboard-close"/></svg>';
  return key;
}

/** Vad som går att skriva i varje sorts fält, även med ett vanligt tangentbord */
const KINDS = {
  code: { rows: () => ["23456789", "QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"], native: "text", clean: (text) => text.toUpperCase().replace(/[^A-HJKMNP-Z2-9]/g, "") },
  username: { rows: () => ["1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm"], native: "text", clean: (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "") },
  pin: { rows: () => ["123", "456", "789", "0"], native: "numeric", clean: (text) => text.replace(/\D/g, "") },
  name: { rows: () => ["1234567890", ...fieldRows()], native: "text", shift: true, clean: nameChars },
};

/**
 * En ruta per tecken. Själva fältet ligger osynligt ovanpå, så att inklistring, sudd och skärmläsare
 * fungerar som vanligt. Anropa efter fieldKeyboard, som städar texten först. Ger en funktion som ritar om.
 */
export function charBoxes(input, show = (char) => char) {
  const boxes = [...input.nextElementSibling.children];
  const draw = () => {
    const { value } = input;
    const focused = document.activeElement === input;
    boxes.forEach((box, i) => {
      box.textContent = value[i] ? show(value[i], i) : "";
      box.className = focused && i === value.length ? "active" : "";
    });
  };
  for (const event of ["input", "focus", "blur"]) input.addEventListener(event, draw);
  // Det går bara att skriva och sudda i slutet, för markören i själva fältet syns inte
  for (const event of ["focus", "click", "keyup"]) {
    input.addEventListener(event, () => input.setSelectionRange(input.value.length, input.value.length));
  }
  return draw;
}

/**
 * Kopplar fälten till ett gemensamt tangentbord, som ritas i `box` för det fält man står i.
 * `fields` är { id: sort }. `allowed` stänger av tecken som aldrig är giltiga. `closes` ger en tangent som stänger det.
 * Med `always` syns det även på dator.
 * Med `slides` fälls det ut när man trycker i fältet och ihop när man stänger det. Öppnas det av sig självt, med en låda eller sida, är det framme direkt.
 */
export function fieldKeyboard(box, fields, { allowed = () => true, closes = true, slides = false, always = false } = {}) {
  let field = null;
  let shift = false;
  let focusing = false;        // vi ställer oss i fältet själva, se focus
  const inputs = Object.keys(fields).map((id) => document.getElementById(id));
  const kindOf = (input) => KINDS[fields[input.id]];

  const shows = () => always || touch.matches;
  // inputMode "none" håller mobilens tangentbord borta
  const setMode = () => {
    for (const input of inputs) input.inputMode = shows() ? "none" : kindOf(input).native;
    if (!shows()) hide();
  };

  let motion = null;           // rörelsen när tangentbordet fälls ut eller ihop: { all, from, to }
  const closing = () => motion?.to === 0;
  function stopMotion() {
    for (const animation of motion?.all ?? []) animation.cancel();
    motion = null;
    box.style.overflow = "";
  }

  /** Fäller ut eller ihop. 0 är borta och 1 är framme. Mitt i en rörelse fortsätter den därifrån den är. */
  function slide(open) {
    const progress = motion?.all[0].effect.getComputedTiming().progress ?? 1;
    const from = motion ? motion.from + (motion.to - motion.from) * progress : open ? 0 : 1;
    const to = open ? 1 : 0;
    stopMotion();
    const moves = split.matches ? sideMoves() : [[box, foldFrame()]];
    box.style.overflow = "clip";
    const timing = { duration: open ? 240 : 190, easing: open ? "ease-out" : "ease-in", fill: "forwards" };
    motion = { from, to, all: moves.map(([node, frame]) => node.animate([frame(from), frame(to)], timing)) };
    motion.all[0].onfinish = () => {
      if (!open) box.hidden = true;
      stopMotion();
    };
  }

  /** Stående: tangentbordet växer på höjden, och resten av formuläret följer med */
  function foldFrame() {
    const full = box.offsetHeight;
    const gap = parseFloat(getComputedStyle(box.parentElement).rowGap) || 0;
    return (at) => ({ opacity: at, height: `${full * at}px`, marginTop: `${-gap * (1 - at)}px` });
  }

  /**
   * Delat: fältet blir smalare, och det som ligger under flyttar sig. Formuläret står redan som det ska vara med tangentbordet
   * framme, så allt börjar där det stod utan. Bredden ändras på riktigt, för annars skulle texten i fältet tryckas ihop.
   */
  function formMoves() {
    const form = box.closest("form");
    const nodes = [...form.children].filter((node) => node !== box);
    for (let next = form.nextElementSibling; next; next = next.nextElementSibling) nodes.push(next);
    const places = () => nodes.map((node) => node.getBoundingClientRect());
    const scroller = box.closest("dialog") ?? form;
    const { scrollTop } = scroller;
    box.hidden = true;
    const without = places();
    box.hidden = false;
    scroller.scrollTop = scrollTop;
    const middle = (rect) => rect.left + rect.width / 2;
    return places().flatMap((rect, i) => {
      const old = without[i];
      const [x, y, wider] = [middle(old) - middle(rect), old.top - rect.top, old.width - rect.width];
      if (!rect.width || !old.width || Math.max(...[x, y, wider].map(Math.abs)) < 1) return [];
      return [[nodes[i], (at) => ({ transform: `translate(${x * (1 - at)}px, ${y * (1 - at)}px)`, width: `${rect.width + wider * (1 - at)}px` })]];
    });
  }

  /** Delat: halvorna glider in från var sin sida, och raden med mellanslag underifrån */
  function sideMoves() {
    const away = box.offsetWidth / 2;
    const moves = [[box, (at) => ({ opacity: at })], ...formMoves()];
    for (const row of box.children) {
      if (row.querySelector(".space")) {
        moves.push([row, (at) => ({ transform: `translateY(${row.offsetHeight * (1 - at)}px)` })]);
        continue;
      }
      const middle = [...row.children].findIndex((key) => key.classList.contains("split"));
      [...row.children].forEach((key, i) => {
        const side = i < middle ? -1 : 1;
        moves.push([key, (at) => ({ transform: `translateX(${side * away * (1 - at)}px)` })]);
      });
    }
    return moves;
  }

  function hide(smooth = false) {
    field?.classList.remove("typing");
    field = null;
    if (smooth && slides && !box.hidden && !calm.matches) {
      if (!closing()) slide(false);
      return;
    }
    stopMotion();
    box.hidden = true;
  }

  function show(input, smooth = false) {
    if (!shows()) return;
    const opening = box.hidden || closing();
    field?.classList.remove("typing");
    field = input;
    field.classList.add("typing");
    const { rows, shift: hasShift } = kindOf(input);
    // .split är första tangenten i högra halvan, för liggande mobil där tangentbordet delas, se style.css
    const half = (chars) => Math.ceil(chars.length / 2);
    const nodes = rows().map((chars) => el("div", { className: "keys" }, ...[...chars].map((char, i) => {
      const button = keyButton(char);
      button.disabled = !allowed(char);
      button.classList.toggle("split", i === half(chars));
      return button;
    })));
    nodes.at(-1).append(keyButton("Backspace", "⌫", true), ...(closes ? [closeKey()] : []));
    if (hasShift) {
      const shiftKey = keyButton("Shift", "⇧", true);
      shiftKey.setAttribute("aria-label", t("keyboard.shift"));
      nodes.at(-1).prepend(shiftKey);
      nodes.push(el("div", { className: "keys" }, Object.assign(keyButton(" ", t("keyboard.space")), { className: "key space" }), ...(closes ? [closeKey()] : [])));
    }
    // --half är tangenterna i den längsta halvan, och --lead hur många färre radens vänstra halva har. Då kan halvorna ligga intill fältet.
    const lefts = rows().map((chars, r, all) => half(chars) + (hasShift && r === all.length - 1 ? 1 : 0));
    // Sudda är två tangenter bred. Med stäng är de en och en halv var.
    const rights = rows().map((chars, r, all) => chars.length - half(chars) + (r === all.length - 1 ? 2 + closes : 0));
    const longest = Math.max(...lefts, ...rights);
    box.style.setProperty("--half", longest);
    box.style.setProperty("--letters", rows().at(-1).length);
    lefts.forEach((left, r) => nodes[r].style.setProperty("--lead", longest - left));
    box.classList.toggle("pad", fields[input.id] === "pin");
    box.replaceChildren(...nodes);
    box.hidden = false;
    if (opening && smooth && slides && !calm.matches) slide(true);
    else if (opening) stopMotion();
    autoShift();
  }

  /**
   * Stor bokstav först i varje ord, tills man trycker på skift. Finns det redan text räknas inte början av fältet:
   * när fältet får fokus står markören ofta där ett ögonblick, innan den hamnar där man tryckte.
   */
  function autoShift() {
    if (!field || !kindOf(field).shift) return;
    const before = field.value.slice(0, field.selectionStart);
    setShift(!field.value || /[\s(-]$/.test(before));
  }
  function setShift(on) {
    shift = on;
    for (const key of box.querySelectorAll(".key:not(.wide, .space)")) {
      key.textContent = on ? key.dataset.key.toUpperCase() : key.dataset.key.toLowerCase();
    }
    box.querySelector('[data-key="Shift"]').setAttribute("aria-pressed", on);
  }

  function press(key) {
    if (key === "Shift") return setShift(!shift);
    if (key === "Close") {
      field.blur();
      return hide(true);
    }
    let { selectionStart: start, selectionEnd: end } = field;
    if (key === "Backspace") {
      if (start === end) start = Math.max(0, start - 1);
      field.setRangeText("", start, end, "end");
    } else {
      if (field.value.length - (end - start) >= field.maxLength) return;
      const char = !kindOf(field).shift ? key : shift ? key.toUpperCase() : key.toLowerCase();
      field.setRangeText(char, start, end, "end");
    }
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }

  for (const input of inputs) {
    input.addEventListener("focus", () => show(input, !focusing));
    input.addEventListener("click", autoShift);        // markören kan ha flyttats
    input.addEventListener("input", (e) => {
      // Mitt i ett é finns bara accenten, som inte är tillåten själv. Vänta tills bokstaven är klar.
      if (e.isComposing) return;
      const { clean } = kindOf(input);
      const cleaned = clean(input.value);
      if (cleaned !== input.value) {
        const caret = clean(input.value.slice(0, input.selectionStart)).length;
        input.value = cleaned;
        input.setSelectionRange(caret, caret);
      }
      if (input === field) autoShift();
    });
    input.addEventListener("compositionend", () => input.dispatchEvent(new Event("input", { bubbles: true })));
  }
  box.addEventListener("mousedown", (e) => e.preventDefault());   // behåll markören i fältet
  box.addEventListener("click", (e) => {
    const key = e.target.closest(".key");
    if (key && field) press(key.dataset.key);
  });
  touch.addEventListener("change", setMode);
  setMode();
  /**
   * Ställer sig i fältet. iPhone visar bara en markör om det sker i samma ögonblick som ett tryck. Efter en
   * omladdning, eller ett svar från servern, ritas därför en egen i ett tomt fält (.own-caret). Vid nästa
   * tryck tar fältet fokus på nytt, och då kommer den riktiga.
   */
  function focus(input, smooth = false) {
    focusing = true;             // annars tror lyssnaren på focus att man har tryckt i fältet
    input.focus();
    focusing = false;
    show(input, smooth);
    if (!touch.matches || inTap) return;
    const box = input.parentElement;
    if (!input.value) box.classList.add("own-caret");
    input.addEventListener("input", () => box.classList.remove("own-caret"), { once: true });
    document.addEventListener("click", () => {
      box.classList.remove("own-caret");
      if (input !== field || !input.checkVisibility()) return;
      input.blur();
      input.focus();
    }, { once: true });
  }

  /**
   * Stänger tangentbordet när man trycker utanför fältet, någonstans i `area`. På click och inte blur: annars
   * flyttar figurerna sig mitt i trycket, och man träffar fel. Det räknas var trycket började, för sidan
   * flyttar sig också när tangentbordet kommer, så fingret kan släppa utanför fältet.
   */
  function closeOutside(area) {
    let pressed = null;
    area.addEventListener("pointerdown", (e) => { pressed = e.target; });
    area.addEventListener("click", (e) => {
      const from = pressed ?? e.target;
      pressed = null;
      if (box.contains(from)) return;
      if (inputs.includes(from)) {
        // Öppnar tangentbordet även om fältet redan hade fokus, för då kommer inget nytt focus
        if (!field) focus(from, true);
        return;
      }
      for (const input of inputs) input.blur();
      hide(true);
    });
  }
  return { hide, focus, closeOutside };
}
