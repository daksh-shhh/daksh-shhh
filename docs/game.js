import { create, step, bot, ROWS } from './engine.js';
import { CAT, BUG, PUFF } from './sprites.js';

const REPO = 'daksh-shhh/daksh-shhh';
const INK = '#e2e2da', DIM = '#8b949e', BG = '#0d1117', WALL = '#0a0d12', PANE = '#1a2029';
const NIGHT = [[13, 17, 23], [14, 30, 84], [19, 52, 149], [38, 86, 190], [110, 155, 226]];
const GREEN = ['', '#0e4429', '#006d32', '#26a641', '#39d353'];
const P = 7, S = 6;           // window pitch and size, in art pixels
const $ = (id) => document.getElementById(id);
const canvas = $('c'), x = canvas.getContext('2d'), stage = $('stage');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// The published page can lag behind the nightly redraw, so ask the repository first.
async function load() {
  const urls = ['calendar.json'];
  if (location.hostname.endsWith('github.io')) urls.unshift(`https://raw.githubusercontent.com/${REPO}/HEAD/docs/calendar.json`);
  for (const u of urls) try { const r = await fetch(u); if (r.ok) return await r.json(); } catch {}
  throw new Error('no calendar');
}

// ---- drawing helpers ----
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);
const FONT = {};
// 3x5 capitals and digits, one hex-ish row per digit (bits 4,2,1)
Object.assign(FONT, { A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', 0: '25552', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616', 6: '34652', 7: '71122', 8: '25252', 9: '25316', '+': '02720', ' ': '00000' });
function tiny(s, px, py, color) {
  x.fillStyle = color;
  [...String(s)].forEach((ch, i) => [...(FONT[ch] || FONT[' '])].forEach((row, y) => { for (let b = 0; b < 3; b++) if (+row & (4 >> b)) x.fillRect(px + i * 4 + b, py + y, 1, 1); }));
}
function blit(rows, px, py, color, flip, outline) {
  const w = rows[0].length;
  for (const [ox, oy, c] of outline ? [[-1, 0, BG], [1, 0, BG], [0, -1, BG], [0, 1, BG], [0, 0, color]] : [[0, 0, color]]) {
    x.fillStyle = c;
    rows.forEach((row, y) => { for (let i = 0; i < w; i++) if (row[i] === '#') x.fillRect(px + ox + (flip ? w - 1 - i : i), py + oy + y, 1, 1); });
  }
}
const hash = (a, b) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
function noise(a, b) { const i = Math.floor(a), j = Math.floor(b), u = (a - i) ** 2 * (3 - 2 * (a - i)), v = (b - j) ** 2 * (3 - 2 * (b - j)); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
const fbm = (a, b) => noise(a, b) * .53 + noise(a * 2.1 + 5, b * 2.1) * .27 + noise(a * 4.3, b * 4.3 + 9) * .2;

let W = 0, H = 0, Y0 = 0, X0 = 0, scale = 3, sky = null, stars = [];
let data, days, g, mode = 'demo', prev = null, acc = 0, last = 0, fx = [], cam = 0, shake = 0, banner = null, hover = null;

function resize() {
  const bw = stage.clientWidth, bh = stage.clientHeight, dpr = devicePixelRatio || 1;
  const full = g.cols * P + 12;
  scale = Math.max(Math.floor((bw * dpr) / full), Math.round(2.34 * dpr)) / dpr;
  W = Math.ceil(bw / scale);
  H = Math.max(90, Math.ceil(bh / scale));
  canvas.width = W; canvas.height = H;
  canvas.style.width = W * scale + 'px'; canvas.style.height = H * scale + 'px';
  const h = ROWS * P;
  Y0 = H - h - (H > 130 ? 24 : 12);
  X0 = W >= full ? Math.round((W - g.cols * P) / 2) : 13;
  paintSky();
}

// The backdrop is dithered once per size and wave. The moon climbs as the night goes on.
function paintSky() {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), im = c.createImageData(W, H), d = im.data;
  const R = Math.max(15, Math.min(34, Math.round(Y0 * .36)));
  const mx = Math.round(W * (.74 - .05 * ((g.wave - 1) % 8))), my = Math.round(Math.max(R * .55, Y0 - 12 - R * .45 - ((g.wave - 1) % 8) * 5));
  const far = []; for (let a = -4, k = 0; a < W; k++) { const w = 9 + Math.floor(hash(k, 3) * 17), t = 5 + Math.floor(hash(k, 8) * Math.max(8, H - Y0 > 60 ? 34 : 22)); far.push([a, w, t]); a += w + 1; }
  const top = new Int16Array(W).fill(H); const base = Y0 + 10;
  for (const [a, w, t] of far) for (let i = Math.max(0, a); i < Math.min(W, a + w); i++) top[i] = base - t;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const r = Math.hypot(i - mx, j - my); let l;
    if (r < R) { const u = (i - mx) / R, v = (j - my) / R, z = Math.sqrt(1 - u * u - v * v); l = (1.06 - 2.6 * Math.max(0, fbm(u * 2.2 + 9, v * 2.2 + 4) - .5) - .7 * Math.max(0, fbm(u * 6, v * 6) - .55)) * (.6 + .4 * Math.min(1, z * .8 - u * .5 - v * .4)); }
    else l = .34 * Math.exp(-(r - R) / 15);
    const cl = Math.min(1, Math.max(0, (fbm(i / 34, j / 8) - .5) * 6)) * Math.exp(-(((j - my - R * .55) / (R * .62)) ** 2));
    l = l * (1 - .85 * cl) + cl * .34 * Math.exp(-Math.max(0, r - R * .5) / 30);
    if (j >= top[i]) l = j === top[i] ? .75 : (top[i - 1] > j && i < mx) || (top[i + 1] > j && i > mx) ? .4 : (i % 3 === 1 && (j - top[i]) % 4 === 2 && hash(i, j) < .13) ? .9 : 0;
    const on = l > BAYER[(j & 3) * 4 + (i & 3)];
    // Night sky: five blues, dithered into each other, lightest behind the moon at the horizon
    const o = (j * W + i) * 4, lift = Math.exp(-(((i - mx) / (W * .34)) ** 2));
    const g0 = Math.min(3.999, Math.max(0, (Math.exp(-Math.max(0, base - 14 - j) / (Y0 * (.24 + .3 * lift))) * (.45 + .55 * lift) + (hash(i, j) - .5) * .05) * 4));
    const col = j >= top[i] ? NIGHT[0] : NIGHT[Math.floor(g0) + (g0 % 1 > BAYER[((j + 2) & 3) * 4 + ((i + 1) & 3)] ? 1 : 0)];
    d[o] = on ? 200 : col[0]; d[o + 1] = on ? 212 : col[1]; d[o + 2] = on ? 232 : col[2]; d[o + 3] = 255;
    if (r < R && on) { d[o] = 236; d[o + 1] = 236; d[o + 2] = 228; }
  }
  c.putImageData(im, 0, 0); sky = cv;
  stars = []; for (let k = 0; k < W * Y0 / 380; k++) { const a = Math.floor(hash(k, 1) * W), b = Math.floor(hash(k, 2) * (Y0 - 26)); if (Math.hypot(a - mx, b - my) > R + 12) stars.push([a, b, hash(k, 5) * 6.3]); }
}

