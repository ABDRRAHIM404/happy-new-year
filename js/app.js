"use strict";
/* Cinematic Personalized Happy New Year Experience
   Generative typography: thousands of glowing code characters converge
   through 3D space into HAPPY NEW YEAR and the visitor's name. */

const entry = document.getElementById("entry");
const input = document.getElementById("nameInput");
const revealBtn = document.getElementById("revealBtn");
const controls = document.getElementById("controls");
const fallback = document.getElementById("fallback");
const fallbackName = document.getElementById("fallbackName");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const phone = () => window.innerWidth < 640;

let renderer, scene, camera, clock;
let textPoints = null, textUniforms = null;
let fwPoints, fwGeo, fwData;
let rockets = [], sparks = [];
let mode = "entry";           // entry | fireworks | greeting | name | final
let revealStart = 0, lastLaunch = 0, finalWaveDone = false;
let currentName = "";
let ambient = null;

const PALETTE = [0xffd34d, 0x2ee6a8, 0x22d3ee, 0xff2e88, 0xff7ab8, 0xa855f7];
const PINK = ["#ffffff", "#ffd6ea", "#ff7ab8", "#ff2e88", "#e879f9"];
const EMERALD = ["#ffffff", "#ccfff2", "#34f5c5", "#2ee6a8", "#22d3ee"];
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/{}[]()=+-*#$%&@!?;:.";

/* ---------- glyph atlas (one texture, every character) ---------- */
function makeAtlas() {
  const cols = 8, cell = 64;
  const rows = Math.ceil(GLYPHS.length / cols);
  const c = document.createElement("canvas");
  c.width = cols * cell; c.height = rows * cell;
  const g = c.getContext("2d");
  g.font = '700 44px "JetBrains Mono", monospace';
  g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff";
  for (let i = 0; i < GLYPHS.length; i++) {
    g.fillText(GLYPHS[i], (i % cols) * cell + cell / 2, ((i / cols) | 0) * cell + cell / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(c);
  return { tex, cols, rows };
}
let atlas = null;

function dotTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.7)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/* ---------- sample a word into target points ---------- */
function sampleWord(text, fontFamily, weight, worldWidth, centerY, colors, maxPoints) {
  const W = 1500, H = 380;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true });
  let size = 300;
  const setFont = () => { g.font = `${weight} ${size}px ${fontFamily}`; };
  setFont();
  while (g.measureText(text).width > W - 60 && size > 30) { size -= 8; setFont(); }
  g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff";
  g.fillText(text, W / 2, H / 2);
  // thicken thin script strokes
  g.fillText(text, W / 2 + 2, H / 2);
  g.fillText(text, W / 2 - 2, H / 2);
  const img = g.getImageData(0, 0, W, H).data;
  const scale = worldWidth / W;
  const pts = [];
  const step = phone() ? 5 : 4;
  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      if (img[(y * W + x) * 4 + 3] > 120) {
        pts.push({
          x: (x - W / 2) * scale,
          y: centerY + (H / 2 - y) * scale,
          color: colors[(Math.random() * colors.length) | 0],
        });
      }
    }
  }
  // cap, evenly
  if (pts.length > maxPoints) {
    const out = [], stride = pts.length / maxPoints;
    for (let i = 0; i < maxPoints; i++) out.push(pts[(i * stride) | 0]);
    return out;
  }
  return pts;
}

