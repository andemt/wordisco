// Vem man är: namn, figur och färg, och kontot om man har ett. Utan konto sparas
// allt i webbläsaren. Med konto är det servern som gäller. Se src/account-store.ts.

import { avatar, avatarsFor, COLORS, swatch, validLook } from "/avatars.js";
import { charBoxes, fieldKeyboard } from "/fields.js";
import { langName, setLabel, t } from "/i18n.js";
import { go, replace, stepBack } from "/route.js";
import { isName, LANGS, nameChars } from "/site.js";
import { $, api, el, flag, store } from "/ui.js";

/** { username, stats } när man är inloggad. Själva inloggningen ligger i en kaka som koden inte kommer åt. */
let account = store.get("account");
// Första gången får man en figur på måfå
let look = validLook(store.get("look"), !!account);
store.set("look", look);
let accountForm = "login";     // eller "signup"
let sending = false;

/** Ett namn från före regeln om tecken kan innehålla annat, som emojier */
export const myName = () => nameChars(store.get("name") ?? "").trim();
export const myLook = () => look;
/** Användarnamnet är hemligt för andra, så det får inte vara det namn man visar */
export const isUsername = (name) => !!account && name.toLowerCase().replace(/\s/g, "") === account.username;

function setLocal(name, newLook) {
  store.set("name", name);
  store.set("look", look = validLook(newLook, !!account));
  drawButton();
}

function setAccount(data) {
  account = data && { username: data.username, stats: data.stats };
  store.set("account", account);
  // Utan konto byts en figur som bara inloggade får ha
  if (data) setLocal(data.name, data);
  else setLocal(myName(), look);
}

