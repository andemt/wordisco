// Målflaggan i Starta, och i knappen till nästa runda på ställningen, se .flag-button i style.css.
// Det rutiga tyget sitter fast i knappens vänsterkant, utan stång.
// Vågen vandrar från fästet ut mot den fria kanten.
// När knappen är dämpad hänger tyget still.

import { calm } from "/ui.js";

const WIDTH = 100, HEIGHT = 104;
const WAVE = 1700;       // tiden mellan två vågor, i millisekunder
const STEPS = 24;        // tygets delar på bredden

// Det som ritas just nu. Sätts i draw.
let ctx, phase;

/** En punkt på tyget. across går från knappens vänsterkant, 0, till den fria kanten, 1. Tyget är högst vid fästet, där knappen kapar det. */
function point(across, down) {
  const wave = 2 * Math.PI * (1.1 * across - phase);
  return [
    84 * across + 2.5 * across * Math.sin(wave + 2.6 * down),
    2 + 13 * across + (100 - 26 * across) * down + 4.5 * Math.min(1, across * 1.5) * Math.sin(wave),
  ];
}

function patch(left, right, top, bottom, color, edge) {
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
  if (!edge) return;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.stroke();
}

/** Ljus och skugga följer vågen */
function shade(i, slope, gloss) {
  patch(i / STEPS, (i + 1) / STEPS, 0, 1, slope > 0 ? `rgb(255 255 255 / ${slope * gloss})` : `rgb(31 11 61 / ${slope * -.2})`);
}

function draw(button, canvas, now) {
  ctx = canvas.getContext("2d");
  phase = now;
  const style = getComputedStyle(button);
  const value = (name, otherwise) => style.getPropertyValue(name).trim() || otherwise;
  const gloss = Number(value("--flag-gloss", ".18"));
  ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  ctx.lineCap = "round";
  const light = value("--flag-light", "#fff1e0"), dark = value("--flag-dark", "#1f0b3d");
  patch(0, 1, 0, 1, light, value("--room", "#34175f"));   // den mörka kanten hamnar till hälften utanför
  patch(0, 1, 0, 1, light);
  for (let i = 0; i < 16; i++) if ((i + (i >> 2)) % 2) patch((i % 4) / 4, (i % 4 + 1) / 4, (i >> 2) / 4, ((i >> 2) + 1) / 4, dark);
  for (let i = 0; i < STEPS; i++) shade(i, Math.cos(2 * Math.PI * (1.1 * (i + .5) / STEPS - phase)), gloss);
}

function flag(button) {
  const canvas = button.querySelector(".cloth");
  let frame = 0, visible = false, before = 0;
  let along = .15, wind = 0;   // hur långt vågen har kommit, och hur mycket det blåser

  function blow(now) {
    const time = Math.min(50, now - before);
    before = now;
    const goal = button.disabled || calm.matches ? 0 : 1;
    wind += (goal - wind) * Math.min(1, time / 400);   // vinden tar i och mojnar mjukt
    if (!goal && wind < .02) wind = 0;
    along = (along + wind * time / WAVE) % 1;
    draw(button, canvas, along);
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
  addEventListener("resize", wake);   // färgerna kan bytas när man vrider telefonen
}

document.querySelectorAll("button:has(> .cloth)").forEach(flag);