/* ---------- build the typography particle system ---------- */
function buildTypography(name) {
  if (textPoints) { scene.remove(textPoints); textPoints.geometry.dispose(); }
  const dist = camera.position.z;
  const visH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
  const visW = visH * camera.aspect;
  const width = Math.min(118, visW * 0.94);
  const cap = phone() ? 2600 : 5200;
  const lines = [
    { pts: sampleWord("HAPPY", '"Cinzel", Georgia, serif', "700", width * 0.82, 24, PINK, cap), delay: 0 },
    { pts: sampleWord("NEW YEAR", '"Cinzel", Georgia, serif', "700", width, 5, PINK, cap), delay: 0.35 },
    { pts: sampleWord(name, '"Great Vibes", "Segoe Script", cursive', "400", width * 0.92, -19, EMERALD, cap), delay: 2.7 },
  ];
  const total = lines.reduce((n, l) => n + l.pts.length, 0);
  if (total < 200) throw new Error("sampling failed");

  const start = new Float32Array(total * 3);
  const target = new Float32Array(total * 3);
  const color = new Float32Array(total * 3);
  const glyph = new Float32Array(total);
  const delay = new Float32Array(total);
  const dur = new Float32Array(total);
  const size = new Float32Array(total);
  const seed = new Float32Array(total);
  const col = new THREE.Color();
  let i = 0;
  for (const line of lines) {
    for (const p of line.pts) {
      // start scattered through 3D space around the word
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 46 + Math.random() * 55;
      start[i * 3] = p.x + r * Math.sin(phi) * Math.cos(theta);
      start[i * 3 + 1] = p.y + r * Math.sin(phi) * Math.sin(theta) * 0.7;
      start[i * 3 + 2] = -18 + r * Math.cos(phi) * 0.55;
      target[i * 3] = p.x;
      target[i * 3 + 1] = p.y;
      target[i * 3 + 2] = (Math.random() - 0.5) * 3.2; // depth
      col.set(p.color);
      color[i * 3] = col.r; color[i * 3 + 1] = col.g; color[i * 3 + 2] = col.b;
      glyph[i] = (Math.random() * GLYPHS.length) | 0;
      delay[i] = reduceMotion ? 0 : line.delay + Math.random() * 1.15;
      dur[i] = reduceMotion ? 0.3 : 2.1 + Math.random() * 0.9;
      size[i] = phone() ? 12 + Math.random() * 7 : 17 + Math.random() * 10;
      seed[i] = Math.random() * 100;
      i++;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(target, 3));
  geo.setAttribute("aStart", new THREE.BufferAttribute(start, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(color, 3));
  geo.setAttribute("aGlyph", new THREE.BufferAttribute(glyph, 1));
  geo.setAttribute("aDelay", new THREE.BufferAttribute(delay, 1));
  geo.setAttribute("aDur", new THREE.BufferAttribute(dur, 1));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));

  textUniforms = {
    uTime: { value: -10 },
    uAtlas: { value: atlas.tex },
    uCols: { value: atlas.cols },
    uRows: { value: atlas.rows },
    uPixelRatio: { value: renderer.getPixelRatio() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: textUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aStart;
      attribute vec3 aColor;
      attribute float aGlyph, aDelay, aDur, aSize, aSeed;
      uniform float uTime, uPixelRatio;
      varying vec3 vColor;
      varying float vGlyph, vAlpha;
      float easeOutCubic(float k){ return 1.0 - pow(1.0 - k, 3.0); }
      void main(){
        float k = clamp((uTime - aDelay) / aDur, 0.0, 1.0);
        float e = easeOutCubic(k);
        vec3 pos = mix(aStart, position, e);
        // spiral through space while converging
        float sw = (1.0 - e) * 7.0;
        pos.x += cos(aSeed + e * 5.0) * sw;
        pos.y += sin(aSeed + e * 5.0) * sw;
        // gentle shimmer once formed
        pos.x += sin(uTime * 1.25 + aSeed) * 0.14 * e;
        pos.y += cos(uTime * 1.05 + aSeed * 1.7) * 0.14 * e;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPixelRatio * (64.0 / -mv.z);
        vColor = aColor;
        vGlyph = aGlyph;
        vAlpha = smoothstep(0.0, 0.12, k) * (0.72 + 0.28 * sin(uTime * 2.0 + aSeed * 3.0));
      }`,
    fragmentShader: `
      uniform sampler2D uAtlas;
      uniform float uCols, uRows;
      varying vec3 vColor;
      varying float vGlyph, vAlpha;
      void main(){
        float col = mod(vGlyph, uCols);
        float row = floor(vGlyph / uCols);
        vec2 uv = vec2((col + gl_PointCoord.x) / uCols,
                       1.0 - (row + gl_PointCoord.y) / uRows);
        float a = texture2D(uAtlas, uv).a;
        if (a < 0.04) discard;
        gl_FragColor = vec4(vColor, a * vAlpha);
      }`,
  });
  textPoints = new THREE.Points(geo, mat);
  textPoints.frustumCulled = false;
  scene.add(textPoints);
  return total;
}

/* ---------- fireworks ---------- */
const FW_MAX = 7000;
function initFireworks() {
  fwData = {
    pos: new Float32Array(FW_MAX * 3),
    col: new Float32Array(FW_MAX * 3),
    size: new Float32Array(FW_MAX),
    alpha: new Float32Array(FW_MAX),
  };
  fwGeo = new THREE.BufferGeometry();
  fwGeo.setAttribute("position", new THREE.BufferAttribute(fwData.pos, 3));
  fwGeo.setAttribute("aColor", new THREE.BufferAttribute(fwData.col, 3));
  fwGeo.setAttribute("aSize", new THREE.BufferAttribute(fwData.size, 1));
  fwGeo.setAttribute("aAlpha", new THREE.BufferAttribute(fwData.alpha, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTex: { value: dotTexture() }, uPixelRatio: { value: renderer.getPixelRatio() } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize, aAlpha;
      uniform float uPixelRatio;
      varying vec3 vColor; varying float vAlpha;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPixelRatio * (64.0 / -mv.z);
        vColor = aColor; vAlpha = aAlpha;
      }`,
    fragmentShader: `
      uniform sampler2D uTex;
      varying vec3 vColor; varying float vAlpha;
      void main(){
        float a = texture2D(uTex, gl_PointCoord).a;
        gl_FragColor = vec4(vColor, a * vAlpha);
      }`,
  });
  fwPoints = new THREE.Points(fwGeo, mat);
  fwPoints.frustumCulled = false;
  scene.add(fwPoints);
}

