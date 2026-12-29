"use strict";

/* Happy New Year Studio
   Thousands of tiny letters swirl in a vortex, then settle into the greeting.
   Inspired by ASCII / particle-text creative coding: the picture is made of
   characters, lanterns rise, and the "code" that draws it runs at the bottom. */

const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");

const entryPanel = document.getElementById("entryPanel");
const nameForm = document.getElementById("nameForm");
const nameInput = document.getElementById("nameInput");
const controls = document.getElementById("controls");
const toast = document.getElementById("toast");
const codeBody = document.getElementById("codeBody");
const codeFn = document.getElementById("codeFn");
const codeLn = document.getElementById("codeLn");

const now = new Date();
const YEAR = now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
document.getElementById("yearLabel").textContent = String(YEAR);
document.title = `Happy New Year ${YEAR} Studio`;

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let W = 0, H = 0, stageH = 0, DPR = 1;
let mode = "entry"; // entry | reveal | done
let currentName = "";
let particles = [];
let revealStart = 0;
let pointer = { x: -9999, y: -9999 };
let stars = [];
let lanterns = [];
let bursts = [];
let lastBurst = 0;
let silhouette = [];

const GLYPHS = "HAPPYNEWYEAR0123456789*+.:·✦";
const GOLD = ["#fff3d6", "#ffe3a3", "#f2c14e", "#e8a91c", "#ffd97a"];
const ROSE = ["#ffe3ec", "#ffb7cd", "#ff8fab", "#ffd97a"];

/* ---------------- sizing ---------------- */

function codeBarHeight() {
  return window.innerWidth <= 560 ? 108 : 128;
}

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.6);
  W = window.innerWidth;
  H = window.innerHeight;
  stageH = H - codeBarHeight();
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  makeStars();
  makeLanterns();
  if ((mode === "reveal" || mode === "done") && currentName) {
    buildParticles(currentName, mode === "done");
  }
}

function makeStars() {
  const count = Math.round((W * stageH) / 9000);
  stars = Array.from({ length: count }, () => ({
    x: Math.random() * W,
    y: Math.random() * stageH,
    r: Math.random() * 1.3 + 0.3,
    phase: Math.random() * Math.PI * 2,
    speed: 0.4 + Math.random() * 1.2,
  }));
}

/* ---------------- lanterns ---------------- */

const lanternSprite = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d");
  const glow = g.createRadialGradient(48, 48, 2, 48, 48, 48);
  glow.addColorStop(0, "rgba(255,190,90,0.85)");
  glow.addColorStop(0.35, "rgba(255,140,40,0.35)");
  glow.addColorStop(1, "rgba(255,120,30,0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, 96, 96);
  // paper body
  const body = g.createLinearGradient(0, 30, 0, 66);
  body.addColorStop(0, "#ffd98a");
  body.addColorStop(0.5, "#ffab4a");
  body.addColorStop(1, "#e8761e");
  g.fillStyle = body;
  g.beginPath();
  g.roundRect(36, 30, 24, 36, 7);
  g.fill();
  g.fillStyle = "rgba(120,50,5,0.55)";
  g.fillRect(36, 30, 24, 3);
  g.fillRect(36, 63, 24, 3);
  return c;
})();

function makeLanterns() {
  const count = W < 560 ? 14 : 24;
  lanterns = Array.from({ length: count }, () => spawnLantern(true));
}

function spawnLantern(anywhere) {
  const size = 26 + Math.random() * 54;
  return {
    x: Math.random() * W,
    y: anywhere ? Math.random() * stageH : stageH + size,
    size,
    rise: 9 + Math.random() * 20, // px per second
    sway: Math.random() * Math.PI * 2,
    swaySpeed: 0.3 + Math.random() * 0.7,
    alpha: 0.35 + Math.random() * 0.6,
  };
}

function drawLanterns(t, dt) {
  for (let i = 0; i < lanterns.length; i++) {
    const l = lanterns[i];
    l.y -= (l.rise * dt) / 1000;
    l.sway += (l.swaySpeed * dt) / 1000;
    if (l.y < -l.size) lanterns[i] = spawnLantern(false);
    const x = l.x + Math.sin(l.sway) * 14;
    const flicker = 0.9 + 0.1 * Math.sin(t / 300 + l.sway * 3);
    ctx.globalAlpha = l.alpha * flicker;
    ctx.drawImage(lanternSprite, x - l.size / 2, l.y - l.size / 2, l.size, l.size);
  }
  ctx.globalAlpha = 1;
}