const wx = (c) => X0 + c * P, wy = (r) => Y0 + r * P;
function draw(now, k) {
  const time = now / 1000, cat = g.cat, from = prev?.cat || cat;
  const cc = from.c + (cat.c - from.c) * k, cr = from.r + (cat.r - from.r) * k;
  const span = g.cols * P + 26;
  if (W < g.cols * P + 12) { const goal = Math.max(0, Math.min(span - W, cc * P - W / 2 + 10)); cam += (goal - cam) * .12; } else cam = 0;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.drawImage(sky, 0, 0);
  for (const [a, b, p] of stars) if (Math.sin(time * 1.3 + p) > -.35) { x.fillStyle = DIM; x.fillRect(a, b, 1, 1); }
  const ox = -Math.round(cam), oy = shake > 0 && !calm ? (Math.floor(shake) % 2 ? 1 : 0) : 0; x.setTransform(1, 0, 0, 1, ox, oy);

  // The building
  const L = X0 - 11, Rr = X0 + g.cols * P + 6, T = Y0 - 9;
  x.fillStyle = WALL; x.fillRect(L, T, Rr - L, H - T);
  x.fillStyle = INK; x.fillRect(L - 1, T, Rr - L + 2, 1);
  x.fillStyle = DIM; for (let j = T + 1; j < H; j += 2) { x.fillRect(L - 1, j, 1, 1); x.fillRect(Rr, j, 1, 1); }
  // Ground floor: ledge, doorway with a lamp, shopfront shutters
  const gy = Y0 + ROWS * P + 4;
  if (H - gy > 12) {
    x.fillStyle = DIM; x.fillRect(L, gy, Rr - L, 1);
    const dx = L + Math.round((Rr - L) * .31), dh = H - gy - 5;
    x.fillRect(dx, gy + 5, 13, 1); x.fillRect(dx, gy + 5, 1, dh); x.fillRect(dx + 12, gy + 5, 1, dh); x.fillRect(dx + 6, gy + 5, 1, dh);
    x.fillStyle = INK; x.fillRect(dx + 5, gy + 2, 3, 2); x.fillRect(dx + 4, gy + 11, 1, 2); x.fillRect(dx + 8, gy + 11, 1, 2);
    x.fillStyle = DIM; for (let j = 0; j < 9; j++) for (let i = -9; i < 22; i++) if (.5 * Math.exp(-Math.hypot(i - 6, j * 1.3) / 6) > BAYER[((gy + j) & 3) * 4 + ((dx + i) & 3)] && (i < 0 || i > 12)) x.fillRect(dx + i, gy + 2 + j, 1, 1);
    x.fillStyle = '#30363d'; for (const s0 of [L + 14, L + 62, dx + 40, dx + 96, dx + 152, dx + 208]) { if (s0 + 44 > Rr) break; for (let j = gy + 6; j < H; j += 2) x.fillRect(s0, j, 42, 1); x.fillRect(s0 - 1, gy + 5, 44, 1); }
  }
  // Roof: tank, aerial, vents
  const tx = L + 24; x.fillStyle = WALL; x.fillRect(tx, T - 13, 15, 9); x.fillStyle = DIM;
  for (let j = 0; j < 9; j++) for (let i = 0; i < 15; i++) if ((i * .06 + .1) > BAYER[(j & 3) * 4 + (i & 3)] || i === 0 || i === 14 || j === 0) x.fillRect(tx + i, T - 13 + j, 1, 1);
  x.fillRect(tx + 1, T - 4, 1, 4); x.fillRect(tx + 13, T - 4, 1, 4); x.fillRect(tx + 3, T - 15, 9, 1); x.fillRect(tx + 6, T - 16, 3, 1);
  const ax = Rr - 34; x.fillRect(ax, T - 20, 1, 20); x.fillRect(ax - 4, T - 17, 9, 1); x.fillRect(ax - 3, T - 13, 7, 1);
  if (Math.sin(time * 2) > 0) { x.fillStyle = INK; x.fillRect(ax, T - 21, 1, 1); }
  x.fillStyle = WALL; x.fillRect(ax - 60, T - 5, 12, 5); x.fillStyle = DIM; x.fillRect(ax - 60, T - 5, 12, 1); for (let i = 0; i < 12; i += 2) x.fillRect(ax - 60 + i, T - 3, 1, 2);

  // Months, then every day as a window
  let m0 = '';
  for (const d of g.at.values()) if (d.r === 0) { const m = d.date.slice(5, 7); if (m !== m0) { if ((m0 || +d.date.slice(8) < 8) && d.c < g.cols - 1) tiny('JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')[+m - 1], wx(d.c), Y0 - 7, '#6e7681'); m0 = m; } }
  tiny('M', X0 - 6, wy(1), '#6e7681'); tiny('W', X0 - 6, wy(3), '#6e7681'); tiny('F', X0 - 6, wy(5), '#6e7681');
  for (const d of g.at.values()) {
    const a = wx(d.c), b = wy(d.r), lit = g.lit.has(d.c + ',' + d.r);
    x.fillStyle = lit ? GREEN[Math.max(1, d.level)] : PANE; x.fillRect(a, b, S, S);
    if (d.count && !lit) { x.fillStyle = GREEN[1]; x.fillRect(a, b, S, 1); x.fillRect(a, b + S - 1, S, 1); x.fillRect(a, b, 1, S); x.fillRect(a + S - 1, b, 1, S); }
    if (lit && d.level > 1 && Math.sin(time * 2.2 + d.c) > .2) { x.fillStyle = GREEN[Math.min(4, d.level + 1)]; x.fillRect(a + 1, b + 1, 2, 2); }
  }
  if (hover) { x.strokeStyle = INK; x.strokeRect(wx(hover.c) - .5, wy(hover.r) - .5, S + 1, S + 1); }

  // Bugs
  const f = Math.floor(time * 5) % 2;
  for (const b of g.bugs) {
    const o = prev?.bugs.get(b.id) || b;
    blit(BUG[(f + b.id) % 2], Math.round(wx(o.c + (b.c - o.c) * k)), Math.round(wy(o.r + (b.r - o.r) * k)), b.id && g.tick - b.born < 6 && f ? DIM : '#b6bcc4');
  }

  // Cat
  if (g.lives > 0) {
    const moving = cat.c !== from.c || cat.r !== from.r;
    const pose = cat.pounced ? CAT.leap : moving ? (Math.floor(time * 9) % 2 ? CAT.runA : CAT.runB) : CAT.sit;
    if (cat.dx) face = cat.dx < 0;
    const hop = cat.pounced ? Math.round(Math.sin(k * Math.PI) * 5) : 0;
    const px = Math.round(wx(cc) + S / 2 - 8), py = Math.round(wy(cr) + S - 9 - hop);
    if (cat.pounced) for (let i = 1; i <= 3; i++) { const q = Math.max(0, k - i * .16), a = Math.round(wx(from.c + (cat.c - from.c) * q) - 2), b = Math.round(wy(from.r + (cat.r - from.r) * q) - 1); x.fillStyle = DIM; for (let j = 0; j < 7; j++) for (let t = 0; t < 10; t++) if (.42 - i * .1 > BAYER[((b + j) & 3) * 4 + ((a + t) & 3)]) x.fillRect(a + t, b + j, 1, 1); }
    if (!(cat.safe > 2 && f)) blit(pose, px, py, INK, face, true);
  }

  // Short-lived marks
  fx = fx.filter((e) => now - e.at < e.life);
  for (const e of fx) {
    const q = (now - e.at) / e.life;
    if (e.kind === 'puff') { x.globalAlpha = 1 - q; const s = 1 + q * 1.4; x.fillStyle = INK; PUFF.forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '#') x.fillRect(Math.round(e.x + (i - 3) * s), Math.round(e.y + (j - 3) * s), 1, 1); }); x.globalAlpha = 1; }
    else { const t = String(e.text), a = Math.round(e.x - t.length * 2), b = Math.round(e.y - 6 - q * 9); x.fillStyle = BG; x.fillRect(a - 1, b - 1, t.length * 4 + 1, 7); tiny(t, a, b, e.color); }
  }
  if (banner && now - banner.at < 1500) { const t = banner.text, a = Math.round((W - t.length * 8) / 2) + Math.round(cam); x.save(); x.translate(a, Math.max(6, T - 40)); x.scale(2, 2); x.fillStyle = BG; x.fillRect(-2, -2, t.length * 4 + 3, 9); tiny(t, 0, 0, INK); x.restore(); }
  if (shake > 0) shake -= .5;
}
let face = true;

