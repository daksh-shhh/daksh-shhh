// Night shift: the rules of the game, with no drawing and no input handling.
// The playable page and the self-playing README image both run this file,
// so what you see on the profile is a real round, not a canned animation.

export const ROWS = 7;
export const REACH = 3; // cells covered by one pounce
export const LIVES = 9; // it is a cat

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// days: [{ date: 'YYYY-MM-DD', count, level }] in date order.
// Returns a sparse grid keyed by column (week) and row (weekday).
export function layout(days) {
  const at = new Map();
  const first = new Date(days[0].date + 'T00:00:00Z').getUTCDay();
  days.forEach((d, i) => {
    const n = i + first;
    const c = Math.floor(n / 7);
    const r = n % 7;
    at.set(c + ',' + r, { ...d, c, r });
  });
  const cols = Math.floor((days.length - 1 + first) / 7) + 1;
  return { at, cols };
}

export function create(days, seed = 1) {
  const { at, cols } = layout(days);
  const last = [...at.values()].at(-1);
  const g = {
    at, cols, rand: rng(seed),
    tick: 0, wave: 0, score: 0, lives: LIVES, pocket: 0,
    cat: { c: last.c, r: last.r, dx: -1, dy: 0, safe: 0, pounced: 0 },
    lit: new Map(), bugs: [], nextId: 1, dry: 0,
    over: null, events: [],
  };
  nextWave(g);
  return g;
}

const key = (c, r) => c + ',' + r;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const TOO_MANY = 45;

function relight(g) {
  g.lit = new Map();
  for (const d of g.at.values()) if (d.count > 0) g.lit.set(key(d.c, d.r), d.count);
}

function spawn(g, c, r) {
  const b = { id: g.nextId++, c, r, pc: c, pr: r, born: g.tick };
  g.bugs.push(b);
  g.events.push({ t: g.tick, type: 'spawn', id: b.id, c, r });
}

function nextWave(g) {
  g.wave++;
  relight(g);
  const free = [...g.at.values()].filter(
    (d) => d.count === 0 && Math.abs(d.c - g.cat.c) + Math.abs(d.r - g.cat.r) > 6);
  const n = 5 + g.wave * 3;
  for (let i = 0; i < n && free.length; i++) {
    const d = free.splice(Math.floor(g.rand() * free.length), 1)[0];
    spawn(g, d.c, d.r);
  }
  g.events.push({ t: g.tick, type: 'wave', wave: g.wave });
}

function squash(g, hits) {
  hits.forEach((b, i) => {
    g.score += 10 * (i + 1); // two in one pounce is worth more than one and one
    g.events.push({ t: g.tick, type: 'squash', id: b.id, c: b.c, r: b.r, points: 10 * (i + 1) });
  });
  g.bugs = g.bugs.filter((b) => !hits.includes(b));
}

function harvest(g) {
  const k = key(g.cat.c, g.cat.r);
  const n = g.lit.get(k);
  if (!n) return;
  g.lit.delete(k);
  g.pocket += n;
  g.events.push({ t: g.tick, type: 'harvest', c: g.cat.c, r: g.cat.r, n });
}

function touch(g) {
  if (g.cat.safe > 0) return;
  const b = g.bugs.find((x) => (x.c === g.cat.c && x.r === g.cat.r));
  if (!b) return;
  g.lives--;
  g.cat.safe = 14;
  g.bugs = g.bugs.filter((x) => x !== b);
  g.events.push({ t: g.tick, type: 'ouch', id: b.id, c: b.c, r: b.r });
  if (g.lives <= 0) end(g, 'Out of lives');
}

function end(g, why) {
  g.over = why;
  g.events.push({ t: g.tick, type: 'over', why });
}