/* ---------------- background ---------------- */

function drawBackground(t) {
  const grad = ctx.createRadialGradient(W / 2, stageH * 0.42, 40, W / 2, stageH * 0.42, Math.max(W, stageH) * 0.85);
  grad.addColorStop(0, "#341a63");
  grad.addColorStop(0.45, "#190a33");
  grad.addColorStop(1, "#05020c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  for (const s of stars) {
    const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(s.phase + (t / 1000) * s.speed));
    ctx.globalAlpha = a;
    ctx.fillStyle = "#fff6dd";
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/* ---------------- entry vortex emblem ---------------- */

function drawVortex(t) {
  const cx = W / 2;
  const cy = stageH * 0.5;
  const R = Math.min(W, stageH) * 0.42;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let ring = 0; ring < 3; ring++) {
    const radius = R * (1 - ring * 0.24);
    const count = 90 - ring * 22;
    const dir = ring % 2 === 0 ? 1 : -1;
    const rot = dir * (t / (5200 + ring * 2600));
    ctx.font = `${ring === 0 ? 11 : 9}px "JetBrains Mono", monospace`;
    for (let i = 0; i < count; i++) {
      const a = rot + (i / count) * Math.PI * 2;
      const wobble = Math.sin(a * 3 + t / 900) * 6;
      const x = cx + Math.cos(a) * (radius + wobble);
      const y = cy + Math.sin(a) * (radius + wobble) * 0.92;
      const fade = 0.14 + 0.3 * (0.5 + 0.5 * Math.sin(a * 2 - t / 700));
      ctx.globalAlpha = fade;
      ctx.fillStyle = ring === 1 ? "#ffb7cd" : "#f2c14e";
      ctx.fillText(GLYPHS[(i * 7 + ring * 3) % GLYPHS.length], x, y);
    }
  }
  ctx.globalAlpha = 1;
}

/* ---------------- text -> particles ---------------- */

function fitFont(g, text, weight, family, size, maxWidth) {
  let s = Math.round(size);
  g.font = `${weight} ${s}px ${family}`;
  const w = g.measureText(text).width;
  if (w > maxWidth) {
    s = Math.floor(s * (maxWidth / w));
    g.font = `${weight} ${s}px ${family}`;
  }
  return s;
}

function sampleLine(g, text, cx, cy, palette, step, out, sizeScale = 1) {
  const w = g.measureText(text).width;
  const size = parseFloat(g.font.match(/([\d.]+)px/)[1]);
  const x0 = Math.max(0, Math.floor(cx - w / 2));
  const y0 = Math.max(0, Math.floor(cy - size * 0.75));
  const bw = Math.min(g.canvas.width - x0, Math.ceil(w) + 4);
  const bh = Math.min(g.canvas.height - y0, Math.ceil(size * 1.5));
  if (bw <= 0 || bh <= 0) return;
  const data = g.getImageData(x0, y0, bw, bh).data;
  for (let y = 0; y < bh; y += step) {
    for (let x = 0; x < bw; x += step) {
      if (data[(y * bw + x) * 4 + 3] > 128) {
        out.push({
          tx: x0 + x + (Math.random() - 0.5) * 1.6,
          ty: y0 + y + (Math.random() - 0.5) * 1.6,
          color: palette[(Math.random() * palette.length) | 0],
          sizeScale,
        });
      }
    }
  }
}

