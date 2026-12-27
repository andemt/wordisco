// Vilken vy som visas styrs av adressen. Då går det att ladda om, dela och backa.
//
// I historiken sparas `fromStart` om man kom från startsidan och `depth`, som är hur många steg
// längre in man har gått sedan dess. Rummets egna steg (room.js) använder samma sak.

import { textLang } from "/i18n.js";
import { codeFrom, isPage, splitPath, withLang } from "/site.js";

let show;

/** `render` ritar vyn som adressen står på. Anropas vid varje byte. */
export function onRoute(render) {
  show = render;
  addEventListener("popstate", show);
}

/** Adressen utan språk, och rumskoden om det är ett rum */
export function route() {
  const { path } = splitPath(location.pathname);
  return { path: isPage(path) ? path : "/", code: codeFrom(path.slice(1)) };
}

/** Skriver om adressen så att den har språket som gäller, även när man backat till en gammal */
export function syncAddress() {
  const address = withLang(textLang(), route().path);
  if (location.pathname + location.search + location.hash !== address) history.replaceState(history.state, "", address);
  document.querySelector('meta[property="og:url"]')?.setAttribute("content", location.origin + address);
}

/** Öppnar en vy som ett nytt steg i historiken */
export function go(path, step) {
  const { fromStart, depth = 0 } = history.state ?? {};
  const state = route().path === "/" ? { fromStart: true, step } : { fromStart, depth: depth + 1, step };
  history.pushState(state, "", withLang(textLang(), path));
  show();
}

/** Byter vy utan nytt steg i historiken. Ett `step` ersätter det som gällde. */
export function replace(path, step = history.state?.step) {
  history.replaceState({ ...history.state, step }, "", withLang(textLang(), path));
  show();
}

/** Ett steg tillbaka, till `path`. Började man på den här adressen finns inget att backa till, och då byts vyn. */
export function stepBack(path) {
  if (route().path !== path && history.state?.depth > 0) history.back();
  else replace(path);
}

/** Till startsidan. Kom vi därifrån backar vi dit, förbi alla steg. Annars byter vi adress. */
export function goHome() {
  const { fromStart, depth = 0 } = history.state ?? {};
  if (fromStart) return history.go(-1 - depth);
  history.replaceState(null, "", withLang(textLang(), "/"));
  show();
}
