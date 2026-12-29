"use strict";

/* Black screen, one question. After the name: fireworks rise and burst,
   then the greeting builds from below, made entirely of tiny code letters. */

const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");

const entryPanel = document.getElementById("entryPanel");
const nameForm = document.getElementById("nameForm");
const nameInput = document.getElementById("nameInput");
const controls = document.getElementById("controls");
const toast = document.getElementById("toast");
const fallbackPanel = document.getElementById("fallbackPanel");
const fallbackName = document.getElementById("fallbackName");

const now = new Date();
const YEAR = now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
document.getElementById("fallbackYear").textContent = `✦ ${YEAR} ✦`;

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let W = 0, H = 0, stageH = 0, DPR = 1;
let mode = "entry"; // entry | celebration | reveal | done
let currentName = "";
let particles = [];
let revealStart = 0;
let pointer = { x: -9999, y: -9999 };
let stars = [];
let lanterns = [];
let bursts = [];
let lastBurst = 0;
let rockets = [];
let celebrationStart = 0;
let lastLaunch = 0;
let pendingFallback = false;

const GLYPHS = "HAPPYNEWYEAR0123456789*+.:·✦";
const GOLD = ["#fff3d6", "#ffe3a3", "#f2c14e", "#e8a91c", "#ffd97a"];
const ROSE = ["#ffe3ec", "#ffb7cd", "#ff8fab", "#ffd97a"];

/* ---------------- sizing ---------------- */

function resize() {
  DPR = window.innerWidth < 560 ? 0.85 : Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  stageH = H;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  makeStars();
  makeLanterns();
  if ((mode === "celebration" || mode === "reveal" || mode === "done") && currentName && !pendingFallback) {
    buildParticles(currentName, mode === "done");
    if (mode === "done") buildSettledCache();
  }
}

function makeStars() {
  const count = Math.round((W * stageH) / 26000);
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
  g.moveTo(43, 30);
  g.lineTo(53, 30); g.quadraticCurveTo(60, 30, 60, 37);
  g.lineTo(60, 59); g.quadraticCurveTo(60, 66, 53, 66);
  g.lineTo(43, 66); g.quadraticCurveTo(36, 66, 36, 59);
  g.lineTo(36, 37); g.quadraticCurveTo(36, 30, 43, 30);
  g.fill();
  g.fillStyle = "rgba(120,50,5,0.55)";
  g.fillRect(36, 30, 24, 3);
  g.fillRect(36, 63, 24, 3);
  return c;
})();