function buildParticles(name, settled) {
  const off = document.createElement("canvas");
  off.width = Math.max(2, Math.round(W));
  off.height = Math.max(2, Math.round(stageH));
  const g = off.getContext("2d", { willReadFrequently: true });
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#fff";

  const cx = W / 2;
  const maxW = W * (W < 560 ? 0.94 : 0.86);
  const base = Math.min(W, stageH);
  const step = 3;
  const points = [];
  silhouette = [];

  // Layout, top to bottom: year, HAPPY, NEW YEAR, ornament, name.
  const phone = W < 560;
  const yearSize = Math.max(17, base * (phone ? 0.058 : 0.052));
  const happySize = base * (phone ? 0.22 : 0.185);
  const nameSize = base * (phone ? 0.27 : 0.18);

  // On a phone the greeting spreads over the full portrait height,
  // like the vertical reel it came from.
  const cy = stageH * (phone ? 0.46 : 0.44);
  const spread = phone ? 1.42 : 1;
  const yYear = cy - happySize * 1.88 * spread;
  const yHappy = cy - happySize * 1.1 * spread;
  const yNewYear = cy - happySize * 0.02 * spread;
  const yOrnament = cy + happySize * 0.66 * spread;
  const yName = yOrnament + nameSize * (phone ? 1.0 : 0.82);

  const remember = (text, y, color) =>
    silhouette.push({ text, x: cx, y, font: g.font, color });

  g.clearRect(0, 0, off.width, off.height);
  fitFont(g, `✦ ${YEAR} ✦`, "600", '"JetBrains Mono", monospace', yearSize, maxW);
  remember(`✦ ${YEAR} ✦`, yYear, "#ffe3a3");
  for (const [dx, dy] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]])
    g.fillText(`✦ ${YEAR} ✦`, cx + dx, yYear + dy);
  sampleLine(g, `✦ ${YEAR} ✦`, cx, yYear, GOLD, 2, points, 1.05);

  g.clearRect(0, 0, off.width, off.height);
  fitFont(g, "HAPPY", "700", '"Cinzel", Georgia, serif', happySize, maxW);
  remember("HAPPY", yHappy, "#f2c14e");
  g.fillText("HAPPY", cx, yHappy);
  sampleLine(g, "HAPPY", cx, yHappy, GOLD, step, points);

  g.clearRect(0, 0, off.width, off.height);
  fitFont(g, "NEW YEAR", "700", '"Cinzel", Georgia, serif', happySize, maxW);
  remember("NEW YEAR", yNewYear, "#f2c14e");
  g.fillText("NEW YEAR", cx, yNewYear);
  sampleLine(g, "NEW YEAR", cx, yNewYear, GOLD, step, points);

  // Ornament: a line of tiny stars with a diamond in the middle.
  const ornW = Math.min(maxW * 0.52, 460);
  for (let x = cx - ornW / 2; x <= cx + ornW / 2; x += step * 1.7) {
    const d = Math.abs(x - cx);
    if (d < 16) continue;
    points.push({ tx: x, ty: yOrnament, color: "#f2c14e" });
  }
  points.push({ tx: cx, ty: yOrnament - 7, color: "#ffe3a3" });
  points.push({ tx: cx - 7, ty: yOrnament, color: "#ffe3a3" });
  points.push({ tx: cx + 7, ty: yOrnament, color: "#ffe3a3" });
  points.push({ tx: cx, ty: yOrnament + 7, color: "#ffe3a3" });
  points.push({ tx: cx, ty: yOrnament, color: "#fff3d6" });

  g.clearRect(0, 0, off.width, off.height);
  fitFont(g, name, "400", '"Great Vibes", "Segoe Script", cursive', nameSize, maxW);
  remember(name, yName, "#ff8fab");
  for (const [dx, dy] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]])
    g.fillText(name, cx + dx, yName + dy);
  sampleLine(g, name, cx, yName, ROSE, 2, points, 1.3);

  // Cap the particle count for smooth phones, keeping an even spread.
  const cap = W < 560 ? 7000 : 12000;
  let chosen = points;
  if (points.length > cap) {
    chosen = [];
    const stride = points.length / cap;
    for (let i = 0; i < cap; i++) chosen.push(points[Math.floor(i * stride)]);
  }

  const nameGlyphs = (name.replace(/\s+/g, "") + GLYPHS).toUpperCase();
  particles = chosen.map((p, i) => {
    // Start on a wide spiral so the greeting visibly swirls together.
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.max(W, stageH) * (0.35 + Math.random() * 0.55);
    return {
      ...p,
      sx: cx + Math.cos(angle) * radius,
      sy: stageH / 2 + Math.sin(angle) * radius * 0.8,
      angle,
      glyph: nameGlyphs[(Math.random() * nameGlyphs.length) | 0],
      size: [7, 8.5, 10][(Math.random() * 3) | 0] * (p.sizeScale || 1),
      delay: reduceMotion ? 0 : Math.random() * 900 + (i % 7) * 60,
      dur: reduceMotion ? 60 : 2100 + Math.random() * 900,
      phase: Math.random() * Math.PI * 2,
      x: settled ? p.tx : cx + Math.cos(angle) * radius,
      y: settled ? p.ty : stageH / 2 + Math.sin(angle) * radius * 0.8,
    };
  });
}

function easeOutCubic(k) { return 1 - Math.pow(1 - k, 3); }

/* Pre-rendered glyph sprites: drawing 10k tiny letters stays smooth. */
const spriteCache = new Map();
function glyphSprite(glyph, color, size) {
  const key = glyph + "|" + color + "|" + size;
  let sprite = spriteCache.get(key);
  if (!sprite) {
    sprite = document.createElement("canvas");
    sprite.width = sprite.height = 40;
    const g = sprite.getContext("2d");
    g.font = `${size * 2}px "JetBrains Mono", monospace`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = color;
    g.fillText(glyph, 20, 21);
    spriteCache.set(key, sprite);
  }
  return sprite;
}

