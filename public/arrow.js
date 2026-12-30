// Spegelpilen i Nytt ord, på resultatet i Slumpa på dator. Det är en rund pil, som "ladda om", klädd med speglar som discokulan.
// En ljusstrimma går runt i den hela tiden, och håller man musen på den snurrar hela pilen. Lampan står still, så glansen gör det också.
//
// Formen räknas ut en gång, första gången pilen syns: för varje punkt vilken ruta den hör till, åt vilket håll ytan lutar och vilken färg den har.
// Sedan är det bara ljuset som räknas om i varje bild.

import { $, calm } from "/ui.js";

const SIZE = 80, SCALE = 3, N = SIZE * SCALE;   // formen är ritad i 80 × 80, med mitten i 0
const LIGHT_LAP = 2600, SPIN_LAP = 1500;        // ett varv, i millisekunder
const RING = 22, HALF = 6.8, TILE = 2 * HALF / 3;   // ringens radie och halva tjocklek. Tre rutor på bredden.
const START = Math.PI / 9, END = Math.PI * 5 / 3;   // från svansen, medurs till pilspetsen
const GROUT = [20, 10, 46];
// Mest gula rutor, med några i orange, blått, rosa och grönt
const YELLOW = [255, 200, 70], ORANGE = [250, 152, 44], BLUE = [104, 206, 255], PINK = [255, 105, 180], GREEN = [115, 235, 165];
const LAMP = [-.457, -.685, .567];   // uppe till vänster, framför pilen

const { abs, atan2, cos, exp, floor, hypot, max, min, sin, sqrt, PI } = Math;
export const clamp = (v, low = 0, high = 1) => min(high, max(low, v));
export const smooth = (from, to, v) => { v = clamp((v - from) / (to - from)); return v * v * (3 - 2 * v); };
/** Samma tal varje gång för samma ruta */
const random = (a, b) => { const s = sin(a * 127.1 + b * 311.7 + 3) * 43758.5; return s - floor(s); };
const angleOf = (x, y) => (atan2(y, x) + 2 * PI) % (2 * PI);

// Pilspetsen är en triangel med rundade hörn, i slutet av ringen
const out = [cos(END), sin(END)], along = [-out[1], out[0]];
const at = (radius, turn, length) => [radius * out[0] + length * cos(END + PI / 2 + turn), radius * out[1] + length * sin(END + PI / 2 + turn)];
const HEAD = [at(RING - 10.5, 0, 0), at(RING + 10.5, 0, 0), at(RING + .5, .3, 16.5)];

/** Avståndet till kanten: negativt inuti */
function toHead(x, y) {
  let distance = Infinity, inside = true;
  HEAD.forEach(([ax, ay], i) => {
    const [bx, by] = HEAD[(i + 1) % 3], ex = bx - ax, ey = by - ay, px = x - ax, py = y - ay;
    const t = clamp((px * ex + py * ey) / (ex * ex + ey * ey));
    distance = min(distance, hypot(px - ex * t, py - ey * t));
    if (ex * py - ey * px < 0) inside = false;
  });
  return (inside ? -distance : distance) - 3.4;
}
function toEdge(x, y) {
  const a = angleOf(x, y), end = (angle) => hypot(x - RING * cos(angle), y - RING * sin(angle));
  const ring = (a >= START && a <= END ? abs(hypot(x, y) - RING) : min(end(START), end(END))) - HALF;
  const head = toHead(x, y), blend = max(2.5 - abs(ring - head), 0) / 2.5;   // mjuk övergång där de möts
  return min(ring, head) - blend * blend * .625;
}

/** Åt vilket håll ytan lutar. Den är rund som ett rör. */
function normal(x, y) {
  const height = (px, py) => { const s = clamp(-toEdge(px, py) / HALF); return HALF * sqrt(1 - (1 - s) * (1 - s)); };
  const nx = clamp((height(x - .35, y) - height(x + .35, y)) / .7, -3, 3), ny = clamp((height(x, y - .35) - height(x, y + .35)) / .7, -3, 3);
  const length = hypot(nx, ny, 1);
  return [nx / length, ny / length, 1 / length];
}

/** Vilken ruta punkten hör till. Rutorna följer ringen, och ligger rakt i pilspetsen. */
function tileAt(x, y) {
  const head = x * along[0] + y * along[1] > -1 && toHead(x, y) < 3 && atan2(y, x) < 0;
  const u = head ? (x * along[0] + y * along[1]) / TILE : (END - angleOf(x, y)) * RING / TILE;
  const v = ((head ? x * out[0] + y * out[1] : hypot(x, y)) - RING) / TILE + .5;
  const col = floor(u), row = floor(v), radius = row * TILE + RING;
  const middle = END - (col + .5) * TILE / RING, length = (col + .5) * TILE;
  return {
    id: `${head} ${col} ${row}`, col: col + (head ? 90 : 0), row,
    x: head ? length * along[0] + radius * out[0] : radius * cos(middle),
    y: head ? length * along[1] + radius * out[1] : radius * sin(middle),
    edge: min(u - col, 1 - u + col, v - row, 1 - v + row) * TILE,   // hur långt det är till fogen
  };
}