// ---- playing ----
const held = []; let tapDir = null, pounce = false, swipe = null;
const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
const pace = () => (mode === 'demo' ? 130 : Math.max(72, 104 - g.wave * 3));

function tick(now) {
  prev = { cat: { c: g.cat.c, r: g.cat.r }, bugs: new Map(g.bugs.map((b) => [b.id, { c: b.c, r: b.r }])) };
  let input;
  if (mode === 'demo') input = bot(g);
  else {
    const d = tapDir || held.at(-1) || swipe; tapDir = null;
    input = { dx: d?.[0] || 0, dy: d?.[1] || 0, pounce }; pounce = false;
    if (input.pounce && g.pocket === 0) fx.push({ kind: 'text', text: '0', color: DIM, x: wx(g.cat.c) + 3, y: wy(g.cat.r) - 4, at: now, life: 500 });
  }
  const n = g.events.length; step(g, input);
  for (const e of g.events.slice(n)) {
    const a = e.c !== undefined ? wx(e.c) + 3 : 0, b = e.r !== undefined ? wy(e.r) + 3 : 0;
    if (e.type === 'squash') { fx.push({ kind: 'puff', x: a, y: b, at: now, life: 380 }); if (e.points > 10) fx.push({ kind: 'text', text: '+' + e.points, color: INK, x: a, y: b, at: now, life: 700 }); shake = 3; }
    if (e.type === 'harvest') fx.push({ kind: 'text', text: '+' + e.n, color: GREEN[4], x: a, y: b - 5, at: now, life: 950 });
    if (e.type === 'ouch') { fx.push({ kind: 'puff', x: a, y: b, at: now, life: 500 }); shake = 6; swipe = null; }
    if (e.type === 'wave' && e.wave > 1) { banner = { text: 'WAVE ' + e.wave, at: now }; paintSky(); }
    if (e.type === 'over') finish(e.why);
  }
  hud();
}
function hud() { $('pocket').textContent = g.pocket; $('bugs').textContent = g.bugs.length; $('lives').textContent = g.lives; $('score').textContent = g.score; }

