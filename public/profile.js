// Vem man är: namn, figur och färg, och kontot om man har ett. Utan konto sparas
// allt i webbläsaren. Med konto är det servern som gäller. Se src/account-store.ts.

import { avatar, avatarsFor, COLORS, swatch, validLook } from "/avatars.js";
import { adoptGuest } from "/daily.js";
import { charBoxes, fieldKeyboard } from "/fields.js";
import { langName, setLabel, setText, t } from "/i18n.js";
import { arrivedBy, go, goAccount, replace, route, stepBack } from "/route.js";
import { DEMO_NAMES, isName, LANGS, nameChars } from "/site.js";
import { $, api, demoStore, el, flag, openDrawer as openAtButton, store, toast, today } from "/ui.js";

/** { username, stats, shareCode, photo } när man är inloggad. Själva inloggningen ligger i en kaka som koden inte kommer åt. */
let account = store.get("account");
// Första gången får man en figur på måfå
let look = validLook(store.get("look"), !!account);
store.set("look", look);
let demo = false;
let memory = store;            // var namnet och utseendet sparas
/** I demon är ingen inloggad, så att inget där når kontot */
const loggedIn = () => !!account && !demo;
let accountForm = "login";     // eller något annat i FORMS
let sending = false;

/** Kan man skaffa konto eller logga in härifrån? Inte i demon. */
export const isGuest = () => !account && !demo;

/** Ett namn från före regeln om tecken kan innehålla annat, som emojier */
export const myName = () => nameChars(memory.get("name") ?? "").trim();
export const myLook = () => look;
/** Null utan konto. Får aldrig visas för andra. */
export const myUsername = () => account?.username ?? null;
/** Det som står sist i länkar man delar, så att man kan räknas som den som värvade. Koden är slumpad och får visas för andra. */
export const shareCode = () => (loggedIn() && account.shareCode) || "-";
/** Användarnamnet är hemligt för andra, så det får inte vara det namn man visar */
export const isUsername = (name) => loggedIn() && name.toLowerCase().replace(/\s/g, "") === account.username;

function setLocal(name, newLook) {
  memory.set("name", name);
  memory.set("look", look = validLook(newLook, loggedIn()));
  drawButton();
}

/** Sparar det man just valt utan konto, innan man skapar ett. Då följer det med dit. */
export const keepForSignup = (name, newLook) => setLocal(name, newLook);

/** Byter till demons egen profil, eller tillbaka till den riktiga. Första gången slumpas både namn och figur. */
export function setDemo(on) {
  demo = on;
  memory = on ? demoStore : store;
  look = validLook(memory.get("look"), loggedIn());
  if (on) setLocal(myName() || DEMO_NAMES[Math.floor(Math.random() * DEMO_NAMES.length)], look);
}

let accountChanged = () => {};
/** Anropas när man loggar in eller ut, eller skapar konto */
export const onAccount = (callback) => { accountChanged = callback; };

let inRoom;                    // { open, done }, för Skapa konto och Logga in från namnsidan i Disco
/** `open` öppnar formuläret "signup" eller "login" ovanpå rummet, och `done` körs när man har fått ett konto där */
export const onRoomAccount = (actions) => { inRoom = actions; };

function setAccount(data) {
  const before = myUsername();
  account = data && { username: data.username, stats: data.stats, shareCode: data.shareCode, photo: data.photo };
  store.set("account", account);
  if (myUsername() !== before) queueMicrotask(accountChanged);
  if (demo) return;            // ett sent svar får inte ändra demons profil
  // Utan konto byts en figur som bara inloggade får ha
  if (data) setLocal(data.name, data);
  else setLocal(myName(), look);
}

/** Sparar i webbläsaren, och på kontot om man har ett. Ger en felkod om servern sa nej. */
export async function saveProfile(name, newLook) {
  setLocal(name, newLook);
  if (!loggedIn()) return null;
  try {
    setAccount((await api("/api/account/profile", { name, ...look })).account);
    return null;
  } catch (error) {
    if (error.code === "logged_out") setAccount(null);
    return error.code ?? "offline";
  }
}

