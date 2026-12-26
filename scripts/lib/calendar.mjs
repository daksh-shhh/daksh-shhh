// The README calendar: a real round of the game, played by the bot, frozen into CSS keyframes.
import { create, step, bot } from '../../docs/engine.js';
import { CAT, BUG, PUFF, path } from '../../docs/sprites.js';
import { svg, keyframes, C, n } from './svg.mjs';

const W = 840, H = 206, X0 = 33, Y0 = 62, P = 15, S = 12;
const DT = 0.13; // seconds per tick
const WAVES = 2;

function record(days, seed) {
  const g = create(days, seed);
  const log = [snap(g)];
  while (!g.over && g.wave <= WAVES && g.tick < 420) {
    const ammo = g.pocket;
    step(g, bot(g));
    log.push(snap(g, ammo));
    if (g.wave > WAVES) break;
  }
  return { g, log };
}
const snap = (g) => ({
  t: g.tick, c: g.cat.c, r: g.cat.r, dx: g.cat.dx, leap: g.cat.pounced, pocket: g.pocket,
  bugs: g.wave > WAVES ? [] : g.bugs.map((b) => [b.id, b.c, b.r]), lit: g.wave > WAVES ? null : new Set(g.lit.keys()),
});

// Try a few hundred rounds and keep the one that shows the most: ground covered, green days
// collected, doubles. Seeded, so the same calendar always gives the same replay.
function best(days) {
  let top = null;
  for (let seed = 1; seed <= 240; seed++) {
    const { g, log } = record(days, seed);
    const count = (type) => g.events.filter((e) => e.type === type).length;
    if (count('ouch') && top) continue;
    const s = new Set(log.map((l) => l.c)).size + count('harvest') * 2
      + g.events.filter((e) => e.type === 'pounce' && e.hits > 1).length * 3 - Math.abs(log.length - 165) / 6 - count('ouch') * 40;
    if (!top || s > top.s) top = { s, g, log };
  }
  return top;
}