function drawParticles(t) {
  const elapsed = t - revealStart;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let allSettled = true;

  // A faint golden silhouette fades in under the letters as they land,
  // so the greeting glows like the lantern-lit scene it came from.
  const glowK = Math.min(1, Math.max(0, elapsed / 3200));
  if (glowK > 0) {
    ctx.save();
    ctx.globalAlpha = 0.13 * glowK;
    ctx.shadowColor = "rgba(242,193,78,0.9)";
    ctx.shadowBlur = 20;
    for (const line of silhouette) {
      ctx.font = line.font;
      ctx.fillStyle = line.color;
      ctx.fillText(line.text, line.x, line.y);
    }
    ctx.restore();
  }

  for (const p of particles) {
    const k = Math.min(1, Math.max(0, (elapsed - p.delay) / p.dur));
    if (k < 1) allSettled = false;
    const e = easeOutCubic(k);

    // Spiral swirl that dies away as the letter lands.
    const swirl = (1 - e) * 130;
    const sa = p.angle + e * 4.2;
    let x = p.sx + (p.tx - p.sx) * e + Math.cos(sa) * swirl * (1 - e);
    let y = p.sy + (p.ty - p.sy) * e + Math.sin(sa) * swirl * (1 - e);

    if (k >= 1) {
      // Gentle breathing + shimmer once settled.
      x += Math.sin(t / 1400 + p.phase) * 1.1;
      y += Math.cos(t / 1700 + p.phase) * 1.1;
      // Pointer pushes letters aside, they spring back.
      const dx = x - pointer.x;
      const dy = y - pointer.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 8100 && d2 > 0.01) {
        const d = Math.sqrt(d2);
        const push = ((90 - d) / 90) * 26;
        x += (dx / d) * push;
        y += (dy / d) * push;
      }
    }

    p.x = x; p.y = y;
    const twinkle = 0.72 + 0.28 * Math.sin(t / 420 + p.phase * 3);
    ctx.globalAlpha = (0.25 + 0.75 * e) * twinkle;
    ctx.drawImage(glyphSprite(p.glyph, p.color, p.size), x - 10, y - 10, 20, 20);
  }
  ctx.globalAlpha = 1;

  if (allSettled && mode === "reveal") {
    mode = "done";
    controls.hidden = false;
    requestAnimationFrame(() => controls.classList.add("show"));
    setCodeStep(5);
    burst(W * 0.24, stageH * 0.3);
    burst(W * 0.76, stageH * 0.26);
  }
}

/* ---------------- fireworks ---------------- */

function burst(x, y) {
  const colors = ["#f2c14e", "#ffe3a3", "#ff8fab", "#b8a7ff", "#ffffff"];
  const sparks = [];
  const n = 46;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
    const v = 60 + Math.random() * 170;
    sparks.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 1,
      decay: 0.55 + Math.random() * 0.5,
      color: colors[(Math.random() * colors.length) | 0],
      glyph: GLYPHS[(Math.random() * GLYPHS.length) | 0],
    });
  }
  bursts.push(sparks);
}

function drawBursts(dt) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '10px "JetBrains Mono", monospace';
  bursts = bursts.filter((sparks) => sparks.some((s) => s.life > 0));
  for (const sparks of bursts) {
    for (const s of sparks) {
      if (s.life <= 0) continue;
      s.life -= (s.decay * dt) / 1000;
      s.vy += (90 * dt) / 1000;
      s.x += (s.vx * dt) / 1000;
      s.y += (s.vy * dt) / 1000;
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.fillStyle = s.color;
      ctx.fillText(s.glyph, s.x, s.y);
    }
  }
  ctx.globalAlpha = 1;
}

/* ---------------- code strip ---------------- */

const CODE_LINES = [
  { html: '<span class="kw">void</span> <span class="fn">render</span>(){', fn: "render()" },
  { html: '  <span class="fn">swirl</span>(letters, <span class="num">360</span>);', fn: "swirl()" },
  { html: '  <span class="fn">name</span>(you);', fn: "name()" },
  { html: '  <span class="fn">lantern</span>(<span class="num">24</span>);', fn: "lantern()" },
  { html: '  <span class="fn">spark</span>(gold);', fn: "spark()" },
  { html: '  <span class="fn">wish</span>(<span class="num">' + YEAR + '</span>);', fn: "wish()" },
  { html: "}", fn: "render()" },
];
const CODE_START = 101;
let codeStep = 2;