/** Hämtar kontot, som kan ha ändrats på en annan enhet. Utan konto görs inget anrop. */
export async function refresh() {
  if (!account) return;
  try { setAccount((await api("/api/account")).account); } catch { /* utan nät gäller det vi har */ }
}

// ---------- Statistik ----------

const guestKey = (mode, lang) => (mode === "daily" ? `stats:${lang}` : `stats-random:${lang}`);
const statsKey = (mode, lang) => (mode === "disco" ? "disco" : `${mode}:${lang}`);
const NONE = { played: 0, won: 0, streak: 0 };

export const soloStats = (mode, lang) => (account ? account.stats[statsKey(mode, lang)] : store.get(guestKey(mode, lang))) ?? NONE;

/** Efter ett färdigt spel. `counted` kommer från servern när man är inloggad. */
export function saveSolo(mode, lang, finished, counted) {
  if (counted && account) {
    account.stats[statsKey(mode, lang)] = counted;
    return store.set("account", account);
  }
  // Inloggningen kan ha gått ut
  if (account) return refresh();
  const key = guestKey(mode, lang);
  const stats = store.get(key) ?? { ...NONE, last: 0 };
  // "I rad" i Dagens ord räknas på ordets nummer, så en missad dag bryter raden. I Slumpa får man hoppa över ord, som på servern.
  const number = finished.number ?? finished.round + 1;
  if (stats.last === number) return;
  stats.played++;
  if (finished.won) {
    stats.won++;
    stats.streak = mode === "random" || stats.last === number - 1 ? stats.streak + 1 : 1;
  } else stats.streak = 0;
  stats.last = number;
  store.set(key, stats);
}

const guestStats = () => Object.fromEntries(["daily", "random"].flatMap((mode) =>
  LANGS.map((lang) => [statsKey(mode, lang), store.get(guestKey(mode, lang))])).filter(([, stats]) => stats));

// ---------- Välja figur och färg ----------

/** Rutnäten .figures och .colors i ett formulär. Valet ligger i `look` tills man sparar. */
export function lookPicker(form) {
  const [figures, colors] = [form.querySelector(".figures"), form.querySelector(".colors")];
  let start = look;
  const picker = {
    look,
    /** Har man valt något annat än det som var valt från början? */
    changed: () => picker.look.avatar !== start.avatar || picker.look.color !== start.color,
    /** Ritar om från början, med det sparade valet */
    reset() {
      picker.look = start = look;
      const choice = (kind, value, label, ...content) => {
        const button = el("button", { type: "button" }, ...content);
        button.dataset[kind] = value;
        setLabel(button, label);
        return button;
      };
      // Har admin satt en bild på kontot ligger den på en egen rad under figurerna
      const photo = loggedIn() && account.photo;
      figures.replaceChildren(...avatarsFor(loggedIn()).map((name) => choice("avatar", name, t(`avatar.${name}`))));
      if (photo) {
        figures.append(choice("avatar", photo, t("avatar.photo")));
        figures.lastChild.className = "photo";
      }
      colors.replaceChildren(...COLORS.map((name) => choice("color", name, t(`color.${name}`), swatch(name))));
      draw();
    },
  };
  function draw() {
    for (const button of figures.children) {
      const active = button.dataset.avatar === picker.look.avatar;
      button.replaceChildren(avatar({ ...picker.look, avatar: button.dataset.avatar, spin: active }));
      button.setAttribute("aria-pressed", active);
    }
    for (const button of colors.children) button.setAttribute("aria-pressed", button.dataset.color === picker.look.color);
  }
  form.addEventListener("click", (e) => {
    const button = e.target.closest(".figures button, .colors button");
    if (!button) return;
    picker.look = { ...picker.look, ...button.dataset };
    draw();
  });
  return picker;
}

// ---------- Osparade ändringar ----------

