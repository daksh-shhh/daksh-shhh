import { svg, C, n, esc, dither } from './svg.mjs';

const DAY = 864e5;
const day = (s) => Date.parse(s + 'T00:00:00Z');
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

// One square per merged pull request, stacked by the week it was opened.
export function internshipSvg({ weeks }) {
  const W = 840, S = 11, G = 3, X0 = 186, CW = 64, base = 156, H = 208;
  const total = weeks.reduce((a, w) => a + w.bagel + w.termy, 0);
  const out = [`<text class="b" x="16" y="62" style="font-size:44px">${total}</text><text x="17" y="82">pull requests</text><text x="17" y="96">merged since October</text>
<rect x="17" y="${base - 26}" width="${S}" height="${S}" fill="${C.ink}"/><text x="35" y="${base - 17}">Bagel</text>
<rect x="17" y="${base - 9}" width="${S}" height="${S}" fill="url(#d3)"/><text x="35" y="${base}">Termy</text>`];
  let k = 0;
  weeks.forEach((w, i) => {
    const x = X0 + i * CW, d = new Date(day(w.of));
    for (let j = 0; j < w.bagel + w.termy; j++) {
      const col = Math.floor(j / 7), row = j % 7;
      out.push(`<rect class="in${i === weeks.length - 1 ? ' nw' : ''}" style="animation-delay:${n(k++ * .045)}s" x="${x + col * (S + G)}" y="${base - 11 - row * (S + G)}" width="${S}" height="${S}" fill="${j < w.bagel ? C.ink : 'url(#d3)'}"/>`);
    }
    if (!w.what.length) out.push(`<rect x="${x}" y="${base - 2}" width="${S}" height="2" fill="#30363d"/>`);
    out.push(`<text x="${x}" y="${base + 16}">${d.getUTCDate()} ${MON[d.getUTCMonth()]}</text>`);
    w.what.forEach((t, j) => out.push(`<text class="b" x="${x}" y="${base + 30 + j * 13}">${esc(t)}</text>`));
  });
  return svg({ w: W, h: H, title: `${total} merged pull requests at LockedIn`,
    desc: weeks.filter((w) => w.what.length).map((w) => `Week of ${w.of}: ${w.bagel} for Bagel, ${w.termy} for Termy, ${w.what.join(' ')}`).join('. '),
    css: '@keyframes in{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:none}}.in{animation:in .35s cubic-bezier(.2,.7,.2,1) both}',
    body: `<defs>${dither}</defs>${out.join('\n')}` });
}

export function languagesSvg(langs) {
  const total = Object.values(langs).reduce((a, b) => a + b, 0);
  let rows = Object.entries(langs).sort((a, b) => b[1] - a[1]);
  if (rows.length > 6) rows = [...rows.slice(0, 5), ['Other', rows.slice(5).reduce((a, r) => a + r[1], 0)]];
  const W = 840, X0 = 152, X1 = W - 74, Y0 = 42, RH = 26, H = Y0 + rows.length * RH + 14;
  const max = rows[0][1];
  const body = rows.map(([name, v], i) => {
    const w = Math.max(3, (v / max) * (X1 - X0)), y = Y0 + i * RH, d = `style="animation-delay:${n(i * 0.09)}s"`;
    // Solid, then thinning out in steps, then a hard end so the length stays readable.
    const steps = [['url(#d4)', .34], ['url(#d3)', .6], ['url(#d2)', .82]];
    let at = 0; const parts = [];
    for (const [f, k] of steps) { const s = Math.round(w * at / 4) * 4, e = Math.round(w * k / 4) * 4; if (e > s) parts.push(`<rect x="${X0 + s}" y="${y}" width="${e - s}" height="12" fill="${f}"/>`); at = k; }
    parts.push(`<rect x="${X0 + Math.round(w * at / 4) * 4}" y="${y}" width="${n(Math.max(0, w - Math.round(w * at / 4) * 4))}" height="12" fill="url(#d1)"/>`);
    parts.push(`<rect x="${n(X0 + w - 3)}" y="${y - 1}" width="3" height="14" fill="${C.ink}"/>`);
    const pct = (v / total) * 100;
    return `<text class="u b" x="14" y="${y + 11}">${esc(name)}</text><g class="gr" ${d} shape-rendering="crispEdges">${parts.join('')}</g><text class="b" x="${n(X0 + w + 10)}" y="${y + 10}">${pct >= 10 ? Math.round(pct) : pct.toFixed(1)}%</text>`;
  }).join('\n');
  return svg({
    w: W, h: H, title: 'Languages in my public repositories, by size of code',
    desc: rows.map(([k, v]) => `${k} ${((v / total) * 100).toFixed(1)}%`).join(', '),
    css: '@keyframes gr{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}.gr{animation:gr 1.1s cubic-bezier(.2,.7,.2,1) both}',
    body: `<defs>${dither}</defs><text x="14" y="24">share of code in my public repositories</text>${body}`,
  });
}

export function buttonSvg(label) {
  const w = 26 + label.length * 7, h = 30;
  return svg({ w, h, title: label, desc: `Link: ${label}`, frame: false,
    body: `<path d="M4 1h${w - 8}v2h2v2h1v${h - 10}h-1v2h-2v2h-${w - 8}v-2h-2v-2h-1v-${h - 10}h1v-2h2z" fill="#161b22" stroke="#30363d" shape-rendering="crispEdges"/><text class="b" x="13" y="19">${esc(label)}</text>` });
}