/** Sparar i webbläsaren, och på kontot om man har ett. Ger en felkod om servern sa nej. */
export async function saveProfile(name, newLook) {
  setLocal(name, newLook);
  if (!account) return null;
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
  // "I rad" räknas på ordets nummer, så en missad dag bryter raden
  const number = finished.number ?? finished.round + 1;
  if (stats.last === number) return;
  stats.played++;
  if (finished.won) {
    stats.won++;
    stats.streak = stats.last === number - 1 ? stats.streak + 1 : 1;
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
  const picker = {
    look,
    /** Ritar om från början, med det sparade valet */
    reset() {
      picker.look = look;
      const choice = (kind, value, label, ...content) => {
        const button = el("button", { type: "button" }, ...content);
        button.dataset[kind] = value;
        setLabel(button, label);
        return button;
      };
      figures.replaceChildren(...avatarsFor(!!account).map((name) => choice("avatar", name, t(`avatar.${name}`))));
      colors.replaceChildren(...COLORS.map((name) => choice("color", name, t(`color.${name}`), swatch(name))));
      draw();
    },
  };
  function draw() {
    for (const button of figures.children) {
      button.replaceChildren(avatar({ ...picker.look, avatar: button.dataset.avatar }));
      button.setAttribute("aria-pressed", button.dataset.avatar === picker.look.avatar);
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

// ---------- Lådan ----------

const drawer = $("profile-drawer");
const picker = lookPicker($("profile-form"));
const profileKeys = fieldKeyboard($("profile-keyboard"), { "profile-name": "name" });
const accountKeys = fieldKeyboard($("account-keyboard"), { handle: "username", "shown-as": "name", pin: "pin" }, { closes: false });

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
  const known = ["bad_username", "bad_name", "same_name", "bad_pin", "weak_pin", "username_taken", "bad_login", "locked", "logged_out"];
  return known.includes(code) ? t(`account.error.${code}`) : t("message.offline");
};

// Rutan om varför man kan skaffa konto. På mobil täcker den färgerna och försvinner efter en stund.
// Mobil, stående och liggande. Samma gränser som i style.css.
const phone = matchMedia("(max-width: 599px), (max-height: 500px) and (orientation: landscape)");
let tipGone = false;           // tills lådan öppnas nästa gång. Krysset gäller även efter det.
let tipTimer;

function drawTip() {
  $("profile-guest").hidden = !!account || tipGone || !!store.get("account-tip-closed");
  $("profile-guest").classList.toggle("up", !phone.matches);
}
function startTip() {
  clearTimeout(tipTimer);
  tipTimer = setTimeout(() => {
    if (!phone.matches) return;
    tipGone = true;
    drawTip();
  }, 6000);
}
phone.addEventListener("change", drawTip);
$("profile-guest").querySelector("button").addEventListener("click", () => {
  store.set("account-tip-closed", true);
  drawTip();
  $("to-signup").focus();      // knappen man stod på försvinner
});

function showProfile() {
  $("profile-view").hidden = false;
  $("account-form").hidden = true;
  $("profile-name").value = myName();
  $("profile-error").textContent = "";
  profileKeys.hide();
  picker.reset();
  drawAccount();
  startTip();
  // Har man redan ett namn väntar tangentbordet på pekskärm, för det knuffar ner figurerna. Samma regel som i Disco, se room.js.
  if (!$("profile-name").value || matchMedia("(pointer: fine)").matches) profileKeys.focus($("profile-name"));
  else $("profile-title").focus();
  drawer.scrollTop = 0;
}

function usernameTag(username) {
  const tag = el("span", { className: "username", title: username });
  tag.innerHTML = '<svg width="20" height="20" aria-hidden="true"><use href="#i-user"/></svg>';
  tag.append(el("span", { textContent: username }));
  return tag;
}

function drawAccount() {
  drawTip();
  $("to-signup").hidden = $("to-login").hidden = !!account;
  $("log-out").hidden = !account;
  // Användarnamnet står till höger i rubriken. Får det inte plats kortas det av, och då finns hela i title.
  $("profile-title").replaceChildren(t("profile.title"),
    ...(account ? [usernameTag(account.username)] : []));
  // Med konto finns också ett användarnamn, så då måste det framgå vilket namn andra ser
  $("profile-name-label").textContent = account ? t("profile.name") : t("profile.guestName");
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

let pinLength = 0;
let visibleDigit = -1;         // rutan där siffran ännu syns
let pinTimer;

/** Pinkodens fyra rutor. Den senaste siffran syns en kort stund och blir sedan en stjärna. */
function drawPin() {
  const { value } = $("pin");
  if (value.length !== pinLength) {
    clearTimeout(pinTimer);
    // Klistrar man in flera siffror på en gång visas de inte alls
    visibleDigit = value.length === pinLength + 1 ? pinLength : -1;
    pinLength = value.length;
    if (visibleDigit >= 0) pinTimer = setTimeout(() => { visibleDigit = -1; drawPin(); }, 800);
  }
  drawPinBoxes();
}
const drawPinBoxes = charBoxes($("pin"), (digit, i) => (i === visibleDigit ? digit : "★"));
$("pin").addEventListener("input", drawPin);

// På mobil är Skapa konto ett fält i taget, och på liggande mobil även Logga in. Varje steg är ett steg i historiken,
// så att bakåtknappen fungerar.
const FIELDS = ["handle", "shown-as", "pin"];
const landscape = matchMedia("(max-height: 500px) and (orientation: landscape)");
/** Fälten i ordning när de visas ett i taget, annars null */
const formSteps = () => (accountForm === "signup" ? phone.matches && FIELDS : landscape.matches && ["handle", "pin"]) || null;
let step = 0;
let errorStep = 0;             // steget som felet hör till

function drawStep() {
  if ($("account-form").hidden) return;
  const signup = accountForm === "signup";
  const steps = formSteps();
  $("profile-title").replaceChildren(signup ? t("account.create") : t("account.logIn"),
    ...(steps ? [el("span", { textContent: `${step + 1}/${steps.length}` })] : []));
  for (const id of FIELDS) $(`${id}-field`).hidden = steps ? id !== steps[step] : id === "shown-as" && !signup;
  const next = !!steps && step < steps.length - 1;
  $("account-submit").querySelector("span").textContent = next ? t("account.next") : signup ? t("account.create") : t("account.logIn");
  // För liggande mobil, där rubriken inte syns och knappen är en ikon
  $("account-submit").classList.toggle("next", next);
  $("account-buttons").dataset.step = steps ? `${step + 1}/${steps.length}` : "";
}
phone.addEventListener("change", drawStep);
landscape.addEventListener("change", drawStep);

function showStep(to) {
  step = to;
  if (step !== errorStep) $("account-error").textContent = "";
  drawStep();
  drawer.scrollTop = 0;
  accountKeys.focus($(formSteps()?.[step] ?? "handle"));
}

/** Felet i steget man är på, innan man får gå vidare. Servern kontrollerar allt igen. */
function stepError() {
  const username = $("handle").value;
  if (step === 0) return /^[a-z0-9]{3,16}$/.test(username) ? null : "bad_username";
  const name = $("shown-as").value.toLowerCase().replace(/\s/g, "");
  return !isName(name) ? "bad_name" : name === username ? "same_name" : null;
}

function showAccountError(code) {
  const field = { bad_username: "handle", username_taken: "handle", bad_name: "shown-as", same_name: "shown-as" }[code] ?? "pin";
  const steps = formSteps();
  errorStep = (steps ?? FIELDS).indexOf(field);
  $(`${field}-field`).append($("account-error"));
  $("account-error").textContent = errorText(code);
  // Felet gäller ett tidigare steg, till exempel ett upptaget användarnamn
  if (steps && errorStep < step) history.go(errorStep - step);
}

/** Till profilen, förbi alla steg. Började man på /signup hamnar man där, och openDrawer byter till profilen. */
function leaveAccountForm() {
  const { depth = 0, step: steps = 0 } = history.state ?? {};
  const back = steps + (depth > steps ? 1 : 0);
  if (back) history.go(-back);
  else replace("/profile");
}

/**
 * Skapa konto: webbläsaren och lösenordshanterare ska inte föreslå eller fylla i något. Därför
 * innehåller fältens id inte heller "name". Logga in: då är sparade uppgifter till hjälp.
 */
function setAutofill(signup) {
  const saved = { handle: "username", "shown-as": "off", pin: "current-password" };
  for (const [id, value] of Object.entries(saved)) {
    $(id).autocomplete = signup ? "off" : value;
    // 1Password, LastPass, Bitwarden och Dashlane bryr sig inte om autocomplete
    for (const [name, ignore] of [["data-1p-ignore", ""], ["data-lpignore", "true"], ["data-bwignore", ""], ["data-form-type", "other"]]) {
      if (signup) $(id).setAttribute(name, ignore);
      else $(id).removeAttribute(name);
    }
  }
  $("account-form").autocomplete = signup ? "off" : "on";
}

function showAccountForm(kind, opening) {
  const to = history.state?.step ?? 0;
  // Bara ett annat steg: det man har skrivit ska vara kvar
  if (!opening && !$("account-form").hidden && accountForm === kind) return showStep(to);
  accountForm = kind;
  const signup = kind === "signup";
  $("profile-view").hidden = true;
  $("account-form").hidden = false;
  $("account-form").classList.toggle("login", !signup);
  $("handle-hint").hidden = $("pin-hint").hidden = !signup;
  $("shown-as").value = myName();
  $("handle").value = $("pin").value = $("account-error").textContent = "";
  // Som vanlig text föreslår mobilen inget eget lösenord när man väljer kod. Rutorna döljer siffrorna.
  $("pin").type = signup ? "text" : "password";
  setAutofill(signup);
  drawPin();
  showStep(0);
  // Efter en omladdning är fälten tomma, så då börjar man om från första steget
  if (to) history.go(-to);
}

/** Visar lådan på /profile, /login eller /signup */
export async function openDrawer(path) {
  // Är man redan inloggad finns inget att logga in på
  if (account && path !== "/profile") return replace("/profile");
  const opening = !drawer.open;
  if (opening) {
    hideNote();
    tipGone = false;
    drawer.showModal();
  }
  if (path === "/profile") showProfile();
  else showAccountForm(path.slice(1), opening);
  if (!opening) return;
  // Statistiken kan ha ändrats sedan sist. Det man håller på att skriva rörs inte.
  const had = account;
  await refresh();
  if (!drawer.open || $("profile-view").hidden) return;
  if (had && !account) {
    $("profile-error").textContent = errorText("logged_out");
    picker.reset();
  }
  drawAccount();
}
$("profile").addEventListener("click", () => go("/profile"));

profileKeys.closeOutside(drawer);

$("profile-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (sending) return;
  const name = $("profile-name").value.trim();
  // Utan konto får namnet vara tomt
  const error = (account || name) && !isName(name) ? "bad_name" : isUsername(name) ? "same_name" : null;
  if (error) {
    $("profile-error").textContent = errorText(error);
    return profileKeys.focus($("profile-name"));   // trycket på Spara stängde tangentbordet
  }
  sending = true;
  const refused = await saveProfile(name, picker.look);
  sending = false;
  if (!refused) return drawer.close();
  $("profile-error").textContent = errorText(refused);
  if (!account) picker.reset();
  drawAccount();
  if (["bad_name", "same_name"].includes(refused)) profileKeys.focus($("profile-name"));
});

$("to-signup").addEventListener("click", () => {
  // Det man just valt följer med till kontot
  setLocal($("profile-name").value.trim(), picker.look);
  go("/signup");
});
$("to-login").addEventListener("click", () => go("/login"));
$("account-back").addEventListener("click", () => stepBack("/profile"));
// Huset, när profilen är en egen sida. Lådans close går till startsidan, se app.js.
$("profile-home").addEventListener("click", () => drawer.close());

$("account-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (sending) return;
  const signup = accountForm === "signup";
  const steps = formSteps();
  if (steps && step < steps.length - 1) {
    const error = stepError();
    return error ? showAccountError(error) : go(`/${accountForm}`, step + 1);
  }
  sending = $("account-submit").disabled = true;
  const body = { username: $("handle").value, pin: $("pin").value };
  try {
    const { account: data } = signup
      ? await api("/api/account", { ...body, name: $("shown-as").value, ...look, stats: guestStats() })
      : await api("/api/account/login", body);
    // Statistiken ligger på kontot nu. Annars skulle den räknas igen på nästa konto.
    if (signup) for (const mode of ["daily", "random"]) for (const lang of LANGS) store.set(guestKey(mode, lang), null);
    setAccount(data);
    // Den som är ny vill spela. Lådans close går till startsidan, förbi alla steg, se app.js.
    if (drawer.open) signup ? drawer.close() : leaveAccountForm();
  } catch (error) {
    showAccountError(error.code);
    if (error.code === "bad_login") {
      $("pin").value = "";
      $("pin").focus();
      drawPin();
    }
  }
  sending = $("account-submit").disabled = false;
});

$("log-out").addEventListener("click", async () => {
  try { await api("/api/account/logout", {}); } catch { return void ($("profile-error").textContent = errorText()); }
  setAccount(null);
  // Nästa person vid samma skärm börjar från början
  setLocal("", null);
  store.set("account-tip-closed", null);
  drawer.close();
  showNote(t("account.loggedOut"));
});

for (const id of ["profile-form", "account-form"]) {
  $(id).addEventListener("input", () => { $(id).querySelector(".form-error").textContent = ""; });
}
