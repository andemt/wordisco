// Den stora, svaga discokulan bakom brädet, i Dagens ord, Slumpa och Disco. Platsen och storleken står vid #ball-area i style.css.
// Filen hämtas av app.js när resten av sidan är klar, så importera den inte någon annanstans.
// Den ritas som kulan i ball.js, men i en enda ljusblå färg och genomskinlig, så att brädets bakgrund syns igenom.

import { $, calm } from "/ui.js";

const { PI, sin, cos, min, max, round, exp, random } = Math;
const COLOR = "#6fd6ff";          // --sky. Står också som siffror i draw.
const FAINT = .11, STRONG = .158; // hur tät den svagaste och den starkaste rutan är. Ju närmare varandra, desto jämnare kula. Höj eller sänk för en tydligare eller svagare kula.
const FRAME_TINT = .95;           // ramen mellan rutorna, jämfört med den svagaste rutan på samma ställe. 1 är lika stark, och lägre gör ramen tydligare.
/** Kulan är lite ljusare uppe till vänster (-1) än nere till höger (1) */
const shading = (along) => .8 - .15 * along;
const TILT = 20 * PI / 180;       // lutar åt höger
const LAP = 48000;                // ett varv, i millisekunder
const SWEEP = 2600;               // så länge ljuset sveper över
const PAUSE = [7000, 15000];      // och så länge det dröjer till nästa gång, minst och mest
const DELAY = 80;                 // så länge den väntar när spelet har öppnats
const FRAME = 1000 / 30;          // kulan är långsam, så 30 bilder i sekunden räcker och sparar batteri
const SHARP = 1.25;               // högst så många pixlar per CSS-pixel. Kulan är så svag att den inte behöver mobilens fulla skärpa, och varje bild blir mycket billigare.
const MAX_PIXELS = 1e6;           // och högst så många totalt

// Rutorna är ungefär lika stora överallt, så raderna har färre rutor ju närmare polerna de är.
// `shade` är hur mycket rutan speglar, från 0 till 1. Den är slumpad men alltid likadan.
const ROWS = 17, HIGH = PI / ROWS, GAP = .011;
const TILES = Array.from({ length: ROWS }, (_, r) => {
  const middle = (r + .5) * HIGH - PI / 2, count = round(2 * ROWS * cos(middle)), wide = 2 * PI / count;
  return Array.from({ length: count }, (_, c) => {
    const noise = sin(r * 127.1 + c * 311.7) * 43758.5453;
    return { top: middle - HIGH / 2 + GAP, bottom: middle + HIGH / 2 - GAP, middle, left: c * wide + r, wide, shade: noise - Math.floor(noise) };
  });
}).flat();

