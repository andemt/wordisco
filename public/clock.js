// En digital klocka med sju streck per siffra, som på en klockradio. Tiden till nästa dagens ord, se tick i app.js.
// Strecken ritas som svg, så att vi slipper ett eget typsnitt. Färg och storlek står i .clock i style.css.

import { el } from "/ui.js";

/** Strecken som lyser för varje siffra. a är överst, sedan medurs till f, och g är i mitten. */
const LIT = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"];

// En siffra är 12 × 22. Strecken är spetsiga i ändarna, med en liten springa emellan.
const across = (y) => `M2.4 ${y}l1.4-1.4h4.4l1.4 1.4-1.4 1.4H3.8z`;
const down = (x, y) => `M${x} ${y + .4}l1.4 1.4v5.4L${x} ${y + 8.6}l-1.4-1.4v-5.4z`;
const SHAPES = { a: across(2), b: down(10, 2), c: down(10, 11), d: across(20), e: down(2, 11), f: down(2, 2), g: across(11) };

/** En siffra lutar lite åt höger, som på riktiga klockor. 3 är luften ovanför den på plattan. */
const digit = (char, x) => `<g transform="translate(${x + 1.15} 3) skewX(-6)">${Object.entries(SHAPES)
  .map(([name, shape]) => `<path${LIT[char].includes(name) ? ' class="on"' : ""} d="${shape}"/>`).join("")}</g>`;

/** "07:41:09" -> siffrorna, två och två på en ljusare platta (30 × 28), med kolon emellan. Skärmläsare får tiden som text. */
export function digitalClock(time) {
  const pairs = time.split(":");
  const shapes = pairs.map((pair, i) => {
    const x = i * 37;
    const colon = i ? `<path class="on" d="M${x - 4.8} 9h2.6v2.6h-2.6zM${x - 4.8} 16.4h2.6V19h-2.6z"/>` : "";
    return `${colon}<rect x="${x}" width="30" height="28" rx="3"/>${digit(pair[0], x + 2.5)}${digit(pair[1], x + 15.5)}`;
  });
  const clock = el("span", { className: "clock" });
  clock.setAttribute("role", "img");
  clock.setAttribute("aria-label", time);
  clock.innerHTML = `<svg viewBox="0 0 ${pairs.length * 37 - 7} 28" aria-hidden="true">${shapes.join("")}</svg>`;
  return clock;
}