const store = { get: () => { try { return +localStorage.getItem('night-shift-best') || 0; } catch { return 0; } }, set: (v) => { try { localStorage.setItem('night-shift-best', v); } catch {} } };
const showBest = () => { const b = store.get(); $('best').textContent = b ? `Your best: ${b}` : ''; };

function start() {
  g = create(days, (Math.random() * 2 ** 31) | 0); mode = 'play'; prev = null; fx = []; held.length = 0; swipe = null; pounce = false; acc = 0;
  $('panel').hidden = true; banner = { text: 'WAVE 1', at: performance.now() }; paintSky(); hud(); canvas.focus({ preventScroll: true });
}
function finish(why) {
  if (mode === 'demo') { g = create(days, (Math.random() * 2 ** 31) | 0); prev = null; paintSky(); return; }
  mode = 'over';
  const best = store.get(); if (g.score > best) store.set(g.score); showBest();
  $('ph').textContent = why;
  $('pp').innerHTML = `<b>${g.score}</b> points in wave ${g.wave}. ${g.score > best ? 'Your best so far.' : 'Your best is ' + best + '.'}`;
  $('go').textContent = 'Play again';
  const s = $('share'); s.hidden = !g.score;
  s.href = `https://github.com/${REPO}/issues/new?title=${encodeURIComponent('score: ' + g.score)}&body=${encodeURIComponent('Press the green button to put this score on the board. It takes about half a minute to show up.')}`;
  $('panel').hidden = false; setTimeout(() => $('go').focus({ preventScroll: true }), 350);
}
function pause(on) {
  if (on && mode === 'play') { mode = 'paused'; $('ph').textContent = 'Paused'; $('pp').textContent = 'The bugs are waiting politely.'; $('go').textContent = 'Carry on'; $('share').hidden = true; $('panel').hidden = false; }
  else if (!on && mode === 'paused') { mode = 'play'; $('panel').hidden = true; held.length = 0; canvas.focus({ preventScroll: true }); }
}
$('go').addEventListener('click', () => (mode === 'paused' ? pause(false) : start()));