let unsaved;
/**
 * Frågar innan man lämnar ändringar i profilen, eller på namnsidan i Disco. `reset` ställer tillbaka formuläret,
 * `save` sparar och ger false om det inte gick, och `leave` lämnar sedan vyn.
 */
export function askUnsaved(actions) {
  unsaved = actions;
  openAtButton($("unsaved-drawer"));
  $("unsaved-stay").focus();
}
$("unsaved-stay").addEventListener("click", () => $("unsaved-drawer").close());
$("unsaved-leave").addEventListener("click", () => {
  $("unsaved-drawer").close();
  unsaved.reset();
  unsaved.leave();
});
$("unsaved-save").addEventListener("click", async () => {
  const { save, leave } = unsaved;
  $("unsaved-drawer").close();   // går det inte att spara står felet i formuläret
  if (await save()) leave();
});

// ---------- Lådan ----------

const drawer = $("profile-drawer");
const picker = lookPicker($("profile-form"));
const profileKeys = fieldKeyboard($("profile-keyboard"), { "profile-name": "name" }, { slides: true });
const accountKeys = fieldKeyboard($("account-keyboard"), { handle: "username", "shown-as": "name", "old-pin": "pin", pin: "pin" }, { closes: false, always: true });

let startName = "";            // namnet som stod i fältet från början

function resetForm() {
  $("profile-name").value = startName;
  picker.reset();
}

export const unsavedProfile = () => drawer.open && !$("profile-view").hidden
  && ($("profile-name").value.trim() !== startName || picker.changed());

/** Allt som lämnar profilen utan att spara går hit. Kör `leave` direkt om inget är ändrat, annars frågar den först. */
export function leaveProfile(leave) {
  if (!unsavedProfile()) return leave();
  askUnsaved({ reset: resetForm, save: saveForm, leave });
}
export const closeProfile = () => leaveProfile(() => drawer.close());
// Esc, och bakåtknappen på Android
drawer.addEventListener("cancel", (e) => {
  if (e.target !== drawer || !unsavedProfile()) return;
  e.preventDefault();
  closeProfile();
});

export function drawButton() {
  $("profile").replaceChildren(avatar(look));
  setLabel($("profile"), [t("profile.title"), myName()].filter(Boolean).join(": "));
}

let noteTimer;
/** En inforuta under profilknappen på startsidan. Försvinner av sig själv. */
function showNote(text) {
  $("profile-note").hidden = false;
  $("profile-note").textContent = text;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(hideNote, 4000);
}
function hideNote() {
  clearTimeout(noteTimer);
  $("profile-note").hidden = true;
}

const errorText = (code) => {
  const known = ["bad_username", "bad_name", "same_name", "bad_pin", "weak_pin", "same_pin", "wrong_pin", "username_taken", "bad_login", "locked", "logged_out"];
  return known.includes(code) ? t(`account.error.${code}`) : t("message.offline");
};

// Rutan om varför man kan skaffa konto täcker färgerna, och försvinner därför efter en stund.
// Mobil, stående och liggande. Samma gränser som i style.css.
const phone = matchMedia("(max-width: 599px), (max-height: 500px) and (orientation: landscape)");
let tipGone = false;           // tills lådan öppnas nästa gång. Krysset gäller även efter det.
let tipTimer;

function drawTip() {
  $("profile-guest").hidden = !!account || tipGone || !!store.get("account-tip-closed");
}
function startTip() {
  clearTimeout(tipTimer);
  tipTimer = setTimeout(() => {
    tipGone = true;
    drawTip();
  }, 6000);
}
$("profile-guest").querySelector("button").addEventListener("click", () => {
  store.set("account-tip-closed", true);
  drawTip();
  $("to-account").focus();     // knappen man stod på försvinner
});

/** Formulären för kontot, efter adress */
const FORMS = { "/account/signup": "signup", "/account/login": "login", "/account/change-pin": "change-pin", "/account/delete": "delete-account" };
/** Vyn som hör till adressen. Lådan har fyra, och en i taget syns. */
const viewOf = (path) => ({ "/profile": "menu-view", "/profile/change": "profile-view", "/account": "account-view" })[path] ?? "account-form";

