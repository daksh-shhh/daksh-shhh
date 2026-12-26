// The last picture on the page: a year of weekly contributions as a mountain range.
// The front ridge is the real data on a linear scale. The two hazy ridges behind it are scenery.
import fs from 'node:fs';
import { CAT, path } from '../../docs/sprites.js';
import { svg, keyframes, C, n } from './svg.mjs';

const grain = fs.readFileSync(new URL('../grain.png', import.meta.url)).toString('base64');
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

export function rangeSvg({ days, total }) {
  const W = 840, H = 270, BASE = 226, TOP = 78;
  const weeks = [];
  for (const d of days) {
    const wd = new Date(d.date + 'T00:00:00Z').getUTCDay();
    if (!weeks.length || wd === 0) weeks.push({ date: d.date, sum: 0 });
    weeks.at(-1).sum += d.count;
  }
  const max = Math.max(1, ...weeks.map((w) => w.sum));
  const X = (i) => (i / (weeks.length - 1)) * (W - 58) + 12;
  const Y = (v) => BASE - (v / max) * (BASE - TOP);
  const pts = weeks.map((w, i) => [X(i), Y(w.sum)]);

  // Monotone curve through the points: smooth, but never higher than the real value.
  const m = pts.map((p, i) => {
    if (!i || i === pts.length - 1) return 0;
    const a = (p[1] - pts[i - 1][1]) / (p[0] - pts[i - 1][0]), b = (pts[i + 1][1] - p[1]) / (pts[i + 1][0] - p[0]);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  let d = `M0 ${BASE}L${n(pts[0][0])} ${n(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], h = (x1 - x0) / 3; d += `C${n(x0 + h)} ${n(y0 + m[i - 1] * h)} ${n(x1 - h)} ${n(y1 - m[i] * h)} ${n(x1)} ${n(y1)}`; }
  const ridge = d + `L${W} ${n(pts.at(-1)[1])}`;
  const at = (x) => {
    let i = 1; while (i < pts.length - 1 && pts[i][0] < x) i++;
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], h = x1 - x0, t = Math.min(1, Math.max(0, (x - x0) / h)), t2 = t * t, t3 = t2 * t;
    return y0 * (2 * t3 - 3 * t2 + 1) + m[i - 1] * h * (t3 - 2 * t2 + t) + y1 * (3 * t2 - 2 * t3) + m[i] * h * (t3 - t2);
  };

  const hill = (seed, lift, amp, len) => {
    let s = `M0 ${H}`;
    for (let x = 0; x <= W; x += 14) {
      const k = Math.pow(x / W, 1.5);
      s += `L${x} ${n(BASE - lift - k * amp * 1.2 - amp * .5 * (Math.sin(x / len + seed) + .5 * Math.sin(x / len * 2.3 + seed * 2.7)))}`;
    }
    return s + `L${W} ${H}z`;
  };

  // Label the tallest weeks, keeping labels apart
  const tops = [];
  for (const i of weeks.map((_, k) => k).sort((a, b) => weeks[b].sum - weeks[a].sum)) {
    if (weeks[i].sum < 2 || tops.length === 3) break;
    if (tops.every((j) => Math.abs(X(i) - X(j)) > 62)) tops.push(i);
  }
  const labels = tops.map((i) => {
    const x = Math.min(W - 40, Math.max(36, X(i))), y = Y(weeks[i].sum) - 34, dt = new Date(weeks[i].date + 'T00:00:00Z');
    return `<text x="${n(x)}" y="${n(y)}" text-anchor="middle" style="font-size:22px;fill:#fff">${weeks[i].sum}</text><text x="${n(x)}" y="${n(y + 13)}" text-anchor="middle" style="fill:#cfe0fb">${dt.getUTCDate()} ${MON[dt.getUTCMonth()]}</text>`;
  }).join('');
  let ticks = '', last = -1;
  weeks.forEach((w, i) => { const mo = +w.date.slice(5, 7) - 1; if (mo !== last && (last !== -1 || +w.date.slice(8) < 8) && X(i) < W - 30) ticks += `<text x="${n(X(i))}" y="${H - 14}" style="fill:#9fb4dc">${MON[mo]}</text>`; last = mo; });

  // The cat walks the ridge, then curls up at today
  const T = 34, WALK = 27, x0 = 24, x1 = W - 23, steps = 60, mv = [], pos = (x) => `transform:translate(${n(x)}px,${n(Math.min(at(x - 7), at(x), at(x + 7)) + 1.5)}px)`;
  for (let i = 0; i <= steps; i++) { const x = x0 + (x1 - x0) * i / steps; mv.push([WALK * i / steps, pos(x)]); }
  mv.push([T, pos(x1)]);
  const css = [
    keyframes('mv', mv, T),
    keyframes('go', [[0, 'opacity:0'], [.6, 'opacity:1'], [T - .8, 'opacity:1'], [T, 'opacity:0']], T),
    keyframes('up', [[0, 'opacity:1'], [WALK, 'opacity:0'], [T, 'opacity:0']], T), keyframes('dn', [[0, 'opacity:0'], [WALK, 'opacity:1'], [T, 'opacity:1']], T),
    '@keyframes f{50%{opacity:0}}@keyframes g{0%{opacity:0}50%{opacity:1}}.f0{animation:f .34s step-end infinite}.f1{opacity:0;animation:g .34s step-end infinite}',
    '@keyframes z{0%{opacity:0;transform:none}25%{opacity:1}100%{opacity:0;transform:translate(12px,-20px)}}.z{opacity:0;animation:z 3s linear infinite}',
    '@keyframes tw{50%{opacity:.15}}.tw{animation:tw 4s ease-in-out infinite}', `.o{stroke:#0b1430;stroke-width:4px;stroke-linejoin:round}`,
  ];
  const body = (id) => `<use href="#r-${id}" class="o"/><use href="#r-${id}"/>`;
  const cat = `<g style="${pos(x1)};animation:mv ${T}s linear infinite"><g style="animation:go ${T}s linear infinite"><g transform="translate(-16 -20)" fill="${C.ink}">
<g style="opacity:0;animation:up ${T}s step-end infinite"><g class="f0">${body('runA')}</g><g class="f1">${body('runB')}</g></g>
<g style="animation:dn ${T}s step-end infinite">${body('sleep')}${[0, 1, 2].map((k) => `<text class="z" x="32" y="6" style="fill:#fff;animation-delay:${k}s">z</text>`).join('')}</g></g></g></g>`;

  let rs = 7; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  const stars = Array.from({ length: 58 }, (_, i) => { const x = rnd() * W, y = rnd() * 120, s = rnd() < .2 ? 1.8 : 1.1; return `<rect${i % 4 ? '' : ` class="tw" style="animation-delay:-${n(rnd() * 4)}s"`} x="${n(x)}" y="${n(y)}" width="${s}" height="${s}" fill="${['#fff', '#cfe0fb', '#ffd2ec', '#b9f5d6'][i % 4]}" opacity="${n(.35 + rnd() * .6)}"/>`; }).join('');
  const peak = X(tops[0] ?? weeks.length - 1);

  return svg({
    w: W, h: H, title: `${total} contributions in the last year, week by week`,
    desc: `A mountain range at dawn. Each peak is a week of contributions${tops.length ? `; the tallest is ${weeks[tops[0]].sum}, in the week of ${weeks[tops[0]].date}` : ''}. A pixel cat walks along the ridge and falls asleep at today.`,
    css: css.join('\n'),
    body: `<defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#0b1026"/><stop offset=".3" stop-color="#122a78"/><stop offset=".55" stop-color="#1A57DF"/><stop offset=".74" stop-color="#678FF2"/><stop offset=".88" stop-color="#d9a3d8"/></linearGradient>
<radialGradient id="sun" gradientUnits="userSpaceOnUse" cx="${n(peak)}" cy="${BASE - 60}" r="250"><stop stop-color="#ffd9ee" stop-opacity=".85"/><stop offset=".3" stop-color="#f3a7d6" stop-opacity=".5"/><stop offset="1" stop-color="#8C5B8F" stop-opacity="0"/></radialGradient>
<linearGradient id="h1" x2="0" y2="1"><stop stop-color="#5a6fd8"/><stop offset="1" stop-color="#8C5B8F"/></linearGradient>
<linearGradient id="h2" x2="0" y2="1"><stop stop-color="#2c49b4"/><stop offset="1" stop-color="#5b4c96"/></linearGradient>
<linearGradient id="fr" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${TOP}" y2="${H}"><stop stop-color="#2f6cf0"/><stop offset=".35" stop-color="#1a45b4"/><stop offset=".68" stop-color="#101f58"/><stop offset="1" stop-color="#0b1026"/></linearGradient>
<linearGradient id="ed" gradientUnits="userSpaceOnUse" x1="0" x2="${W}" y1="0" y2="0"><stop stop-color="#678FF2"/><stop offset=".7" stop-color="#B8DDFB"/><stop offset="1" stop-color="#ffd0ea"/></linearGradient>
<pattern id="gr" width="112" height="112" patternUnits="userSpaceOnUse"><image width="112" height="112" href="data:image/png;base64,${grain}"/></pattern>
<clipPath id="cl"><rect width="${W}" height="${H}" rx="6"/></clipPath>
${['runA', 'runB', 'sleep'].map((k) => `<path id="r-${k}" d="${path(CAT[k], 2)}"/>`).join('')}</defs>
<g clip-path="url(#cl)"><rect width="${W}" height="${H}" fill="url(#sky)"/>${stars}<rect width="${W}" height="${H}" fill="url(#sun)"/>
<path d="${hill(2.2, 62, 40, 118)}" fill="#8ea6f5" opacity=".28"/><path d="${hill(1.3, 40, 46, 88)}" fill="url(#h1)" opacity=".5"/><path d="${hill(4.4, 18, 38, 57)}" fill="url(#h2)" opacity=".8"/>
<path d="${ridge}V${H}H0z" fill="url(#fr)"/><path d="${ridge}" fill="none" stroke="url(#ed)" stroke-width="6" opacity=".18"/><path d="${ridge}" fill="none" stroke="url(#ed)" stroke-width="1.6"/>
<rect width="${W}" height="${H}" fill="url(#gr)" opacity=".26"/></g>
<text x="16" y="27" style="fill:#fff">${total} contributions, week by week</text>${labels}${ticks}${cat}`,
  });
}