function makeLanterns() {
  const count = W < 560 ? 9 : 18;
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

function drawBackground(t, forSave = false) {
  ctx.clearRect(0, 0, W, H);
  if (forSave) {
    const grad = ctx.createRadialGradient(W / 2, stageH * 0.42, 40, W / 2, stageH * 0.42, Math.max(W, stageH) * 0.85);
    grad.addColorStop(0, "#341a63");
    grad.addColorStop(0.45, "#190a33");
    grad.addColorStop(1, "#05020c");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }
  if ((mode === "entry" || mode === "reveal") && !forSave) return;
  ctx.fillStyle = "#fff6dd";

  for (const s of stars) {
    const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(s.phase + (t / 1000) * s.speed));
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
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

let layers = [];
let sparkles = [];
let settledCanvas = null;
let settledY = 0;
let atlas = null;
const CELL = 20;

function buildParticles(name, settled) {
  // Like the video: every tiny letter is individual. Thousands of them
  // fly in and land in their place, line by line in sequence:
  // HAPPY -> NEW YEAR -> name -> year. One shared letter atlas keeps
  // the drawing cheap enough for 60fps.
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
  const phone = W < 560;
  const yearSize = Math.max(17, base * (phone ? 0.058 : 0.052));
  const happySize = base * (phone ? 0.22 : 0.185);
  const nameSize = base * (phone ? 0.27 : 0.18);
  const cy = stageH * (phone ? 0.47 : 0.44);
  const spread = phone ? 1.55 : 1;
  const yYear = cy - happySize * 1.88 * spread;
  const yHappy = cy - happySize * 1.1 * spread;
  const yNewYear = cy - happySize * 0.02 * spread;
  const yOrnament = cy + happySize * 0.66 * spread;
  const yName = yOrnament + nameSize * (phone ? 1.0 : 0.82);

  // Letter atlas: every glyph x every colour, pre-drawn once.
  const glyphs = [...new Set((name.replace(/\s+/g, "") + GLYPHS).toUpperCase())];
  const colors = [...new Set([...GOLD, ...ROSE])];
  atlas = document.createElement("canvas");
  atlas.width = glyphs.length * CELL;
  atlas.height = colors.length * CELL;
  const ag = atlas.getContext("2d");
  ag.textAlign = "center";
  ag.textBaseline = "middle";
  ag.font = `700 11px "JetBrains Mono", monospace`;
  glyphs.forEach((ch, i) => {
    colors.forEach((col, j) => {
      ag.fillStyle = col;
      ag.fillText(ch, i * CELL + CELL / 2, j * CELL + CELL / 2 + 0.5);
    });
  });
  const colorRow = new Map(colors.map((c, j) => [c, j * CELL]));

  function sample(text, y, weight, family, size, palette, step, thick) {
    g.clearRect(0, 0, off.width, off.height);
    fitFont(g, text, weight, family, size, maxW);
    const offsets = thick
      ? [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]
      : [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]];
    for (const [dx, dy] of offsets) g.fillText(text, cx + dx, y + dy);
    const pts = [];
    sampleLine(g, text, cx, y, palette, step, pts);
    return pts;
  }

  function capLine(pts, cap) {
    if (pts.length <= cap) return pts;
    const out = [];
    const stride = pts.length / cap;
    for (let i = 0; i < cap; i++) out.push(pts[Math.floor(i * stride)]);
    return out;
  }

  const step = phone ? 4 : 3;
  const lines = [
    { pts: capLine(sample("HAPPY", yHappy, "700", '"Cinzel", Georgia, serif', happySize, GOLD, step, false), phone ? 300 : 1400), delay: 0 },
    { pts: capLine(sample("NEW YEAR", yNewYear, "700", '"Cinzel", Georgia, serif', happySize, GOLD, step, false), phone ? 330 : 1600), delay: 1050 },
    { pts: capLine(sample(name, yName, "400", '"Great Vibes", "Segoe Script", cursive', nameSize, ROSE, phone ? 3 : 2, true), phone ? 420 : 1800), delay: 2100 },
    { pts: capLine(sample(`✦ ${YEAR} ✦`, yYear, "600", '"JetBrains Mono", monospace', yearSize, GOLD, 2, false), phone ? 100 : 400), delay: 3150 },
  ];

  const ornPts = [];
  const ornW = Math.min(maxW * 0.52, 460);
  for (let x = cx - ornW / 2; x <= cx + ornW / 2; x += 8) {
    if (Math.abs(x - cx) < 16) continue;
    ornPts.push({ tx: x, ty: yOrnament, color: "#f2c14e" });
  }
  ornPts.push({ tx: cx, ty: yOrnament, color: "#fff3d6" });
  lines.push({ pts: ornPts, delay: 3150 });

  particles = [];
  for (const line of lines) {
    for (const q of line.pts) {
      // Letters stream in from below and the sides, swirling to their place.
      const fromBelow = Math.random() < 0.72;
      particles.push({
        tx: q.tx,
        ty: q.ty,
        sx: fromBelow
          ? q.tx + (Math.random() - 0.5) * W * 0.85
          : (Math.random() < 0.5 ? -30 - Math.random() * 60 : W + 30 + Math.random() * 60),
        sy: fromBelow
          ? stageH + 20 + Math.random() * 220
          : Math.random() * stageH,
        ax: ((Math.random() * glyphs.length) | 0) * CELL,
        ay: colorRow.get(q.color) || 0,
        delay: reduceMotion ? 0 : line.delay + (q.tx / W) * 320 + Math.random() * 170,
        dur: reduceMotion ? 60 : 820 + Math.random() * 340,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }
  layers = [];
  sparkles = [];
  settledCanvas = null;
  if (settled) buildSettledCache();
}

function easeOutCubic(k) { return 1 - Math.pow(1 - k, 3); }

/* Pre-rendered glyph sprites for fireworks. */
const spriteCache = new Map();
function glyphSprite(glyph, color, size) {
  const key = glyph + "|" + color + "|" + size;
  let sprite = spriteCache.get(key);
  if (!sprite) {
    sprite = document.createElement("canvas");
    sprite.width = sprite.height = 20;
    const g = sprite.getContext("2d");
    g.font = `${Math.max(6, size * 0.9)}px "JetBrains Mono", monospace`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = color;
    g.fillText(glyph, 10, 10.5);
    spriteCache.set(key, sprite);
  }
  return sprite;
}

function buildSettledCache() {
  if (!particles.length || !atlas) return;
  let minY = Infinity, maxY = -Infinity;
  for (const p of particles) {
    if (p.ty < minY) minY = p.ty;
    if (p.ty > maxY) maxY = p.ty;
  }
  settledY = Math.max(0, Math.floor(minY - 16));
  const h = Math.min(stageH - settledY, Math.ceil(maxY - settledY + 32));
  settledCanvas = document.createElement("canvas");
  settledCanvas.width = Math.max(2, Math.round(W));
  settledCanvas.height = Math.max(2, h);
  const g = settledCanvas.getContext("2d");
  for (const p of particles) {
    g.drawImage(atlas, p.ax, p.ay, CELL, CELL, p.tx - 10, p.ty - settledY - 10, CELL, CELL);
  }
}

function drawParticles(t) {
  if (mode === "done") {
    if (!settledCanvas) buildSettledCache();
    if (settledCanvas) ctx.drawImage(settledCanvas, 0, settledY);
    return;
  }
  const elapsed = t - revealStart;
  let allSettled = true;
  let lastAlpha = -1;

  for (const p of particles) {
    const k = (elapsed - p.delay) / p.dur;
    if (k <= 0) { allSettled = false; continue; }
    if (k < 1) allSettled = false;
    const e = k >= 1 ? 1 : easeOutCubic(k);
    const swirl = (1 - e) * 34;
    const x = p.sx + (p.tx - p.sx) * e + Math.cos(p.phase + e * 3.2) * swirl;
    const y = p.sy + (p.ty - p.sy) * e + Math.sin(p.phase + e * 3.2) * swirl;
    if (y > stageH + 16 || y < -16 || x < -16 || x > W + 16) continue;
    const alpha = Math.round((0.35 + 0.65 * e) * 10) / 10;
    if (alpha !== lastAlpha) {
      ctx.globalAlpha = alpha;
      lastAlpha = alpha;
    }
    ctx.drawImage(atlas, p.ax, p.ay, CELL, CELL, x - 10, y - 10, CELL, CELL);
  }
  ctx.globalAlpha = 1;

  if (allSettled && mode === "reveal") {
    mode = "done";
    buildSettledCache();
    controls.hidden = false;
    requestAnimationFrame(() => controls.classList.add("show"));
    burst(W * 0.24, stageH * 0.3);
    burst(W * 0.76, stageH * 0.26);
  }
}

/* ---------------- fireworks ---------------- */

function launchRocket() {
  rockets.push({
    x: W * (0.12 + Math.random() * 0.76),
    y: stageH + 10,
    vy: -(stageH * (0.75 + Math.random() * 0.35)),
    targetY: stageH * (0.12 + Math.random() * 0.38),
    hue: ["#f2c14e", "#ff8fab", "#8ecbff", "#b8a7ff", "#ffffff"][(Math.random() * 5) | 0],
  });
}

function drawRockets(dt) {
  rockets = rockets.filter((r) => r.y > r.targetY);
  for (const r of rockets) {
    r.y += (r.vy * dt) / 1000;
    r.vy += (stageH * 0.55 * dt) / 1000;
    if (r.y <= r.targetY || r.vy >= -40) {
      burst(r.x, Math.max(40, r.y), r.hue);
      r.y = -9999;
      continue;
    }
    ctx.fillStyle = r.hue;
    ctx.globalAlpha = 0.95;
    ctx.fillRect(r.x - 1.5, r.y - 3, 3, 6);
    ctx.globalAlpha = 0.4;
    ctx.fillRect(r.x - 1, r.y + 8, 2, 8);
    ctx.globalAlpha = 0.18;
    ctx.fillRect(r.x - 1, r.y + 20, 2, 10);
  }
  ctx.globalAlpha = 1;
}

function burst(x, y, mainColor) {
  const colors = mainColor
    ? [mainColor, mainColor, "#ffe3a3", "#ffffff"]
    : ["#f2c14e", "#ffe3a3", "#ff8fab", "#b8a7ff", "#ffffff"];
  const sparks = [];
  const n = 72;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
    const v = 70 + Math.random() * 240;
    sparks.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 1,
      decay: 0.42 + Math.random() * 0.4,
      sprite: glyphSprite(
        GLYPHS[(Math.random() * GLYPHS.length) | 0],
        colors[(Math.random() * colors.length) | 0],
        8
      ),
    });
  }
  bursts.push(sparks);
}

function drawBursts(dt) {
  bursts = bursts.filter((sparks) => sparks.some((s) => s.life > 0));
  for (const sparks of bursts) {
    for (const s of sparks) {
      if (s.life <= 0) continue;
      s.life -= (s.decay * dt) / 1000;
      s.vy += (90 * dt) / 1000;
      s.x += (s.vx * dt) / 1000;
      s.y += (s.vy * dt) / 1000;
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.drawImage(s.sprite, s.x - 10, s.y - 10);
    }
  }
  ctx.globalAlpha = 1;
}

/* ---------------- flow ---------------- */

let toastTimer = 0;
function showToast(text) {
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function showFallback() {
  // Plain golden greeting, shown if canvas letters cannot run on this
  // browser (blocked canvas readback, lost GPU context, old engine...).
  fallbackName.textContent = currentName;
  fallbackPanel.hidden = false;
  entryPanel.classList.add("gone");
  mode = "done";
  controls.hidden = false;
  requestAnimationFrame(() => controls.classList.add("show"));
}

async function reveal(name) {
  currentName = name.trim().slice(0, 24);
  if (!currentName) return;
  fallbackPanel.hidden = true;
  controls.classList.remove("show");
  controls.hidden = true;

  // Wait briefly for the display fonts so the sampled letters keep their shape.
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('700 80px Cinzel'),
        document.fonts.load('80px "Great Vibes"'),
      ]),
      new Promise((r) => setTimeout(r, 700)),
    ]);
  } catch (_) { /* fall back to Georgia / cursive */ }

  pendingFallback = false;
  try {
    buildParticles(currentName, false);
    if (particles.length < 80) throw new Error("no letters sampled");
  } catch (_) {
    pendingFallback = true;
  }
  entryPanel.classList.add("gone");
  document.body.classList.add("night");
  rockets = [];
  bursts = [];
  mode = "celebration";
  celebrationStart = performance.now();
  lastLaunch = 0;
  launchRocket();
  launchRocket();
  launchRocket();
  launchRocket();
}