// input: { dx, dy, pounce }
export function step(g, input = {}) {
  if (g.over) return g;
  g.tick++;
  const cat = g.cat;
  cat.pounced = 0;
  if (cat.safe > 0) cat.safe--;
  const turning = input.dx || input.dy;
  if (turning) { cat.dx = input.dx || 0; cat.dy = input.dy || 0; }

  if (input.pounce && g.pocket > 0) {
    g.pocket--;
    const path = [];
    for (let i = 1; i <= REACH; i++) {
      const c = cat.c + cat.dx * i, r = cat.r + cat.dy * i;
      if (!g.at.has(key(c, r))) break;
      path.push([c, r]);
    }
    const land = path.at(-1) || [cat.c, cat.r];
    const from = [cat.c, cat.r];
    const hits = g.bugs.filter((b) =>
      path.some(([c, r]) => c === b.c && r === b.r) ||
      Math.abs(b.c - land[0]) + Math.abs(b.r - land[1]) <= 1);
    cat.c = land[0]; cat.r = land[1]; cat.pounced = 1;
    cat.safe = Math.max(cat.safe, 2);
    g.events.push({ t: g.tick, type: 'pounce', from, to: land, hits: hits.length });
    squash(g, hits);
  } else if (turning && g.at.has(key(cat.c + cat.dx, cat.r + cat.dy))) {
    cat.c += cat.dx; cat.r += cat.dy;
  }
  harvest(g);
  touch(g);

  const pace = Math.max(2, 5 - Math.floor(g.wave / 2));
  if (g.tick % pace === 0) {
    for (const b of g.bugs) {
      b.pc = b.c; b.pr = b.r;
      const near = Math.abs(b.c - cat.c) + Math.abs(b.r - cat.r) < 8;
      const open = DIRS.map(([x, y]) => [b.c + x, b.r + y]).filter(([c, r]) =>
        g.at.has(key(c, r)) && !g.lit.has(key(c, r)) && !g.bugs.some((o) => o !== b && o.c === c && o.r === r));
      if (!open.length) continue;
      if (near && g.rand() < 0.3 + g.wave * 0.04) {
        open.sort((p, q) => (Math.abs(p[0] - cat.c) + Math.abs(p[1] - cat.r)) - (Math.abs(q[0] - cat.c) + Math.abs(q[1] - cat.r)));
        [b.c, b.r] = open[0];
      } else if (g.rand() < 0.8) {
        [b.c, b.r] = open[Math.floor(g.rand() * open.length)];
      }
    }
    touch(g);
  }

  const breed = Math.max(24, 78 - g.wave * 6);
  if (g.tick % breed === 0 && g.bugs.length) {
    const p = g.bugs[Math.floor(g.rand() * g.bugs.length)];
    const spot = DIRS.map(([x, y]) => [p.c + x, p.r + y]).find(([c, r]) =>
      g.at.has(key(c, r)) && !g.lit.has(key(c, r)) && !g.bugs.some((o) => o.c === c && o.r === r) && !(c === cat.c && r === cat.r));
    if (spot) spawn(g, spot[0], spot[1]);
  }

  if (!g.over && g.bugs.length >= TOO_MANY) end(g, 'Overrun');
  if (!g.over && !g.bugs.length) { g.score += 25 * g.wave; g.events.push({ t: g.tick, type: 'clear', wave: g.wave }); nextWave(g); }

  // Nothing in the pocket and nothing left to collect: the lights come back on.
  if (g.pocket === 0 && g.lit.size === 0) { if (++g.dry > 24) { relight(g); g.dry = 0; g.events.push({ t: g.tick, type: 'relight' }); } } else g.dry = 0;
  return g;
}

// A plain, slightly greedy player. Used for the README replay and the page's idle demo.
export function bot(g) {
  const { cat } = g;
  if (g.pocket > 0) {
    for (const [dx, dy] of [[cat.dx, cat.dy], ...DIRS]) {
      for (let i = 1; i <= REACH; i++) {
        if (g.bugs.some((b) => b.c === cat.c + dx * i && b.r === cat.r + dy * i) && g.at.has(key(cat.c + dx * i, cat.r + dy * i)))
          return { dx, dy, pounce: true };
      }
    }
  }
  const danger = new Set();
  for (const b of g.bugs) for (const [x, y] of [[0, 0], ...DIRS]) danger.add(key(b.c + x, b.r + y));
  const goal = g.pocket > 0
    ? (c, r) => g.lit.has(key(c, r)) || g.bugs.some((b) => (b.c === c && Math.abs(b.r - r) <= REACH) || (b.r === r && Math.abs(b.c - c) <= REACH))
    : (c, r) => g.lit.has(key(c, r));
  const seen = new Set([key(cat.c, cat.r)]);
  let q = [[cat.c, cat.r, null]];
  while (q.length) {
    const nq = [];
    for (const [c, r, f] of q) {
      if (f && goal(c, r)) return { dx: f[0], dy: f[1] };
      for (const d of DIRS) {
        const nc = c + d[0], nr = r + d[1], k = key(nc, nr);
        if (seen.has(k) || !g.at.has(k) || danger.has(k)) continue;
        seen.add(k);
        nq.push([nc, nr, f || d]);
      }
    }
    q = nq;
  }
  return {};
}