export function calendarSvg({ days, total }) {
  const { g, log } = best(days);
  const ticks = log.length - 1, T = ticks + 14, dur = n(T * DT);
  const cx = (c) => X0 + c * P + S / 2, cy = (r) => Y0 + r * P + S / 2;
  const css = [], body = [];
  const use = (name) => `animation:${name} ${dur}s linear infinite`;
  const useStep = (name) => `animation:${name} ${dur}s step-end infinite`;

  // Labels
  let prev = -1;
  const cells = [...g.at.values()];
  for (const d of cells) {
    if (d.r !== 0) continue;
    const m = +d.date.slice(5, 7);
    if (m !== prev && d.c < g.cols - 1) {
      if (prev !== -1 || +d.date.slice(8) < 8) body.push(`<text x="${X0 + d.c * P}" y="${Y0 - 9}">${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[m - 1]}</text>`);
      prev = m;
    }
  }
  ['Mon', 'Wed', 'Fri'].forEach((d, i) => body.push(`<text x="9" y="${Y0 + (i * 2 + 1) * P + 10}">${d}</text>`));

  // Every day as one path, then the green ones on top
  body.push(`<path fill="${C.cell}" d="${cells.map((d) => `M${X0 + d.c * P} ${Y0 + d.r * P}h${S}v${S}h-${S}z`).join('')}"/>`);
  let k = 0;
  for (const d of cells.filter((x) => x.count > 0)) {
    const id = d.c + ',' + d.r, name = 'l' + k++;
    const fr = [[0, 'opacity:1']];
    let on = true;
    for (const l of log) {
      const now = l.lit ? l.lit.has(id) : true;
      if (now !== on) { fr.push([l.t, `opacity:${now ? 1 : 0}`]); on = now; }
    }
    css.push(keyframes(name, fr, T));
    const x = X0 + d.c * P, y = Y0 + d.r * P;
    body.push(`<g><title>${d.count} on ${d.date}</title><rect x="${x + .5}" y="${y + .5}" width="${S - 1}" height="${S - 1}" fill="none" stroke="${C.green[2]}"/><rect x="${x}" y="${y}" width="${S}" height="${S}" fill="${C.green[Math.max(1, d.level)]}" style="${useStep(name)}"/></g>`);
  }

  // Bugs
  const life = new Map();
  for (const l of log) for (const [id, c, r] of l.bugs) {
    if (!life.has(id)) life.set(id, { from: l.t, pos: [] });
    const b = life.get(id), p = b.pos.at(-1);
    if (!p || p[1] !== c || p[2] !== r) b.pos.push([l.t, c, r]);
    b.to = l.t + 1;
  }
  const bugs = [], puffs = [];
  for (const [id, b] of life) {
    const at = (c, r) => `transform:translate(${n(cx(c) - 6)}px,${n(cy(r) - 5)}px)`;
    const fr = [[0, at(b.pos[0][1], b.pos[0][2])]];
    b.pos.forEach(([t, c, r], i) => { if (i) { const q = b.pos[i - 1]; fr.push([t - 1, at(q[1], q[2])], [t, at(c, r)]); } });
    fr.push([T, at(b.pos.at(-1)[1], b.pos.at(-1)[2])]);
    css.push(keyframes('b' + id, fr, T));
    const vis = b.from === 0 ? [[0, 'opacity:1']] : [[0, 'opacity:0'], [b.from, 'opacity:1']];
    if (b.to <= ticks) vis.push([b.to, 'opacity:0']);
    css.push(keyframes('v' + id, vis, T));
    bugs.push(`<g style="${useStep('v' + id)}${b.from ? ';opacity:0' : ''}"><g style="${at(b.pos[0][1], b.pos[0][2])};${use('b' + id)}"><use href="#b0" class="f0"/><use href="#b1" class="f1"/></g></g>`);
  }
  for (const e of g.events) {
    if (e.t > ticks) continue;
    if (e.type === 'squash') {
      const name = 'p' + e.id;
      css.push(keyframes(name, [[0, 'opacity:0;transform:scale(.4)'], [e.t - .01, 'opacity:0;transform:scale(.4)'], [e.t, 'opacity:1;transform:scale(.5)'], [e.t + 5, 'opacity:0;transform:scale(1.5)'], [T, 'opacity:0;transform:scale(1.5)']], T));
      puffs.push(`<g transform="translate(${n(cx(e.c))} ${n(cy(e.r))})"><g style="opacity:0;${use(name)}"><use href="#pf" x="-7" y="-7"/></g></g>`);
    }
    if (e.type === 'harvest') {
      const name = 'h' + e.t;
      css.push(keyframes(name, [[0, 'opacity:0;transform:none'], [e.t - .01, 'opacity:0;transform:none'], [e.t, 'opacity:1;transform:translateY(-4px)'], [e.t + 7, 'opacity:1;transform:translateY(-14px)'], [e.t + 11, 'opacity:0;transform:translateY(-20px)'], [T, 'opacity:0']], T));
      puffs.push(`<g transform="translate(${n(Math.min(cx(e.c), W - 40))} ${n(Y0 + e.r * P)})"><text text-anchor="middle" style="fill:${C.green[4]};font-size:22px;paint-order:stroke;stroke:${C.bg};stroke-width:5px;opacity:0;${use(name)}">+${e.n}</text></g>`);
    }
  }

  // Cat: position, facing, pose, hop
  const pos = (l) => `transform:translate(${n(cx(l.c))}px,${n(cy(l.r) + 7)}px)`;
  const move = [[0, pos(log[0])]], flip = [], pose = [], hop = [[0, 'transform:none']];
  let face = null, stance = null;
  log.forEach((l, i) => {
    const p = log[i - 1], q = log[i + 1];
    const straight = p && q && l.c - p.c === q.c - l.c && l.r - p.r === q.r - l.r;
    if (i && !straight) move.push([l.t, pos(l)]);
    const nx = q || l;
    const f = nx.dx > 0 ? 1 : nx.dx < 0 ? -1 : face ?? -1;
    if (f !== face) { flip.push([l.t, `transform:scaleX(${f})`]); face = f; }
    const s = q ? (q.leap ? 'leap' : (q.c === l.c && q.r === l.r ? 'sit' : 'run')) : 'sit';
    if (s !== stance) { pose.push([l.t, s]); stance = s; }
    if (l.leap) hop.push([l.t - 1, 'transform:none'], [l.t - .5, 'transform:translateY(-9px)'], [l.t, 'transform:none']);
  });
  move.push([T, pos(log.at(-1))]);
  css.push(keyframes('mv', move, T), keyframes('fl', flip, T), keyframes('hp', hop.concat([[T, 'transform:none']]), T));
  for (const s of ['run', 'leap', 'sit']) css.push(keyframes('s-' + s, [[0, `opacity:${pose[0][1] === s ? 1 : 0}`], ...pose.map(([t, q]) => [t, `opacity:${q === s ? 1 : 0}`])], T));
  const catBody = (id) => `<use href="#c-${id}" class="o"/><use href="#c-${id}"/>`;
  const cat = `<g style="${pos(log[0])};${use('mv')}"><g style="${use('hp')}"><g style="transform:scaleX(-1);${useStep('fl')}"><g transform="translate(-16 -20)" fill="${C.ink}">
<g style="opacity:0;${useStep('s-run')}"><g class="f0">${catBody('runA')}</g><g class="f1">${catBody('runB')}</g></g>
<g style="opacity:0;${useStep('s-leap')}">${catBody('leap')}</g><g style="${useStep('s-sit')}">${catBody('sit')}</g></g></g></g></g>`;

  // Counters: a column of values behind a one-line window
  const counter = (name, values, x, label, fill) => {
    const seq = [];
    values.forEach(([t, v]) => { if (!seq.length || seq.at(-1)[1] !== v) seq.push([t, v]); });
    css.push(keyframes(name, seq.map(([t], i) => [t, `transform:translateY(${-i * 24}px)`]), T));
    return `<text x="${x}" y="25" text-anchor="end">${label}</text><svg x="${x + 7}" y="7" width="44" height="22" overflow="hidden"><g style="${useStep(name)}">${seq.map(([, v], i) => `<text x="0" y="${18 + i * 24}" style="font-size:22px;fill:${fill}">${v}</text>`).join('')}</g></svg>`;
  };
  const hud = counter('q1', log.map((l) => [l.t, l.pocket]), 656, 'commits in pocket', C.green[4])
    + counter('q2', log.map((l) => [l.t, l.bugs.length]), 794, 'bugs left', C.ink);

  css.push('@keyframes f{50%{opacity:0}}@keyframes g{0%{opacity:0}50%{opacity:1}}.f0{animation:f .26s step-end infinite}.f1{opacity:0;animation:g .26s step-end infinite}.o{stroke:#0d1117;stroke-width:4px;stroke-linejoin:round}');
  const defs = `<defs>${Object.entries(CAT).filter(([k2]) => k2 !== 'sleep').map(([k2, r]) => `<path id="c-${k2}" d="${path(r, 2)}"/>`).join('')}<path id="b0" fill="${C.dim}" d="${path(BUG[0], 2)}"/><path id="b1" fill="${C.dim}" d="${path(BUG[1], 2)}"/><path id="pf" fill="${C.ink}" d="${path(PUFF, 2)}"/></defs>`;

  return svg({
    w: W, h: H,
    title: `${total} contributions in the last year, being defended by a cat`,
    desc: 'A pixel cat runs across the contribution calendar. It picks up commits from the green days and spends them pouncing on bugs.',
    css: css.join('\n'),
    body: `${defs}<text class="b" x="${X0}" y="25">${total} contributions in the last year</text>${hud}
${body.join('\n')}
${bugs.join('')}${cat}${puffs.join('')}
<text x="${X0}" y="${H - 15}">a bot is playing this round</text><text class="b" x="${W - 12}" y="${H - 15}" text-anchor="end">click to take over →</text>`,
  });
}