function showView(id) {
  for (const view of ["menu-view", "profile-view", "account-view", "account-form"]) $(view).hidden = view !== id;
  $("account-buttons").hidden = id !== "account-form";   // sidfoten ligger efter formuläret
  // Med konto går spola tillbaka till menyn, utom från menyn själv
  const label = t(account && id !== "menu-view" ? "account.back" : "game.home");
  for (const button of ["profile-home", "profile-start"]) setLabel($(button), label);
}

/** Menyn när man är inloggad: Ändra profil, Ändra konto och Logga ut */
function showMenu() {
  showView("menu-view");
  $("menu-error").textContent = "";
  $("profile-title").replaceChildren(t("profile.title"), usernameTag(account.username));
  $("profile-title").focus();
  drawer.scrollTop = 0;
}

function showProfile() {
  showView("profile-view");
  $("profile-name").value = startName = myName();
  $("profile-error").textContent = "";
  profileKeys.hide();
  picker.reset();
  drawAccount();
  startTip();
  // Namnfältet får bara fokus om det är tomt. Samma regel som i Disco, se room.js.
  if (!$("profile-name").value) profileKeys.focus($("profile-name"));
  else $("profile-title").focus();
  drawer.scrollTop = $("profile-page").scrollTop = 0;   // sidan scrollar inuti lådan, utom på liggande mobil
}

/** Ändra konto: byta pinkod eller radera */
function showAccount() {
  showView("account-view");
  $("profile-title").replaceChildren(t("account.edit"), usernameTag(account.username));
  $("profile-title").focus();
  drawer.scrollTop = 0;
}

function usernameTag(username) {
  const tag = el("span", { className: "username", title: username });
  tag.innerHTML = '<svg width="20" height="20" aria-hidden="true"><use href="#i-user"/></svg>';
  const fit = el("span", { className: "glide-fit" }, el("span", { className: "glide" }, el("span", { textContent: username })));
  fit.dataset.text = username;
  tag.append(fit);
  return tag;
}

function drawAccount() {
  drawTip();
  $("to-account").hidden = $("profile-join").hidden = !!account;
  // Användarnamnet står till höger i rubriken. Får det inte plats glider det fram och tillbaka, se .glide i style.css. Hela finns också i title.
  $("profile-title").replaceChildren(...(account ? [t("profile.edit"), usernameTag(account.username)] : [t("profile.title")]));
  // Med konto finns också ett användarnamn, så då måste det framgå vilket namn andra ser
  setText($("profile-name-label"), account ? t("profile.name") : t("profile.guestName"));
  $("profile-account").hidden = true;
  if (!account) return;
  // Bara det man har spelat. Har man inte spelat något syns ingen statistik alls.
  const rows = [
    [t("start.disco"), account.stats.disco],
    ...["daily", "random"].flatMap((mode) => LANGS.map((lang) => [t(`mode.${mode}`), account.stats[statsKey(mode, lang)], lang])),
  ].filter(([, stats]) => stats?.played);
  $("profile-account").hidden = !rows.length;
  const columns = ["played", "won", "streak"];
  $("account-stats").replaceChildren(
    el("thead", {}, el("tr", {}, el("td"), ...columns.map((name) => el("th", { scope: "col", textContent: t(`result.${name}`) })))),
    el("tbody", {}, ...rows.map(([label, stats, lang]) => el("tr", {},
      el("th", { scope: "row" }, el("span", {}, ...(lang ? [Object.assign(flag(lang), { alt: langName(lang), title: langName(lang) })] : []), label)),
      ...columns.map((name) => el("td", { textContent: stats[name] }))))),
  );
}