function launchRocket(big) {
  rockets.push({
    x: (Math.random() - 0.5) * 105,
    y: -52,
    z: -14 + Math.random() * 22,
    vy: 52 + Math.random() * 20,
    targetY: 8 + Math.random() * 34,
    color: new THREE.Color(PALETTE[(Math.random() * PALETTE.length) | 0]),
    big: !!big,
  });
}

function explode(r) {
  const n = r.big ? 420 : 240;
  for (let i = 0; i < n; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const speed = (r.big ? 17 : 12) * (0.25 + Math.random() * 0.95);
    sparks.push({
      x: r.x, y: r.targetY, z: r.z,
      vx: speed * Math.sin(phi) * Math.cos(theta),
      vy: speed * Math.sin(phi) * Math.sin(theta),
      vz: speed * Math.cos(phi) * 0.6,
      life: 1,
      decay: 0.32 + Math.random() * 0.4,
      color: Math.random() < 0.22 ? new THREE.Color(0xffffff) : r.color,
      size: 9 + Math.random() * 11,
    });
  }
}

function updateFireworks(dt) {
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.y += r.vy * dt;
    // glowing trail
    sparks.push({
      x: r.x + (Math.random() - 0.5) * 0.7, y: r.y, z: r.z,
      vx: 0, vy: -3, vz: 0, life: 0.55, decay: 1.6,
      color: r.color, size: 10,
    });
    if (r.y >= r.targetY) { explode(r); rockets.splice(i, 1); }
  }
  let n = 0;
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.life -= s.decay * dt;
    if (s.life <= 0) { sparks.splice(i, 1); continue; }
    s.vy -= 6.5 * dt;                 // gravity
    s.vx *= 0.985; s.vy *= 0.99; s.vz *= 0.985; // drag
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    if (n < FW_MAX) {
      fwData.pos[n * 3] = s.x; fwData.pos[n * 3 + 1] = s.y; fwData.pos[n * 3 + 2] = s.z;
      fwData.col[n * 3] = s.color.r; fwData.col[n * 3 + 1] = s.color.g; fwData.col[n * 3 + 2] = s.color.b;
      fwData.size[n] = s.size;
      fwData.alpha[n] = Math.min(1, s.life * 1.6);
      n++;
    }
  }
  fwGeo.setDrawRange(0, n);
  fwGeo.attributes.position.needsUpdate = true;
  fwGeo.attributes.aColor.needsUpdate = true;
  fwGeo.attributes.aSize.needsUpdate = true;
  fwGeo.attributes.aAlpha.needsUpdate = true;
}

/* ---------- ambient floating particles ---------- */
function initAmbient() {
  const N = 420;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 150;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 95;
    pos[i * 3 + 2] = -30 + Math.random() * 35;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  ambient = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.55, color: 0xffb7d9, transparent: true, opacity: 0.55,
    map: dotTexture(), depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  ambient.frustumCulled = false;
  scene.add(ambient);
}

