// Målflaggan i Starta på liggande mobil, där den är hela knappen, se #start-match i style.css.
// Tyget sitter fast längs stången, som går snett upp ut utanför skärmens kant. Vågen vandrar från stången ut mot den fria kanten.
// När knappen är dämpad hänger tyget still.

import { $, calm } from "/ui.js";

const WIDTH = 100, HEIGHT = 104;
const WAVE = 1700;       // tiden mellan två vågor, i millisekunder
const LIFT = 2.3;        // vågens höjd ut mot den fria kanten
const FRONT = 5;         // framkanten under tyget
const STEPS = 24;        // tygets delar på bredden

const button = $("start-match");
const canvas = $("start-flag");
const ctx = canvas.getContext("2d");
let frame = 0, visible = false, before = 0;
let phase = .15, wind = 0;

/** En punkt på tyget. across går från den fria kanten, 0, till stången, 1, och down från överkanten till nederkanten. */
function point(across, down) {
  const free = 1 - across;
  return [
    15.7 + 68 * across - 14.7 * down + 4.5 * Math.sin(Math.PI * down) * free,   // den fria kanten är rundad inåt
    2.7 + 13.6 * across + 46 * down + LIFT * Math.min(1, free * 1.6) * Math.sin(2 * Math.PI * (1.45 * across + phase)),
  ];
}

function patch(left, right, top, bottom, color) {
  const path = [];
  const parts = Math.max(1, Math.round((right - left) * STEPS)), rows = Math.max(1, Math.round((bottom - top) * 12));
  for (let i = 0; i <= parts; i++) path.push(point(left + (right - left) * i / parts, top));
  for (let i = 1; i <= rows; i++) path.push(point(right, top + (bottom - top) * i / rows));
  for (let i = 1; i <= parts; i++) path.push(point(right - (right - left) * i / parts, bottom));
  for (let i = 1; i < rows; i++) path.push(point(left, bottom - (bottom - top) * i / rows));
  ctx.beginPath();
  for (const [x, y] of path) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function pole(shift, color, width) {
  ctx.beginPath();
  ctx.moveTo(58.5 - shift, 98);
  ctx.lineTo(87.6 - shift, 7);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function draw() {
  const style = getComputedStyle(button);
  const value = (name, otherwise) => style.getPropertyValue(name).trim() || otherwise;
  const gloss = Number(value("--flag-gloss", ".18"));
  ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  ctx.lineCap = "round";

  ctx.save();
  ctx.translate(0, FRONT);
  patch(0, 1, 0, 1, value("--flag-front", "#8d8093"));
  ctx.restore();

  ctx.save();
  ctx.translate(0, parseFloat(value("--press", "0")));
  patch(0, 1, 0, 1, value("--flag-light", "#fff1e0"));
  for (let i = 0; i < 6; i++) patch(i / 6, (i + 1) / 6, i % 2 ? .74 : 0, i % 2 ? 1 : .26, value("--flag-dark", "#1f0b3d"));
  patch(0, 1, .26, .74, value("--flag-band", "#6fd6ff"));
  // Ljus och skugga följer vågen
  for (let i = 0; i < STEPS; i++) {
    const slope = Math.cos(2 * Math.PI * (1.45 * (i + .5) / STEPS + phase));
    patch(i / STEPS, (i + 1) / STEPS, 0, 1, slope > 0 ? `rgb(255 255 255 / ${slope * gloss})` : `rgb(31 11 61 / ${slope * -.2})`);
  }
  ctx.restore();

  pole(0, "#8a5c34", 7);
  pole(1, "#d9965a", 5.5);
  pole(2.3, "#f0bd8c", 1.4);
}

function blow(now) {
  const time = Math.min(50, now - before);
  before = now;
  const goal = button.disabled || calm.matches ? 0 : 1;
  wind += (goal - wind) * Math.min(1, time / 400);   // vinden tar i och mojnar mjukt
  if (!goal && wind < .02) wind = 0;
  phase = (phase + wind * time / WAVE) % 1;
  draw();
  // Dämpad och stilla: då ritas den inte om förrän något händer. Annars kan den tryckas ner.
  frame = visible && (wind || !button.disabled) ? requestAnimationFrame(blow) : 0;
}

function wake() {
  cancelAnimationFrame(frame);
  before = performance.now();
  if (visible) blow(before);
}

// Rör sig bara när flaggan syns, så att den inte drar batteri i onödan
new IntersectionObserver((entries) => { visible = entries.at(-1).isIntersecting; wake(); }).observe(canvas);
new MutationObserver(wake).observe(button, { attributeFilter: ["disabled"] });
