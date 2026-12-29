// Discokulan i Skapa på startsidan, och i Nästa på namnsidan när man skapar ett rum. På liggande mobil är den hela knappen, se #name-done i style.css.
// Den ritas i en canvas, så att rutorna kan vandra runt som på en riktig kula: smalast vid kanterna och bredast i mitten.

import { $, calm } from "/ui.js";

const SIZE = 68, R = SIZE / 2;
const LAP = 16000;   // ett varv, i millisekunder
const COLORS = { a: "#6fd6ff", b: "#58c3ee", c: "#8fe0ff", d: "#b5ebff", y: "#ffb627", p: "#ff6f91", g: "#3ddc97" };
// En rad per varv runt kulan, uppifrån och ner. Hälften av rutorna syns i taget.
const ROWS = [
  "acbdapcabdagcbad",
  "cayadcpbacygabdc",
  "gbacdayabpcabgda",
  "abcadabcadbacdab",
  "ydabgcbapdacybac",
  "bcpadbgcaybdcpag",
  "dabcgabdcabpdcab",
];
const COLS = ROWS[0].length;

function draw(ctx, turn) {
  const { canvas } = ctx;
  ctx.setTransform(canvas.width / SIZE, 0, 0, canvas.height / SIZE, 0, 0);
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.save();
  ctx.beginPath();
  ctx.arc(R, R, R, 0, 2 * Math.PI);
  ctx.clip();
  ctx.strokeStyle = "#2f6f90";   // fogarna
  ctx.lineWidth = 1.1;
  // Var en punkt hamnar. Vinklarna är 0 mitt på kulan.
  const x = (down, across) => R + R * Math.cos(down) * Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, across)));
  ROWS.forEach((row, r) => {
    const top = (r / ROWS.length - .5) * Math.PI, bottom = top + Math.PI / ROWS.length;
    [...row].forEach((color, c) => {
      const left = ((c / COLS + turn) % 1 - .5) * 2 * Math.PI, right = left + 2 * Math.PI / COLS;
      if (right <= -Math.PI / 2 || left >= Math.PI / 2) return;   // på baksidan
      ctx.beginPath();
      ctx.moveTo(x(top, left), R + R * Math.sin(top));
      ctx.lineTo(x(top, right), R + R * Math.sin(top));
      ctx.lineTo(x(bottom, right), R + R * Math.sin(bottom));
      ctx.lineTo(x(bottom, left), R + R * Math.sin(bottom));
      ctx.closePath();
      ctx.fillStyle = COLORS[color];
      ctx.fill();
      ctx.stroke();
    });
  });
  // Glimten står still, för lampan gör det
  if (canvas.offsetLeft < 0) ctx.translate(13, 7);   // kulans kanter är kapade av knappen, så glimten sitter längre in
  ctx.fillStyle = "#fff1e0";
  ctx.fill(new Path2D("M20 8Q20 15 27 15Q20 15 20 22Q20 15 13 15Q20 15 20 8z"));
  ctx.restore();
}

function ball(canvas) {
  const ctx = canvas.getContext("2d");
  let frame = 0;
  const spin = (now) => {
    draw(ctx, calm.matches ? 0 : now % LAP / LAP);
    frame = calm.matches ? 0 : requestAnimationFrame(spin);
  };
  // Snurrar bara när kulan syns, så att den inte drar batteri i onödan
  new IntersectionObserver((entries) => {
    cancelAnimationFrame(frame);
    if (entries.at(-1).isIntersecting) spin(performance.now());
  }).observe(canvas);
}

ball($("name-ball"));
ball($("start-ball"));