/** Punkterna i pilen, med allt som inte ändras */
function build() {
  const tiles = new Map(), points = [];
  for (let i = 0; i < N * N; i++) {
    const x = (i % N + .5) / SCALE - SIZE / 2, y = (floor(i / N) + .5) / SCALE - SIZE / 2;
    const alpha = clamp(.5 - toEdge(x, y) * SCALE);
    if (!alpha) continue;
    const { id, col, row, edge, ...middle } = tileAt(x, y);
    if (!tiles.has(id)) {
      const [nx, ny, nz] = normal(middle.x, middle.y), a = random(col + 5, row), b = random(row, col + 7);
      tiles.set(id, {
        n: [nx + (random(col, row) - .5) * .42, ny + (random(row + 9, col) - .5) * .42, nz],   // ingen spegel sitter helt rakt
        color: a > .88 ? BLUE : a < .06 ? PINK : b > .95 ? GREEN : b < .25 ? ORANGE : YELLOW,
        angle: angleOf(middle.x, middle.y), flash: .55 + .45 * random(col + 3, row + 3),
      });
    }
    const tile = tiles.get(id), n = normal(x, y).map((v, k) => v * .28 + tile.n[k] * .72);   // nästan plan, men lite rundad
    points.push({ i: i * 4, alpha: alpha * 255, n, tile, rim: smooth(.75, .35, edge) * .25, mirror: smooth(.18, .5, edge) });
  }
  return points;
}

function arrow(canvas) {
  const ctx = canvas.getContext("2d"), button = canvas.closest("button"), canHover = matchMedia("(hover: hover)");
  const sheet = Object.assign(document.createElement("canvas"), { width: N, height: N }), sheetCtx = sheet.getContext("2d"), image = sheetCtx.createImageData(N, N);
  let points, frame = 0, before = 0, turn = 0, speed = 0;

  /** light är var strimman är, i radianer medurs. Utan den lyser bara lampan. */
  function draw(light) {
    const c = cos(turn), s = sin(turn), lx = LAMP[0] * c + LAMP[1] * s, ly = LAMP[1] * c - LAMP[0] * s;   // lampan, sedd från pilen
    for (const { i, alpha, n: [nx, ny, nz], tile, rim, mirror } of points) {
      const lit = clamp(nx * lx + ny * ly + nz * LAMP[2]);
      let shine = .44 + .64 * lit + .2 * smooth(-.2, .9, -2 * nz * (nx * s + ny * c));
      let white = 1 - (1 - smooth(.86, .985, lit) * .85) * (1 - rim * lit), glow = 0;
      if (light !== null) {
        const ahead = ((tile.angle + turn - light) % (2 * PI) + 3 * PI) % (2 * PI) - PI;   // skarp framtill, med en svans efter sig
        glow = exp(-((ahead / (ahead > 0 ? .16 : .6)) ** 2)) * tile.flash;
        shine += glow * 1.3;   // färgen lyser upp först, så att strimman inte blir grå
        white = 1 - (1 - white) * (1 - glow * .75);
      }
      for (let k = 0; k < 3; k++) {
        const color = min(255, tile.color[k] * shine), joint = GROUT[k] + glow * 50;
        image.data[i + k] = joint + (color + (255 - color) * white - joint) * mirror;
      }
      image.data[i + 3] = alpha;
    }
    sheetCtx.putImageData(image, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(turn);
    ctx.drawImage(sheet, -canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height);
  }

  function step(now) {
    const passed = min(50, now - before), full = 2 * PI / SPIN_LAP;
    before = now;
    if (canHover.matches && button.matches(":hover")) speed = min(full, speed + full * passed / 250);
    else if (turn) speed = min(speed + full * passed / 100, clamp((2 * PI - turn) * .006, full * .12, full * 3));   // skyndar sig hem om det är långt kvar, bromsar in och stannar rakt
    else speed = 0;
    const next = turn + speed * passed;
    turn = next < 2 * PI ? next : canHover.matches && button.matches(":hover") ? next - 2 * PI : 0;
    draw(now % LIGHT_LAP / LIGHT_LAP * 2 * PI);
    frame = requestAnimationFrame(step);
  }

  // Räknar bara när pilen syns, så att den inte drar batteri i onödan
  function start(visible) {
    cancelAnimationFrame(frame);
    if (!visible) return;
    points ??= build();
    turn = speed = 0;
    before = performance.now();
    if (calm.matches) draw(null); else step(before);
  }
  new IntersectionObserver((entries) => start(entries.at(-1).isIntersecting)).observe(canvas);
}

arrow($("next-arrow"));
