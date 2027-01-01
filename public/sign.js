// Frågetecknet i Slumpa på dator, bocken i lådorna Hjälp, Börja ny och Till lobbyn, och pilarna i Till lobbyn: en skylt i böjd plåt med upphöjd kant och glödlampor i, som skyltarna vid amerikanska landsvägar.
// Plåten räknas ut en gång, med ljuset uppifrån vänster som i arrow.js. Det är tungt för en mobil, så det görs i en ledig stund efter att sidan har laddats.
// Sedan ritas bara lamporna om. I menyn i Slumpa på mobil står skylten still, med alla lampor tända.

import { clamp, smooth } from "/arrow.js";
import { $, calm } from "/ui.js";

const SCALE = 3;    // canvasen är i tredubbel upplösning
const DEPTH = 4;    // plåtens tjocklek
const LAP = 1400;   // så ofta en lampa tänds, i millisekunder
const YELLOW = { rim: [255, 200, 72], tray: [186, 112, 14], side: [112, 66, 8] };
const LAMP = [-.457, -.685, .567];

const { abs, cos, hypot, max, min, sin, sqrt, PI } = Math;
const steps = (count, point) => Array.from({ length: count + 1 }, (_, i) => point(i / count));
const degrees = (angle) => angle * PI / 180;
const around = ([x, y], radius, angle) => [x + radius * cos(degrees(angle)), y + radius * sin(degrees(angle))];
/** En böj från a till c, som dras mot b */
const bend = (a, b, c) => steps(10, (t) => [0, 1].map((k) => a[k] * (1 - t) ** 2 + b[k] * 2 * t * (1 - t) + c[k] * t * t));

// Det här räknas flera miljoner gånger. Därför är avståndet i kvadrat, utan hypot, och roten dras bara en gång i toStroke.
const toLine = (x, y, [ax, ay], [bx, by]) => {
  const ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey));
  const dx = x - ax - ex * t, dy = y - ay - ey * t;
  return dx * dx + dy * dy;
};
// Avståndet till kanten på en form: negativt inuti
const toStroke = (x, y, points, half) => {
  let distance = Infinity;
  for (let i = 1; i < points.length; i++) distance = min(distance, toLine(x, y, points[i - 1], points[i]));
  return sqrt(distance) - half;
};

// Storlek och överkant i ritningen, kantens bredd, lampornas storlek, färgen, formen och lamporna.
// Lampornas tredje siffra är deras tur.
const top = [26, 18], bow = steps(20, (t) => around(top, 11.5, 190 + 205 * t));   // frågetecknets båge
const hook = [...bow, ...bend(bow.at(-1), [30, 30], [26, 35]).slice(1)];   // slice: samma punkt två gånger går inte att räkna på
const question = {
  width: 52, height: 64, top: -1, rim: 2.7, bulb: 2.4, color: YELLOW,
  toEdge: (x, y) => min(toStroke(x, y, hook, 6.2), hypot(x - 26, y - 51.5) - 6.4),
  lamps: [...[190, 236, 282, 328, 374].map((angle, i) => [...around(top, 11.5, angle), i]), [28.5, 31, 5], [26, 51.5, 7]],
};

// Två pilar framåt i Till lobbyn, utan lampor
const ahead = {
  width: 56, height: 46, top: -1, rim: 2.7, bulb: 0, color: YELLOW, lamps: [],
  toEdge: (x, y) => min(toTriangle(x, y, 4), toTriangle(x, y, 31)) - 2.5,
};
/** Avståndet till en pil som börjar vid left */
function toTriangle(x, y, left) {
  const points = [[left, 4.5], [left + 20, 21], [left, 37.5], [left, 4.5]], inside = x > left && x < left + 20 * (1 - abs(y - 21) / 16.5);
  return toStroke(x, y, points, 0) * (inside ? -1 : 1);
}

// Bocken i lådorna Hjälp och Börja ny i Slumpa, och Till lobbyn i Disco, utan lampor
const tick = [[9.5, 24.5], [22.5, 37.5], [48.5, 10.5]];
const check = { width: 58, height: 50, top: 0, rim: 2.7, bulb: 0, color: YELLOW, lamps: [], toEdge: (x, y) => toStroke(x, y, tick, 6.5) };