/* ---------- scene ---------- */
function initScene() {
  const canvas = document.getElementById("stage");
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone() ? 1.6 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 400);
  camera.position.set(0, 0, phone() ? 108 : 92);
  clock = new THREE.Clock();
  atlas = makeAtlas();
  initFireworks();
  initAmbient();
  window.addEventListener("resize", () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.position.z = phone() ? 108 : 92;
    camera.updateProjectionMatrix();
    if (textUniforms) textUniforms.uPixelRatio.value = renderer.getPixelRatio();
  });
  animate();
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (mode !== "entry") {
    const rt = t - revealStart;
    // fireworks choreography
    if (mode === "fireworks" && t - lastLaunch > 0.34) {
      launchRocket(Math.random() < 0.4);
      if (Math.random() < 0.5) launchRocket(false);
      lastLaunch = t;
    }
    if (mode === "final") {
      if (!finalWaveDone) {
        finalWaveDone = true;
        for (let i = 0; i < 7; i++) setTimeout(() => launchRocket(true), i * 260);
      } else if (t - lastLaunch > 2.6) {
        launchRocket(Math.random() < 0.5);
        lastLaunch = t;
      }
    }
    // typography clock starts after the opening fireworks
    if (textUniforms) textUniforms.uTime.value = rt - 2.9;
    // slow cinematic camera drift
    camera.position.x = Math.sin(t * 0.16) * 3.2;
    camera.position.y = Math.cos(t * 0.13) * 1.8;
    camera.lookAt(0, 1, 0);
  }
  if (ambient) { ambient.rotation.z = t * 0.008; ambient.position.y = Math.sin(t * 0.22) * 1.4; }
  updateFireworks(dt);
  renderer.render(scene, camera);
}

/* ---------- flow ---------- */
function reveal(name) {
  currentName = name;
  fallback.hidden = true;
  controls.hidden = true;
  finalWaveDone = false;
  rockets = []; sparks = [];
  try {
    buildTypography(name);
  } catch (err) {
    fallbackName.textContent = name;
    fallback.hidden = false;
  }
  entry.classList.add("gone");
  mode = "fireworks";
  revealStart = clock ? clock.elapsedTime : 0;
  lastLaunch = 0;
  for (let i = 0; i < 5; i++) setTimeout(() => launchRocket(i % 2 === 0), i * 220);

  const tl = window.gsap ? gsap.timeline() : null;
  const at = (sec, fn) => tl ? tl.call(fn, null, sec) : setTimeout(fn, sec * 1000);
  at(2.9, () => { mode = "greeting"; });
  at(5.6, () => { mode = "name"; });
  at(reduceMotion ? 4.5 : 8.6, () => {
    mode = "final";
    controls.hidden = false;
  });
}

function startFromInput() {
  const name = input.value.trim();
  if (!name) { input.focus(); return; }
  reveal(name);
}

revealBtn.addEventListener("click", startFromInput);
input.addEventListener("keydown", (e) => { if (e.key === "Enter") startFromInput(); });
document.getElementById("replayBtn").addEventListener("click", () => reveal(currentName));
document.getElementById("changeBtn").addEventListener("click", () => {
  mode = "entry";
  controls.hidden = true;
  fallback.hidden = true;
  entry.classList.remove("gone");
  if (textUniforms) textUniforms.uTime.value = -10;
  rockets = []; sparks = [];
  input.value = "";
  input.focus();
});
document.getElementById("copyBtn").addEventListener("click", async (e) => {
  const url = `${location.origin}${location.pathname}?name=${encodeURIComponent(currentName)}`;
  try { await navigator.clipboard.writeText(url); e.target.textContent = "Link copied ✓"; }
  catch { e.target.textContent = url; }
  setTimeout(() => { e.target.textContent = "Copy share link"; }, 2200);
});
document.getElementById("saveBtn").addEventListener("click", () => {
  renderer.render(scene, camera);
  const a = document.createElement("a");
  a.download = "happy-new-year.png";
  a.href = renderer.domElement.toDataURL("image/png");
  a.click();
});
document.getElementById("stage").addEventListener("pointerdown", () => {
  if (mode === "final" || mode === "greeting" || mode === "name") launchRocket(true);
});

/* ---------- boot ---------- */
try {
  if (!window.THREE) throw new Error("Three.js unavailable");
  initScene();
  const shared = new URLSearchParams(location.search).get("name");
  if (shared && shared.trim()) {
    input.value = shared.trim().slice(0, 24);
    // wait a beat for fonts so sampling uses the real typefaces
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(startFromInput, 350));
    else setTimeout(startFromInput, 600);
  } else {
    input.focus();
  }
} catch (err) {
  // graceful fallback: entry still works, greeting as elegant text
  revealBtn.addEventListener("click", () => {
    const name = input.value.trim();
    if (!name) return;
    entry.classList.add("gone");
    fallbackName.textContent = name;
    fallback.hidden = false;
  });
}