addEventListener('keydown', (e) => {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key, d = KEYS[key];
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (key === 'p' || key === 'Escape') { pause(mode === 'play'); return; }
  if (d) { e.preventDefault(); if (mode === 'demo') start(); if (mode !== 'play') return; if (!held.includes(d)) held.push(d); if (!e.repeat) tapDir = d; }
  if (key === ' ' && mode === 'play') { e.preventDefault(); if (!e.repeat) pounce = true; }
});
addEventListener('keyup', (e) => { const d = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key], i = held.indexOf(d); if (i >= 0) held.splice(i, 1); });
addEventListener('blur', () => { held.length = 0; pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

let down = null;
stage.addEventListener('pointerdown', (e) => { if (e.target.closest('#panel')) return; down = { x: e.clientX, y: e.clientY, moved: false }; });
stage.addEventListener('pointermove', (e) => {
  if (down && e.pointerType !== 'mouse') { const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.hypot(dx, dy) > 22) { swipe = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]; down = { x: e.clientX, y: e.clientY, moved: true }; } }
  const r = canvas.getBoundingClientRect(), c = Math.floor(((e.clientX - r.left) / scale + cam - X0) / P), row = Math.floor(((e.clientY - r.top) / scale - Y0) / P);
  hover = e.pointerType === 'mouse' ? g.at.get(c + ',' + row) || null : null;
  if (hover) { info.textContent = `${hover.count || 'No'} contribution${hover.count === 1 ? '' : 's'} on ${new Date(hover.date + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`; } else if (info.firstElementChild === null) info.innerHTML = help;
});
stage.addEventListener('pointerup', () => { if (down && !down.moved && mode === 'play') pounce = true; down = null; });
stage.addEventListener('pointerleave', () => { hover = null; if (info.firstElementChild === null) info.innerHTML = help; });
const info = $('info'), help = info.innerHTML;

function loop(now) {
  const dt = Math.min(120, now - (last || now)); last = now;
  if (mode === 'demo' || mode === 'play') { acc += dt; while (acc >= pace()) { acc -= pace(); tick(now); } }
  draw(now, mode === 'demo' || mode === 'play' ? Math.min(1, acc / pace()) : 1);
  requestAnimationFrame(loop);
}

try {
  data = await load();
  days = data.days.map(([date, count, level]) => ({ date, count, level }));
  g = create(days, 7);
  resize(); new ResizeObserver(resize).observe(stage); showBest(); hud();
  globalThis.nightShift = { get state() { return { mode, g }; } };
  requestAnimationFrame(loop);
} catch (e) {
  console.error(e); $('ph').textContent = 'The calendar did not load'; $('pp').textContent = 'Reload the page to try again.'; $('go').hidden = true;
}