/** metal är plåten i en färg. inside är ytan innanför listen, som lamporna sitter i. */
function build({ width, height, top, rim: border, toEdge }, { rim, tray, side }) {
  /** Kanten är en rundad list. Innanför den ligger plåten lägre. */
  const level = (x, y) => {
    const s = -toEdge(x, y);
    return s > 0 && s < border ? border * .76 * sqrt(max(0, 1 - (2 * s / border - 1) ** 2)) : 0;
  };
  const w = width * SCALE, h = height * SCALE;
  const layer = () => {
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }), ctx = canvas.getContext("2d");
    return { canvas, ctx, image: ctx.createImageData(w, h) };
  };
  const metal = layer(), inside = layer();
  for (let i = 0; i < w * h; i++) {
    const x = (i % w + .5) / SCALE, y = (Math.floor(i / w) + .5) / SCALE + top;
    const edge = toEdge(x, y), face = clamp(.5 - edge * SCALE);
    if (edge > DEPTH + 1) continue;   // för långt bort för att ens tjockleken ska nå hit
    // Tjockleken: samma form, längre ner
    let below = Infinity;
    if (face < 1) for (let d = 1; d <= DEPTH; d++) below = min(below, toEdge(x, y - d));
    const alpha = max(face, clamp(.5 - below * SCALE));
    if (!alpha) continue;
    const nx = (level(x - .3, y) - level(x + .3, y)) / .6, ny = (level(x, y - .3) - level(x, y + .3)) / .6, length = hypot(nx, ny, 1);
    const n = [nx / length, ny / length, 1 / length], light = clamp(n[0] * LAMP[0] + n[1] * LAMP[1] + n[2] * LAMP[2]);
    const onRim = 1 - smooth(border - .4, border + .2, -edge);
    // Blanka reflexer på listen, och listens skugga på plåten innanför
    const shine = onRim * smooth(.8, .99, light), shade = smooth(border - .5, border + 2.5, -toEdge(x - border * .47, y - border * .7));
    const fall = 1.08 - (y - top) / height * .3;   // ljusare upptill
    for (let k = 0; k < 3; k++) {
      const list = rim[k] * (.44 + .75 * light) * fall, plate = tray[k] * (.55 + .55 * shade) * fall;
      const color = plate + (list - plate) * onRim, glossy = color + (255 - color) * shine * .75;
      metal.image.data[i * 4 + k] = inside.image.data[i * 4 + k] = side[k] + (min(255, glossy) - side[k]) * face;
    }
    metal.image.data[i * 4 + 3] = alpha * 255;
    inside.image.data[i * 4 + 3] = face * (1 - onRim) * 255;
  }
  for (const { ctx, image } of [metal, inside]) ctx.putImageData(image, 0, 0);
  return { metal: metal.canvas, inside: inside.canvas };
}

const built = new Map();
/** Skyltar med samma form delar på plåten */
function plates(shape) {
  if (!built.has(shape)) built.set(shape, build(shape, shape.color));
  return built.get(shape);
}

function sign(canvas, shape) {
  const { bulb, lamps, top } = shape;
  const ctx = canvas.getContext("2d");
  const glass = Object.assign(document.createElement("canvas"), { width: canvas.width, height: canvas.height }).getContext("2d");
  let metal, inside, still = false, frame = 0;

  const spot = (on, x, y, r, colors) => {
    const fill = on.createRadialGradient(x - r * .15, y - r * .2, 0, x, y, r);
    colors.forEach(([at, color]) => fill.addColorStop(at, color));
    on.fillStyle = fill;
    on.beginPath();
    on.arc(x, y, r, 0, 2 * PI);
    on.fill();
  };
  const clear = (on) => {
    on.setTransform(1, 0, 0, 1, 0, 0);
    on.globalAlpha = 1;
    on.globalCompositeOperation = "source-over";
    on.clearRect(0, 0, canvas.width, canvas.height);
  };
  function draw(now) {
    clear(ctx);
    ctx.drawImage(metal, 0, 0);
    clear(glass);
    for (const on of [ctx, glass]) on.setTransform(SCALE, 0, 0, SCALE, 0, -top * SCALE);
    ctx.globalCompositeOperation = "lighter";
    for (const [x, y, turn] of lamps) {
      const p = ((now / LAP - turn * .08) % 1 + 1) % 1;   // tänd en stund, sedan svagare
      const glow = still ? 1 : .22 + .78 * max(1 - smooth(.3, .55, p), smooth(.85, 1, p));
      ctx.globalAlpha = glow;
      spot(ctx, x, y, bulb * 2.75, [[0, "#ffc861aa"], [.4, "#ff9a3a55"], [1, "#ff7a2000"]]);   // skenet på plåten
      glass.globalAlpha = 1;
      spot(glass, x + .3, y + .6, bulb * 1.28, [[0, "#0008"], [.75, "#0006"], [1, "#0000"]]);   // sockelns skugga
      spot(glass, x, y, bulb, [[0, "#ffdc9c"], [.6, "#e59a4a"], [1, "#9c4a18"]]);
      glass.globalAlpha = glow;
      spot(glass, x, y, bulb, [[0, "#ffffff"], [.55, "#fff3cf"], [1, "#ffce72"]]);
      glass.globalAlpha = .75;
      spot(glass, x - bulb * .35, y - bulb * .38, bulb * .28, [[0, "#ffffff"], [1, "#ffffff00"]]);   // glimt i glaset
    }
    // Listen ligger ovanpå lamporna, så en lampa som inte får plats kapas av den
    glass.setTransform(1, 0, 0, 1, 0, 0);
    glass.globalAlpha = 1;
    glass.globalCompositeOperation = "destination-in";
    glass.drawImage(inside, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(glass.canvas, 0, 0);
  }
  function step(now) {
    draw(now);
    frame = still || !lamps.length ? 0 : requestAnimationFrame(step);
  }
  // Räknar bara när skylten syns, så att den inte drar batteri i onödan
  new IntersectionObserver((entries) => {
    cancelAnimationFrame(frame);
    if (!entries.at(-1).isIntersecting) return;
    ({ metal, inside } = plates(shape));
    still = calm.matches || document.body.classList.contains("menu");
    step(performance.now());
  }).observe(canvas);
}

sign($("hint-sign"), question);
document.querySelectorAll(".tin-check").forEach((canvas) => sign(canvas, check));
document.querySelectorAll(".ahead").forEach((canvas) => sign(canvas, ahead));

// Räkna ut frågetecknet och bocken i förväg, var för sig, annars låser sig mobilen när man öppnar menyn eller lådan
const idle = window.requestIdleCallback ?? ((run) => setTimeout(run, 300));   // Safari saknar requestIdleCallback
const prepare = () => [question, check].forEach((shape) => idle(() => plates(shape)));
if (document.readyState === "complete") prepare(); else addEventListener("load", prepare, { once: true });