/** Pinkodens fyra rutor. Den senaste siffran syns en kort stund och blir sedan en stjärna. Ger en funktion som ritar om. */
function pinBoxes(input) {
  let length = 0;
  let visible = -1;            // rutan där siffran ännu syns
  let timer;
  const drawBoxes = charBoxes(input, (digit, i) => (i === visible ? digit : "★"));
  function draw() {
    const { value } = input;
    if (value.length !== length) {
      clearTimeout(timer);
      // Klistrar man in flera siffror på en gång visas de inte alls
      visible = value.length === length + 1 ? length : -1;
      length = value.length;
      if (visible >= 0) timer = setTimeout(() => { visible = -1; drawBoxes(); }, 800);
    }
    drawBoxes();
  }
  input.addEventListener("input", draw);
  return draw;
}
/** Bara Byt pinkod har `old-pin`. De andra formulären använder `pin`. */
const PINS = { "old-pin": pinBoxes($("old-pin")), pin: pinBoxes($("pin")) };
function clearPin(id) {
  $(id).value = "";
  PINS[id]();
}

// På mobil är Skapa konto, Logga in och Byt pinkod ett fält i taget. Varje steg är ett steg i historiken,
// så att bakåtknappen fungerar.
const FIELDS = ["handle", "shown-as", "old-pin", "pin"];
/** Fälten i ordning när de visas ett i taget, annars null */
const formSteps = () => (phone.matches && formFields().length > 1 ? formFields() : null);
const formFields = () => ({
  signup: ["handle", "shown-as", "pin"],
  login: ["handle", "pin"],
  "change-pin": ["old-pin", "pin"],
  "delete-account": ["pin"],
})[accountForm];
let step = 0;
let errorStep = 0;             // steget som felet hör till

const formTitle = () => ({
  signup: t("account.create"),
  login: t("account.logIn"),
  "change-pin": t("account.changePin"),
  "delete-account": t("account.delete"),
})[accountForm];

/** Etiketten och beskrivningen vid pinkoden */
const pinTexts = () => {
  if (accountForm === "delete-account") return [t("account.pin"), t("account.deleteHint")];
  if (accountForm === "change-pin") return [t("account.newPin"), t("account.newPinHint")];
  return [t("account.pin"), t("account.pinHint")];
};

function drawStep() {
  if ($("account-form").hidden) return;
  const steps = formSteps();
  $("profile-title").replaceChildren(formTitle(),
    ...(steps ? [el("span", { textContent: `${step + 1}/${steps.length}` })] : []));
  for (const id of FIELDS) $(`${id}-field`).hidden = !(steps ? steps[step] === id : formFields().includes(id));
  [$("pin-field").querySelector("label").textContent, $("pin-hint").textContent] = pinTexts();
  const next = !!steps && step < steps.length - 1;
  // På banderollen står ett kort ord när hela inte får plats, på franska och spanska. Hela läses upp.
  const short = { "change-pin": t("account.changePinShort"), "delete-account": t("account.deleteShort") }[accountForm];
  $("account-submit").querySelector("span").textContent = next ? t("account.next") : short ?? formTitle();
  $("account-submit").setAttribute("aria-label", next ? t("account.next") : formTitle());
  // Nästa har ingen egen ikon
  $("account-submit").classList.toggle("next", next);
}
phone.addEventListener("change", drawStep);

function showStep(to) {
  step = to;
  if (step !== errorStep) $("account-error").textContent = "";
  drawStep();
  drawer.scrollTop = $("account-form").scrollTop = 0;
  accountKeys.focus($(formSteps()?.[step] ?? formFields()[0]));
}

const pinError = (id) => (/^\d{4}$/.test($(id).value) ? null : "bad_pin");

/** Felet i steget man är på, innan man får gå vidare. Servern kontrollerar allt igen. */
function stepError() {
  if (accountForm === "change-pin") return pinError("old-pin");
  const username = $("handle").value;
  if (step === 0) return /^[a-z0-9]{3,16}$/.test(username) ? null : "bad_username";
  const name = $("shown-as").value.toLowerCase().replace(/\s/g, "");
  return !isName(name) ? "bad_name" : name === username ? "same_name" : null;
}

