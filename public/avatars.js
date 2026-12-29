// Spelarnas figurer. Samma namn finns i src/room-state.ts, som bestämmer vad som är giltigt.
// Alla ritas i en ruta på 64 × 64 med samma mörka kontur, så att de syns på alla färger.

const INK = "#1f0b3d";
const CREAM = "#fff1e0";
const PINK = "#ff6f91";

const dot = (x, y, rx, ry = rx, fill = INK) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="none"/>`;
const line = (d, width = 2.6) => `<path d="${d}" fill="none" stroke-width="${width}"/>`;
const shape = (d, fill) => `<path d="${d}" fill="${fill}"/>`;

const figures = {
  skeleton:
    shape("M32 8C18 8 10 17 10 29c0 7 3 11 8 14v7c0 2.5 1.5 4 4 4h20c2.5 0 4-1.5 4-4v-7c5-3 8-7 8-14C54 17 46 8 32 8z", CREAM) +
    dot(23, 30, 6, 6.5) + dot(41, 30, 6, 6.5) + dot(25, 28, 1.6, 1.6, CREAM) + dot(43, 28, 1.6, 1.6, CREAM) +
    `<path d="M32 37l-3 5h6z" fill="${INK}" stroke-width="1"/>` +
    line("M26 47.500V54M32 47.500V54M38 47.500V54", 2.2),

  ghost:
    shape("M12 55V29C12 16 21 8 32 8s20 8 20 21v26l-6.7-5.5-6.6 5.5-6.7-5.5-6.7 5.5-6.6-5.500z", CREAM) +
    dot(25, 27, 3.4, 5) + dot(39, 27, 3.4, 5) + dot(26, 25, 1.2, 1.6, CREAM) + dot(40, 25, 1.2, 1.6, CREAM) +
    dot(32, 38, 3.6, 4.6) + dot(18.5, 35, 3, 2, PINK) + dot(45.5, 35, 3, 2, PINK),

  unicorn:
    shape("M43 15c9 2 13 9 11 17 3 5 1 12-4 15-1 3-4 5-7 5z", "#a77bff") +
    shape("M19 23L13 11l11 5zM45 23l6-12-11 5z", CREAM) +
    shape("M32 1l5.5 17h-11z", "#ffb627") + line("M29.5 9.500l5-1.500M28 14.500l8-2.5", 1.8) +
    shape("M32 15c-8 0-13 5-13 12v7c0 3-3 5-3 10 0 8 7 13 16 13s16-5 16-13c0-5-3-7-3-10v-7c0-7-5-12-13-12z", CREAM) +
    `<ellipse cx="32" cy="48" rx="12" ry="7" fill="#ffd0db" stroke="none"/>` +
    shape("M25 15c0 6 7 7 8 14 5-4 7-10 3-15-3-2-8-2-11 1z", PINK) +
    dot(24.5, 34, 2.6, 3.8) + dot(39.5, 34, 2.6, 3.8) + dot(25.3, 32.5, 0.9, 1.2, CREAM) + dot(40.3, 32.5, 0.9, 1.2, CREAM) +
    dot(28, 46, 1.2, 1.6) + dot(36, 46, 1.2, 1.6) + line("M27.5 50.500q4.5 3 9 0", 2),

  dog:
    shape("M32 10c-11 0-17 8-17 20 0 15 7 25 17 25s17-10 17-25c0-12-6-20-17-20z", "#e5a45f") +
    `<path d="M32 11.500c-3 6-3 14 0 22 3-8 3-16 0-22z" fill="${CREAM}" stroke="none"/>` +
    shape("M18 15C8 14 4 28 8 40c2 5 8 4 9-1 1-8 4-14 7-21-1-2-3-3-6-3zM46 15c10-1 14 13 10 25-2 5-8 4-9-1-1-8-4-14-7-21 1-2 3-3 6-3z", "#8a5230") +
    `<ellipse cx="32" cy="44" rx="11" ry="8.5" fill="${CREAM}" stroke="none"/>` +
    shape("M29 47.500h6v4.500a3 3 0 0 1-6 0z", PINK) + line("M25 46q3.5 4 7 0 3.5 4 7 0M32 42v4", 2.2) +
    dot(32, 39.5, 4.4, 3.2) + dot(25.5, 30, 2.8, 3.4) + dot(38.5, 30, 2.8, 3.4) + dot(26.3, 28.8, 0.9, 0.9, CREAM) + dot(39.3, 28.8, 0.9, 0.9, CREAM),

  penguin:
    shape("M19 56.500c0-3 3-4.5 6-4.500s6 1.5 6 4.500zM33 56.500c0-3 3-4.5 6-4.500s6 1.5 6 4.500z", "#ffb627") +
    shape("M15 27c-7 5-9 13-7 20 4-1 7-4 8-8zM49 27c7 5 9 13 7 20-4-1-7-4-8-8z", "#3d4a86") +
    shape("M32 6c-12 0-18 10-18 25 0 14 7 23 18 23s18-9 18-23C50 16 44 6 32 6z", "#3d4a86") +
    `<path d="M32 21c-3-6-13-5-13 4 0 4 2 6 2 10 0 10 4 16 11 16s11-6 11-16c0-4 2-6 2-10 0-9-10-10-13-4z" fill="${CREAM}" stroke="none"/>` +
    dot(26, 26, 2.8, 3.4) + dot(38, 26, 2.8, 3.4) + dot(26.8, 24.8, 0.9, 0.9, CREAM) + dot(38.8, 24.8, 0.9, 0.9, CREAM) +
    shape("M27 31.500q5-3 10 0l-5 6.500z", "#ffb627") + dot(22.5, 32, 2.2, 1.5, PINK) + dot(41.5, 32, 2.2, 1.5, PINK),

  car:
    shape("M5 43v-7c0-3 2-5 5-5.500l7-1.5 6-9.500c1-2 3-3 5-3h11c2 0 4 1 5 2.500L51 29l4 1c3 .8 5 3 5 6v7c0 1.7-1 2.5-2.5 2.500h-50C6 45.5 5 44.7 5 43z", "#ff5a4f") +
    shape("M23 29l4.5-7.500c.4-.7 1-1 2-1H32V29zM36 20.500h3c1 0 1.7.4 2.2 1L46 29H36z", "#d8f4ff") +
    line("M34 33v9M37.5 34h3", 2) + dot(56.5, 36.5, 2, 2.6, "#ffb627") + dot(8, 37, 1.6, 2.4, CREAM) +
    `<circle cx="18" cy="46" r="7" fill="${INK}"/><circle cx="46.5" cy="46" r="7" fill="${INK}"/>` + dot(18, 46, 3.2, 3.2, CREAM) + dot(46.5, 46, 3.2, 3.2, CREAM),

  cucumber:
    `<g transform="rotate(14 32 32)">` + line("M32 6q0-4 4-5", 3.4) +
    `<rect x="18" y="5" width="28" height="55" rx="14" fill="#35a853"/>` +
    `<path d="M24.5 12.500v7M32 9v6M39.5 12.500v7M24.5 48v5M32 49v7M39.5 46v7" fill="none" stroke="#9be58f" stroke-width="2.6"/>` +
    `<circle cx="26.5" cy="29" r="5" fill="#fff" stroke-width="2"/><circle cx="37.5" cy="29" r="5" fill="#fff" stroke-width="2"/>` +
    dot(27.3, 29.6, 2.3) + dot(38.3, 29.6, 2.3) + shape("M25.5 37.500h13c0 5-3 7.5-6.5 7.500s-6.5-2.5-6.5-7.500z", INK) +
    dot(32, 43, 3, 1.6, PINK) + `</g>`,

  dinosaur:
    shape("M28 9L15 7l8 10zM23 17l-12 3 12 8zM23 28l-11 5 9 6z", "#ff5a4f") +
    shape("M30 7h16c7 0 11 4 11 10v5c0 4-3 6-7 6h-8c0 3 4 6 4 13 0 9-6 15-15 15h-6C15 56 7 50 5 39c4 5 9 6 12 3 4-4 4-11 4-19v-7c0-6 4-9 9-9z", "#a4d63f") +
    dot(36, 43, 7, 9, CREAM) +
    shape("M20 59c0-4 3-6 6.5-6s6.5 2 6.5 6zM33 59c0-4 3-6 6.5-6s6.5 2 6.5 6z", "#a4d63f") +
    shape("M37 33c4 3 8 3 11 1 1.5 3-1 5.5-4 6-4 .5-7-1-9-3z", "#a4d63f") +
    `<path d="M47 21.5h7l-1.75 4-1.75-4-1.75 4z" fill="${CREAM}" stroke="none"/>` + line("M56 21.5H46q-2.5 0-3.5-2", 2.2) +
    dot(37, 16, 2.8, 3.4) + dot(37.8, 14.8, 0.9, 0.9, CREAM) + dot(52.5, 13.5, 1.2) + dot(35, 23, 3, 2, PINK),

  viking:
    shape("M17 22C8 21 4 14 7 6c3 5 7 7 13 8zM47 22c9-1 13-8 10-16-3 5-7 7-13 8z", CREAM) +
    shape("M16 22h32v16c0 10-7 17-16 17s-16-7-16-17z", "#ffcf9e") +
    shape("M14 33c4 0 6 3 8 5 3-2 7-2 10 0 3-2 7-2 10 0 2-2 4-5 8-5 1 10-2 17-7 21l-5 3-6 5-6-5-5-3c-5-4-8-11-7-21z", "#e8622c") +
    shape("M27 44.5h10c0 3-2 5-5 5s-5-2-5-5z", INK) +
    `<ellipse cx="32" cy="35.5" rx="3.6" ry="2.8" fill="#ffcf9e" stroke-width="2"/>` +
    shape("M14 22C14 11 21 4 32 4s18 7 18 18z", "#b9c4da") + shape("M29 4h6v17h-6z", "#ffb627") +
    `<rect x="12" y="19" width="40" height="6.5" rx="3" fill="#ffb627"/>` +
    dot(25, 31.5, 2.6, 3) + dot(39, 31.5, 2.6, 3) + dot(25.8, 30.4, 0.9, 0.9, CREAM) + dot(39.8, 30.4, 0.9, 0.9, CREAM),

  alien:
    line("M23 14q-1-8-7-10M41 14q1-8 7-10") +
    `<circle cx="15" cy="4" r="3.4" fill="#ffb627"/><circle cx="49" cy="4" r="3.4" fill="#ffb627"/>` +
    shape("M32 11C18 11 9 19 9 31c0 14 12 28 23 28s23-14 23-28c0-12-9-20-23-20z", "#7ddc5a") +
    `<g fill="${INK}" stroke="none"><ellipse cx="21.5" cy="34" rx="6" ry="9" transform="rotate(-28 21.5 34)"/><ellipse cx="42.5" cy="34" rx="6" ry="9" transform="rotate(28 42.5 34)"/></g>` +
    dot(20, 30.5, 1.8, 2.4, CREAM) + dot(41.5, 30.5, 1.8, 2.4, CREAM) +
    dot(30.4, 45, 0.9, 1.1) + dot(33.6, 45, 0.9, 1.1) + line("M27.5 50q4.5 3.5 9 0", 2.2),

  heart:
    shape("M32 57C14 45 6 35 6 23 6 14 12 8 20 8c5 0 9.5 2.5 12 7 2.5-4.5 7-7 12-7 8 0 14 6 14 15 0 12-8 22-26 34z", "#ff3d5a") +
    `<circle cx="23.5" cy="26" r="6.2" fill="#fff" stroke-width="2"/><circle cx="40.5" cy="26" r="6.2" fill="#fff" stroke-width="2"/>` +
    dot(24.5, 27, 3) + dot(39.5, 27, 3) + dot(25.5, 25.8, 1, 1, "#fff") + dot(40.5, 25.8, 1, 1, "#fff") +
    dot(16, 34.5, 3, 2, "#ffa3b5") + dot(48, 34.5, 3, 2, "#ffa3b5") + line("M25.5 37.5q6.5 6.5 13 0"),

  // Svensk hastighetsskylt (C31): gul botten, röd ring och en smal gul kant ytterst.
  // Siffrorna är ritade, så att de ser likadana ut oavsett typsnitt.
  speed110:
    `<circle cx="32" cy="32" r="30" fill="#ffd200" stroke-width="2"/>` +
    `<circle cx="32" cy="32" r="25" fill="none" stroke="#d3122a" stroke-width="6"/>` +
    `<path d="M16 26.5l5-4V42M26.5 26.5l5-4V42" fill="none" stroke-width="4.2"/>` +
    `<rect x="38" y="22.5" width="9.5" height="19.5" rx="4.75" fill="none" stroke-width="4.2"/>`,

  // Sitter med fotsulorna mot oss
  bigfoot:
    shape("M9 59c0-12 5-19 13-21h20c8 2 13 9 13 21l-5-3-5 4-6-3-7 4-7-4-6 3-5-4z", "#8a5230") +
    shape("M32 3l4 4 6-1 2 5 6 2-1 6 5 5-3 5 3 6-5 4v6l-6 2-4 5-7-2-7 2-4-5-6-2v-6l-5-4 3-6-3-5 5-5-1-6 6-2 2-5 6 1z", "#8a5230") +
    shape("M32 22c-3-4-13-3-13 5 0 4 2 5 2 9 0 6 5 10 11 10s11-4 11-10c0-4 2-5 2-9 0-8-10-9-13-5z", "#e3b07a") +
    line("M22.5 25.5q3.5-2.5 7 0M34.5 25.5q3.5-2.5 7 0", 2.2) +
    dot(26.5, 30, 2.4, 3) + dot(37.5, 30, 2.4, 3) + dot(27.2, 28.9, 0.8, 0.9, CREAM) + dot(38.2, 28.9, 0.8, 0.9, CREAM) +
    dot(32, 35, 3.4, 2.2) + line("M27.5 39.5q4.5 3.5 9 0", 2.2) +
    `<g fill="#e3b07a" stroke-width="2"><ellipse cx="17" cy="52.5" rx="8" ry="8"/><ellipse cx="47" cy="52.5" rx="8" ry="8"/>` +
    [[10.3, 45.5, 2.2], [14.3, 43, 2.4], [19, 42.6, 2.6], [24, 45, 3.2]].map(([x, y, r]) =>
      `<circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${64 - x}" cy="${y}" r="${r}"/>`).join("") + `</g>`,

  panda:
    `<circle cx="15" cy="14" r="8" fill="${INK}"/><circle cx="49" cy="14" r="8" fill="${INK}"/>` +
    shape("M32 9C17 9 7 19 7 33c0 14 11 23 25 23s25-9 25-23C57 19 47 9 32 9z", "#fff") +
    `<g fill="${INK}" stroke="none"><ellipse cx="21" cy="31" rx="6.5" ry="8.5" transform="rotate(25 21 31)"/><ellipse cx="43" cy="31" rx="6.5" ry="8.5" transform="rotate(-25 43 31)"/></g>` +
    dot(22, 30, 3.2, 3.6, "#fff") + dot(42, 30, 3.2, 3.6, "#fff") + dot(22.6, 30.6, 1.8, 2.2) + dot(41.4, 30.6, 1.8, 2.2) +
    dot(32, 40, 4, 2.8) + line("M32 42v3M26.5 45q2.75 3.5 5.5 0 2.75 3.5 5.5 0", 2.2) + dot(14.5, 42, 3, 2, PINK) + dot(49.5, 42, 3, 2, PINK),

  ninja:
    shape("M50 20l11-6-2 8 4 6-13-2z", "#ff5a4f") +
    shape("M32 7C18 7 9 17 9 32s9 25 23 25 23-10 23-25S46 7 32 7z", "#4a5180") +
    `<rect x="13" y="26.5" width="38" height="15" rx="7.5" fill="#ffcf9e"/>` +
    shape("M13 17q19-6 38 0l3 8q-22-6-44 0z", "#ff5a4f") +
    dot(24.5, 35, 2.8, 3.6) + dot(39.5, 35, 2.8, 3.6) + dot(25.3, 34, 0.9, 1, CREAM) + dot(40.3, 34, 0.9, 1, CREAM) +
    line("M19.5 29.5l8 2.5M44.5 29.5l-8 2.5") + `<path d="M20 47.5q12 5 24 0" fill="none" stroke="#8d96cc" stroke-width="2.2"/>`,

  glasses:
    shape("M32 5C17 5 9 15 10 30c0 5 1 9 3 12h38c2-3 3-7 3-12C55 15 47 5 32 5z", "#6b3a1e") +
    shape("M16 28c0-9 7-13 16-13s16 4 16 13v9c0 11-7 19-16 19s-16-8-16-19z", "#d99a6c") +
    shape("M14 27c0-10 8-16 19-16 9 0 16 5 17 16-7-1-12-4-15-8-4 5-12 8-21 8z", "#6b3a1e") +
    `<g fill="#e8f8ff" stroke-width="7"><circle cx="20.5" cy="33" r="9.8"/><circle cx="43.5" cy="33" r="9.8"/></g>` +
    `<g fill="#e8f8ff" stroke="#ff5a4f" stroke-width="3"><circle cx="20.5" cy="33" r="9.8"/><circle cx="43.5" cy="33" r="9.8"/></g>` +
    dot(22, 34, 3.6, 4.4) + dot(42, 34, 3.6, 4.4) + dot(23.2, 32.2, 1.2, 1.4, "#fff") + dot(43.2, 32.2, 1.2, 1.4, "#fff") +
    dot(32, 44, 1.9, 1.3, "#8a5230") + line("M27 49q5 4 10 0", 2.4),

  robot:
    line("M32 15V8") + `<circle cx="32" cy="6" r="4" fill="#ff5a4f"/>` +
    `<rect x="4" y="27" width="9" height="15" rx="3" fill="#ffb627"/><rect x="51" y="27" width="9" height="15" rx="3" fill="#ffb627"/>` +
    `<rect x="10" y="15" width="44" height="41" rx="9" fill="#b9c4da"/>` +
    `<rect x="15.5" y="22" width="33" height="16" rx="7" fill="${INK}"/>` +
    dot(24, 30, 3.8, 4.4, "#7df0ff") + dot(40, 30, 3.8, 4.4, "#7df0ff") + dot(25.2, 28.4, 1.2, 1.4, "#fff") + dot(41.2, 28.4, 1.2, 1.4, "#fff") +
    `<rect x="21" y="43.5" width="22" height="7.5" rx="2.5" fill="${CREAM}" stroke-width="2.2"/>` + line("M26.5 43.5v7.5M32 43.5v7.5M37.5 43.5v7.5", 2),
};