function backToEntry() {
  mode = "entry";
  particles = [];
  layers = [];
  settledCanvas = null;
  rockets = [];
  bursts = [];
  pendingFallback = false;
  document.body.classList.remove("night");
  fallbackPanel.hidden = true;
  controls.classList.remove("show");
  controls.hidden = true;
  entryPanel.classList.remove("gone");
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
  drawBackground(t, true);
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
let frameFailed = false;
let lastDrawT = 0;
function frame(t) {
  // Once settled, 30fps is plenty for lanterns and saves the battery.
  if (mode === "done" && t - lastDrawT < 33) {
    requestAnimationFrame(frame);
    return;
  }
  lastDrawT = t;
  const dt = Math.min(50, t - lastT);
  lastT = t;
  try {
    drawBackground(t);
    if (mode !== "entry") {
      if (mode !== "reveal") drawLanterns(t, dt);
      drawRockets(dt);
      if (mode !== "reveal") drawBursts(dt);
    }
    if (mode === "celebration") {
      if (t - lastLaunch > 240) {
        lastLaunch = t;
        launchRocket();
        if (Math.random() < 0.5) launchRocket();
      }
      if (t - celebrationStart > (reduceMotion ? 300 : 2400)) {
        if (pendingFallback) {
          showFallback();
        } else {
          // Fireworks finish, then the words build clean at 60fps.
          rockets = [];
          bursts = [];
          mode = "reveal";
          revealStart = t;
        }
      }
    }
    if ((mode === "reveal" || mode === "done") && fallbackPanel.hidden) drawParticles(t);
    if (mode === "done" && fallbackPanel.hidden && t - lastBurst > 3800 && !reduceMotion) {
      lastBurst = t;
      launchRocket();
    }
  } catch (_) {
    if (!frameFailed) {
      frameFailed = true;
      if (currentName) showFallback();
    }
  }
  requestAnimationFrame(frame);
}

canvas.addEventListener("contextlost", (ev) => {
  ev.preventDefault();
  if (currentName) showFallback();
});
canvas.addEventListener("contextrestored", () => {
  resize();
  if (currentName && fallbackPanel.hidden) buildParticles(currentName, true);
});

window.addEventListener("resize", resize);
resize();
requestAnimationFrame(frame);

// Shared link: ?name=... plays the greeting straight away.
const sharedName = new URLSearchParams(window.location.search).get("name");
if (sharedName && sharedName.trim()) {
  nameInput.value = sharedName.trim().slice(0, 24);
  setTimeout(() => reveal(sharedName), 450);
} else {
  nameInput.focus({ preventScroll: true });
}