function errorField(code) {
  if (accountForm === "change-pin" && ["wrong_pin", "locked"].includes(code)) return "old-pin";
  return { bad_username: "handle", username_taken: "handle", bad_name: "shown-as", same_name: "shown-as" }[code] ?? "pin";
}

/** `field` är fältet med felet. Annars väljs det efter felkoden. */
function showAccountError(code, field = errorField(code)) {
  const steps = formSteps();
  errorStep = formFields().indexOf(field);
  $(`${field}-field`).append($("account-error"));
  $("account-error").textContent = errorText(code);
  // Felet gäller ett tidigare steg, till exempel ett upptaget användarnamn
  if (steps && errorStep < step) history.go(errorStep - step);
}

/**
 * Skapa konto, Byt pinkod och Radera konto: webbläsaren och lösenordshanterare ska inte föreslå eller fylla i något. Därför
 * innehåller fältens id inte heller "name". Logga in: då är sparade uppgifter till hjälp.
 */
function setAutofill(off) {
  const saved = { handle: "username", "shown-as": "off", "old-pin": "off", pin: "current-password" };
  for (const [id, value] of Object.entries(saved)) {
    $(id).autocomplete = off ? "off" : value;
    // 1Password, LastPass, Bitwarden och Dashlane bryr sig inte om autocomplete
    for (const [name, ignore] of [["data-1p-ignore", ""], ["data-lpignore", "true"], ["data-bwignore", ""], ["data-form-type", "other"]]) {
      if (off) $(id).setAttribute(name, ignore);
      else $(id).removeAttribute(name);
    }
  }
  $("account-form").autocomplete = off ? "off" : "on";
}

function showAccountForm(kind, opening) {
  const to = (history.state?.account ? history.state.accountStep : history.state?.step) ?? 0;   // ovanpå rummet är `step` rummets eget
  // Bara ett annat steg: det man har skrivit ska vara kvar
  if (!opening && !$("account-form").hidden && accountForm === kind) return showStep(to);
  accountForm = kind;
  const signup = kind === "signup";
  const login = kind === "login";
  showView("account-form");
  drawer.dataset.kind = kind;     // ger knappen rätt ikon, se style.css
  $("handle-hint").hidden = !signup;
  $("pin-hint").hidden = login;
  $("shown-as").value = myName();
  $("handle").value = $("account-error").textContent = "";
  // Som vanlig text föreslår mobilen inget eget lösenord när man väljer kod. Rutorna döljer siffrorna.
  $("pin").type = login ? "password" : "text";
  setAutofill(!login);
  Object.keys(PINS).forEach(clearPin);
  showStep(0);
  // Efter en omladdning är fälten tomma, så då börjar man om från första steget
  if (to) history.go(-to);
}

/** Adresserna som bara finns med konto */
const needsAccount = (path) => ["/account", "/account/change-pin", "/account/delete"].includes(path);

/** Visar lådan på /profile, /account och adresserna under dem */
export async function openDrawer(path) {
  // Är man redan inloggad finns inget att logga in på
  if (account && (path === "/account/login" || path === "/account/signup")) return replace("/profile");
  if (!account && needsAccount(path)) return replace("/account/login", 0);
  // Utan konto finns ingen meny
  if (!account && path === "/profile") return replace("/profile/change");
  const opening = !drawer.open;
  if (opening) {
    hideNote();
    tipGone = false;
    showView(viewOf(path));    // före showModal: på liggande mobil glider menyn in, men inte de andra vyerna
    drawer.showModal();
  }
  if (path === "/profile") showMenu();
  else if (path === "/profile/change") showProfile();
  else if (path === "/account") showAccount();
  else showAccountForm(FORMS[path], opening);
  if (!opening) return;
  // Statistiken kan ha ändrats sedan sist. Det man håller på att skriva rörs inte.
  const had = account;
  await refresh();
  if (!drawer.open) return;
  if (had && !account && needsAccount(route().path)) return replace("/account/login", 0);
  if (had && !account && route().path === "/profile") replace("/profile/change");
  if ($("profile-view").hidden) return;
  if (had && !account) {
    showView("profile-view");  // spola tillbaka går till startsidan nu
    $("profile-error").textContent = errorText("logged_out");
    picker.reset();
  }
  drawAccount();
}