/** `turn` är hur långt kulan har snurrat, från 0 till 1. `light` är var ljuset är, från -1 (uppe till vänster) till 1 (nere till höger), eller null. */
function draw(ctx, turn, light) {
  const { width, height } = ctx.canvas, R = 1.1 * Math.hypot(width, height) / 2;   // lite större än ytans diagonal, så att ytterkanten aldrig syns
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  // Ramen ligger under hela kulan, med samma skuggning som rutorna ovanpå
  const reach = R / Math.SQRT2, frame = ctx.createLinearGradient(width / 2 - reach, height / 2 - reach, width / 2 + reach, height / 2 + reach);
  for (const along of [-1, 1]) frame.addColorStop((along + 1) / 2, `rgb(111 214 255 / ${FRAME_TINT * FAINT * shading(along)})`);
  ctx.globalAlpha = 1;
  ctx.fillStyle = frame;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = COLOR;
  ctx.setTransform(R * cos(TILT), R * sin(TILT), -R * sin(TILT), R * cos(TILT), width / 2, height / 2);   // radien är 1, med mitten i 0
  for (const { top, bottom, middle, left, wide, shade } of TILES) {
    const from = (left + turn * 2 * PI) % (2 * PI) - PI, to = from + wide;
    // En ruta som går över skarven på baksidan syns aldrig, så den behöver inte delas
    const a = max(-PI / 2, from + GAP / cos(middle)), b = min(PI / 2, to - GAP / cos(middle));
    if (a >= b) continue;   // på baksidan
    const across = (a + b) / 2, x = cos(middle) * sin(across), y = sin(middle);
    // Var rutan är på skärmen, när kulan lutar. Ljuset kommer uppifrån vänster och står still.
    const sx = x * cos(TILT) - y * sin(TILT), sy = x * sin(TILT) + y * cos(TILT), along = (sx + sy) / Math.SQRT2;
    if (Math.abs(sx) * R > width / 2 + HIGH * R || Math.abs(sy) * R > height / 2 + HIGH * R) continue;   // utanför ytan
    let alpha = (FAINT + (STRONG - FAINT) * shade) * shading(along);
    if (light !== null) alpha += (.1 + .12 * shade) * exp(-(((along - light) / .16) ** 2));
    const under = FRAME_TINT * FAINT * shading(along);
    ctx.globalAlpha = (alpha - under) / (1 - under);   // tillsammans med ramen under blir det alpha
    ctx.beginPath();
    ctx.moveTo(cos(top) * sin(a), sin(top));
    ctx.lineTo(cos(top) * sin(b), sin(top));
    ctx.lineTo(cos(bottom) * sin(b), sin(bottom));
    ctx.lineTo(cos(bottom) * sin(a), sin(bottom));
    ctx.fill();
  }
}

function boardBall(canvas) {
  const ctx = canvas.getContext("2d");
  // `time` är kulans egen klocka. Den står när kulan vilar, så att den fortsätter där den var.
  let frame = 0, visible = false, last = 0, time = 0, sweep = 0;
  const pause = () => PAUSE[0] + random() * (PAUSE[1] - PAUSE[0]);
  const menu = $("menu-toggle");
  const resting = () => menu.getAttribute("aria-expanded") === "true";   // menyn i Slumpa har egna animationer, och ska inte behöva dela på kraften

  const paint = () => {
    if (!canvas.width) return;
    if (calm.matches) return draw(ctx, 0, null);
    const p = (time - sweep) / SWEEP;
    if (p > 1) sweep = time + pause();
    draw(ctx, time % LAP / LAP, p >= 0 && p <= 1 ? -1.45 + 2.9 * p : null);   // börjar och slutar utanför kulan
  };
  const step = (now) => {
    frame = requestAnimationFrame(step);
    if (now - last < FRAME - 4) return;   // lite marginal, annars hoppas var tredje bild över
    if (!resting()) {
      time += min(100, now - last);
      paint();
    }
    last = now;
  };
  // Canvasen är lika stor som ytan
  const fit = () => {
    const { clientWidth: wide, clientHeight: high } = canvas;
    if (!wide || !high) return;
    const scale = min(SHARP, devicePixelRatio, Math.sqrt(MAX_PIXELS / (wide * high))), width = round(wide * scale), height = round(high * scale);
    if (width !== canvas.width) canvas.width = width;   // tömmer den också
    if (height !== canvas.height) canvas.height = height;
  };
  const start = () => {
    cancelAnimationFrame(frame);
    if (!visible) return;
    fit();
    sweep = time + pause() / 2;
    last = performance.now();
    paint();
    canvas.classList.add("on");
    if (!calm.matches) frame = requestAnimationFrame(step);
  };
  // Snurrar bara när kulan syns, och står still med minskad rörelse. Den väntar tills brädet har ritats, och tonas sedan in.
  let wait = 0;
  new IntersectionObserver((entries) => {
    visible = entries.at(-1).isIntersecting;
    clearTimeout(wait);
    cancelAnimationFrame(frame);
    if (visible) wait = setTimeout(start, DELAY);
    else canvas.classList.remove("on");
  }).observe(canvas);
  calm.addEventListener("change", start);
  // Ytan är olika stor på olika skärmar
  new ResizeObserver(() => {
    if (!canvas.classList.contains("on")) return;
    fit();
    paint();
  }).observe(canvas);
}

boardBall($("board-ball"));