const colors = { pink: "#ff6f91", orange: "#ff8a3d", amber: "#ffb627", lime: "#c8f04b", green: "#3ddc97", sky: "#6fd6ff", violet: "#a77bff", cream: "#fff1e0" };

/** Erbjuds bara den som är inloggad */
export const ACCOUNT_AVATARS = ["viking", "alien", "heart", "speed110", "bigfoot", "panda", "ninja", "glasses"];
/** Bara för bottar i Disco. Går inte att välja. */
export const BOT_AVATAR = "robot";
export const AVATARS = Object.keys(figures).filter((name) => name !== BOT_AVATAR && !ACCOUNT_AVATARS.includes(name));
export const avatarsFor = (loggedIn) => (loggedIn ? [...AVATARS, ...ACCOUNT_AVATARS] : AVATARS);
export const COLORS = Object.keys(colors);

/** Taggig kant runt figuren: varannan punkt långt ut, varannan nära. Når utanför rutan, se .avatar.member. */
const SPIKES = 16;
const star = Array.from({ length: SPIKES * 2 }, (_, i) => {
  const [angle, radius] = [(i * Math.PI) / SPIKES, i % 2 ? 39 : 46];
  return `${(32 + radius * Math.sin(angle)).toFixed(1)},${(32 - radius * Math.cos(angle)).toFixed(1)}`;
}).join(" ");

/** En figur på sin färg. Storleken sätts i CSS med --size. `member` = spelaren är inloggad, och får taggar och glöd. */
export function avatar({ avatar: figure, color, member = false }) {
  const node = document.createElement("span");
  node.className = member ? "avatar member" : "avatar";
  const back = colors[color] ?? colors.sky;
  if (member) node.style.setProperty("--glow", back);
  else node.style.background = back;
  node.setAttribute("aria-hidden", "true");
  node.innerHTML = `<svg viewBox="-7 -7 78 78">${member ? `<polygon points="${star}" fill="${back}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>` : ""}<g stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${figures[figure] ?? figures.ghost}</g></svg>`;
  return node;
}

export function swatch(color) {
  const node = document.createElement("span");
  node.className = "swatch";
  node.style.background = colors[color];
  return node;
}

/** Den första gången man spelar får man något på måfå */
const any = (list) => list[Math.floor(Math.random() * list.length)];
export const validLook = (look, loggedIn) => ({
  avatar: avatarsFor(loggedIn).includes(look?.avatar) ? look.avatar : any(AVATARS),
  color: COLORS.includes(look?.color) ? look.color : any(COLORS),
});