// Med konto öppnar knappen menyn, annars går den direkt till profilen
$("profile").addEventListener("click", () => go(account ? "/profile" : "/profile/change"));
$("edit-profile").addEventListener("click", () => go("/profile/change"));
$("edit-account").addEventListener("click", () => go("/account"));
$("to-change-pin").addEventListener("click", () => go("/account/change-pin"));
$("to-delete").addEventListener("click", () => go("/account/delete"));
for (const id of ["menu-close", "account-close"]) $(id).addEventListener("click", () => drawer.close());

profileKeys.closeOutside(drawer);

/** Sparar det som står i formuläret. Ger true om det gick och man är kvar i profilen. */
async function saveForm() {
  if (sending) return false;
  const name = $("profile-name").value.trim();
  // Utan konto får namnet vara tomt
  const error = (account || name) && !isName(name) ? "bad_name" : isUsername(name) ? "same_name" : null;
  if (error) {
    $("profile-error").textContent = errorText(error);
    profileKeys.focus($("profile-name"));   // trycket på Spara stängde tangentbordet
    return false;
  }
  sending = true;
  const saved = [myName(), look];
  const refused = await saveProfile(name, picker.look);
  sending = false;
  $("unsaved-drawer").close();   // man kan ha hunnit trycka på stäng medan vi väntade
  if (!refused) {
    startName = myName();
    resetForm();
    return drawer.open && !$("profile-view").hidden;
  }
  $("profile-error").textContent = errorText(refused);
  if (account) setLocal(...saved);   // inget sparades, så ändringarna finns bara i formuläret
  else {
    startName = myName();
    picker.reset();
  }
  drawAccount();
  if (["bad_name", "same_name"].includes(refused)) profileKeys.focus($("profile-name"));
  return false;
}
$("profile-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (await saveForm()) drawer.close();
});

// Skapa konto och Logga in ligger direkt i profilen på dator. På mobil ligger de i en egen låda ovanpå profilen. Den har ingen egen adress, som frågan om osparade ändringar.
$("to-account").addEventListener("click", () => $("account-drawer").showModal());
for (const id of ["account-drawer-close", "account-drawer-back"]) $(id).addEventListener("click", () => $("account-drawer").close());
// Samma låda används från namnsidan i Disco. Då är profilen inte öppen.
for (const id of ["to-signup", "profile-signup"]) $(id).addEventListener("click", () => {
  $("account-drawer").close();
  if (!drawer.open) return inRoom.open("signup");
  // Det man just valt följer med till kontot
  setLocal(startName = $("profile-name").value.trim(), picker.look);
  picker.reset();
  go("/account/signup");
});
for (const id of ["to-login", "profile-login"]) $(id).addEventListener("click", () => {
  $("account-drawer").close();   // frågan om osparade ändringar kan komma i stället
  if (!drawer.open) return inRoom.open("login");
  leaveProfile(() => go("/account/login"));
});
$("account-back").addEventListener("click", () => history.state?.account ? history.back() : stepBack(needsAccount(route().path) ? "/account" : "/profile/change"));
// Spola tillbaka: i sidfoten, och överst i fältet på liggande mobil. Med konto går den till menyn. Från menyn,
// och utan konto, går den till startsidan genom att lådan stängs, se app.js.
for (const id of ["profile-home", "profile-start", "account-up"]) $(id).addEventListener("click", () => {
  if (account && route().path !== "/profile") leaveProfile(() => stepBack("/profile"));
  else closeProfile();
});