function renderCode() {
  codeBody.innerHTML = CODE_LINES.map((line, i) =>
    `<span class="row${i === codeStep ? " active" : ""}"><span class="ln">${CODE_START + i}</span>${line.html}</span>`
  ).join("");
  codeFn.textContent = CODE_LINES[codeStep].fn;
  codeLn.textContent = `Ln ${CODE_START + codeStep}`;
}

function setCodeStep(i) {
  codeStep = i;
  renderCode();
}

/* ---------------- flow ---------------- */

let toastTimer = 0;
function showToast(text) {
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}

async function reveal(name) {
  currentName = name.trim().slice(0, 24);
  if (!currentName) return;
  entryPanel.classList.add("gone");
  controls.classList.remove("show");
  controls.hidden = true;
  mode = "reveal";
  setCodeStep(1);

  // Wait briefly for the display fonts so the sampled letters keep their shape.
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('700 80px Cinzel'),
        document.fonts.load('80px "Great Vibes"'),
      ]),
      new Promise((r) => setTimeout(r, 900)),
    ]);
  } catch (_) { /* fall back to Georgia / cursive */ }

  buildParticles(currentName, false);
  revealStart = performance.now();

  const steps = [1, 2, 3, 4];
  steps.forEach((s, i) => setTimeout(() => { if (mode === "reveal") setCodeStep(s); }, 500 + i * 750));
}

function backToEntry() {
  mode = "entry";
  particles = [];
  controls.classList.remove("show");
  controls.hidden = true;
  entryPanel.classList.remove("gone");
  setCodeStep(2);
  const url = new URL(window.location.href);
  url.searchParams.delete("name");
  history.replaceState(null, "", url);
  nameInput.focus();
}

nameForm.addEventListener("submit", (ev) => {
  ev.preventDefault();
  const name = nameInput.value.trim();
  if (!name) return;
  const url = new URL(window.location.href);
  url.searchParams.set("name", name);
  history.replaceState(null, "", url);
  reveal(name);
});

document.getElementById("replayBtn").addEventListener("click", () => reveal(currentName));
document.getElementById("changeBtn").addEventListener("click", backToEntry);

document.getElementById("copyBtn").addEventListener("click", async () => {
  const url = new URL(window.location.href);
  url.searchParams.set("name", currentName);
  try {
    await navigator.clipboard.writeText(url.toString());
    showToast("Share link copied ✦");
  } catch (_) {
    showToast(url.toString());
  }
});

document.getElementById("saveBtn").addEventListener("click", () => {
  // One clean frame: background, lanterns and letters, no page chrome.
  const t = performance.now();
  drawBackground(t);
  drawLanterns(t, 0);
  drawParticles(t);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `happy-new-year-${YEAR}-${currentName.replace(/[^\p{L}\p{N}]+/gu, "-")}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    showToast("Picture saved ✦");
  }, "image/png");
});

canvas.addEventListener("pointermove", (ev) => {
  pointer.x = ev.clientX;
  pointer.y = ev.clientY;
});
canvas.addEventListener("pointerleave", () => { pointer.x = -9999; pointer.y = -9999; });
canvas.addEventListener("pointerdown", (ev) => {
  if (mode === "done") burst(ev.clientX, ev.clientY);
});

/* ---------------- main loop ---------------- */

let lastT = performance.now();
function frame(t) {
  const dt = Math.min(50, t - lastT);
  lastT = t;
  drawBackground(t);
  if (mode === "entry") drawVortex(t);
  drawLanterns(t, dt);
  if (mode === "reveal" || mode === "done") drawParticles(t);
  drawBursts(dt);

  if (mode === "done" && t - lastBurst > 4200 && !reduceMotion) {
    lastBurst = t;
    burst(W * (0.15 + Math.random() * 0.7), stageH * (0.14 + Math.random() * 0.3));
  }
  requestAnimationFrame(frame);
}

window.addEventListener("resize", resize);
resize();
renderCode();
requestAnimationFrame(frame);

// Shared link: ?name=... plays the greeting straight away.
const sharedName = new URLSearchParams(window.location.search).get("name");
if (sharedName && sharedName.trim()) {
  nameInput.value = sharedName.trim().slice(0, 24);
  setTimeout(() => reveal(sharedName), 450);
} else {
  nameInput.focus({ preventScroll: true });
}