$("account-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (sending) return;
  const signup = accountForm === "signup";
  const overRoom = history.state?.account;
  const steps = formSteps();
  if (steps && step < steps.length - 1) {
    const error = stepError();
    if (error) return showAccountError(error, steps[step]);
    return overRoom ? goAccount(overRoom, step + 1) : go(route().path, step + 1);
  }
  if (accountForm === "change-pin") return changePin();
  if (accountForm === "delete-account") return pinError("pin") ? showAccountError("bad_pin") : openAtButton($("delete-drawer"));
  sending = $("account-submit").disabled = true;
  const body = { username: $("handle").value, pin: $("pin").value };
  try {
    const { account: data } = signup
      ? await api("/api/account", { ...body, name: $("shown-as").value, ...look, stats: guestStats(), share: arrivedBy })
      : await api("/api/account/login", body);
    // Statistiken ligger på kontot nu. Annars skulle den räknas igen på nästa konto.
    if (signup) for (const lang of LANGS) {
      for (const mode of ["daily", "random"]) store.set(guestKey(mode, lang), null);
      adoptGuest(store, data.username, lang, today());
    }
    setAccount(data);
    // Nu vill man spela. I Disco går man vidare till lobbyn. Annars går lådans close till startsidan, förbi alla steg. Se app.js.
    if (overRoom) {
      toast(t("account.loggedIn"));
      inRoom.done();
    } else {
      drawer.close();
      showNote(t("account.loggedIn"));
    }
  } catch (error) {
    refuse(error);
  }
  sending = $("account-submit").disabled = false;
});

/** Servern sa nej. Dög inte pinkoden skriver man den från början. `left` är försöken som är kvar innan kontot låses. */
function refuse({ code, left }) {
  showAccountError(code);
  if (left <= 3) $("account-error").textContent += `. ${t("account.triesLeft", { n: left })}`;
  if (!["bad_login", "wrong_pin", "weak_pin", "same_pin"].includes(code)) return;
  const field = errorField(code);
  clearPin(field);
  if (code === "wrong_pin") clearPin("pin");   // i Byt pinkod skrivs båda om, som i Sauna Master
  $(field).focus();
}

/** Byt pinkod och Radera konto. `done` körs när servern har svarat ja. */
async function sendPin(path, body, done) {
  if (sending) return;
  sending = $("account-submit").disabled = true;
  try {
    done(await api(path, body));
  } catch (error) {
    if (error.code === "logged_out") setAccount(null);
    refuse(error);
  }
  sending = $("account-submit").disabled = false;
}

function changePin() {
  // På dator syns båda fälten samtidigt
  for (const id of ["old-pin", "pin"]) {
    if (!pinError(id)) continue;
    showAccountError("bad_pin", id);
    return $(id).focus();
  }
  return sendPin("/api/account/pin", { pin: $("old-pin").value, newPin: $("pin").value }, ({ account: data }) => {
    setAccount(data);
    drawer.close();
    showNote(t("account.pinChanged"));
  });
}

$("delete-keep").addEventListener("click", () => $("delete-drawer").close());
$("delete-go").addEventListener("click", () => {
  $("delete-drawer").close();   // går det inte står felet i formuläret
  sendPin("/api/account/delete", { pin: $("pin").value }, () => forget(t("account.deleted")));
});

$("log-out").addEventListener("click", async () => {
  if (sending) return;
  sending = true;
  $("menu-error").textContent = "";
  const error = await api("/api/account/logout", {}).then(() => null, () => errorText());
  sending = false;
  if (error) $("menu-error").textContent = error;
  else forget(t("account.loggedOut"));
});

/** Utloggad eller raderad: nästa person vid samma skärm börjar från början. `note` visas på startsidan. */
function forget(note) {
  setAccount(null);
  setLocal("", null);
  store.set("account-tip-closed", null);
  drawer.close();
  showNote(note);
}

for (const id of ["profile-form", "account-form"]) {
  $(id).addEventListener("input", () => { $(id).querySelector(".form-error").textContent = ""; });
}
