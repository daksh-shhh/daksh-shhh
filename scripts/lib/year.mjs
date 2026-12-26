// The year as a poster: one slow wash of light behind twelve windows. Months with nothing in them stay dark.
import fs from 'node:fs';
import { C, n, esc } from './svg.mjs';

const b64 = (f) => fs.readFileSync(new URL('../' + f, import.meta.url)).toString('base64');
const face = (name, file, weight, style = 'normal') => `@font-face{font-family:${name};font-weight:${weight};font-style:${style};src:url(data:font/woff2;base64,${b64('fonts/' + file)}) format("woff2")}`;
export const cinema = () => face('PF', 'playfair-italic.woff2', 500, 'italic') + face('MS', 'montserrat-500.woff2', 500) + face('MS', 'montserrat-700.woff2', 700);
const NAMES = 'January February March April May June July August September October November December'.split(' ');
const SPARK = 'M0-5.5C.5-1.4 1.4-.5 5.5 0 1.4.5.5 1.4 0 5.5-.5 1.4-1.4.5-5.5 0-1.4-.5-.5-1.4 0-5.5z';

export function yearSvg({ year, months, before }, counts) {
  const W = 840, GAP = 9, COLS = 3, TW = (W - GAP * (COLS - 1)) / COLS, TH = 218, LAST = 122;
  const H = 4 * (TH + GAP) + LAST;
  const lit = [], dark = [], ink = [];
  const max = Math.max(1, ...Object.values(counts));

  for (let k = 0; k < 12; k++) {
    const mo = 12 - k, events = months[mo] || [];
    const x = (k % COLS) * (TW + GAP), y = Math.floor(k / COLS) * (TH + GAP), on = events.length > 0;
    (on ? lit : dark).push(`<rect x="${n(x)}" y="${y}" width="${n(TW)}" height="${TH}" rx="6"/>`);
    ink.push(`<text class="m" x="${n(x + 17)}" y="${y + 46}"${on ? '' : ' opacity=".42"'}>${NAMES[mo - 1]}</text>`);

    // Day dots, Sunday to Saturday. Brighter means more contributions; a spark is a day something happened.
    const first = new Date(Date.UTC(year, mo - 1, 1)).getUTCDay(), len = new Date(Date.UTC(year, mo, 0)).getUTCDate();
    const marks = new Set(events.flatMap((e) => e.days || [])), P = 8, gx = x + TW - 17 - 6 * P - 2, gy = y + 19;
    for (let d = 1; d <= len; d++) {
      const i = first + d - 1, dx = gx + (i % 7) * P, dy = gy + Math.floor(i / 7) * P, v = counts[`${year}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`] || 0;
      if (marks.has(d)) ink.push(`<path class="k" style="animation-delay:-${(d * 0.37) % 3}s" transform="translate(${n(dx)} ${dy})" d="${SPARK}" fill="#fff"/>`);
      else ink.push(`<circle cx="${n(dx)}" cy="${dy}" r="${v ? n(1.9 + 1.1 * Math.sqrt(v / max)) : 1.15}" fill="#fff" opacity="${v ? n(.6 + .4 * Math.sqrt(v / max)) : on ? .36 : .2}"/>`);
    }
    const y0 = y + TH - 19 - (events.length - 1) * 34;
    events.forEach((e, i) => ink.push(`<text class="t" x="${n(x + 18)}" y="${y0 + i * 34 - 15}">${esc(e.what)}</text><text class="h" x="${n(x + 18)}" y="${y0 + i * 34}">${esc(e.how)}</text>`));
  }
  const by = 4 * (TH + GAP);
  lit.push(`<rect y="${by}" width="${W}" height="${LAST}" rx="6"/>`);
  ink.push(`<text class="m" x="17" y="${by + 46}">2025 and before</text>`);
  const bw = [186, 222, 196, 0];
  let bx = 18;
  before.forEach((e, i) => { ink.push(`<text class="t" x="${bx}" y="${by + LAST - 34}">${esc(e.what)}</text><text class="h" x="${bx}" y="${by + LAST - 19}">${esc(e.how)}</text>`); bx += bw[i] ?? 200; });

  const all = Object.keys(months).map(Number).sort((a, b) => b - a);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
<title id="t">${year}, month by month, newest first</title>
<desc id="d">${esc(all.map((m) => `${NAMES[m - 1]}: ${months[m].map((e) => `${e.what}, ${e.how}`).join('; ')}`).join('. '))}</desc>
<style>${cinema()}
.m{font:italic 500 35px PF,"Playfair Display",Georgia,serif;fill:#fff;font-variant-numeric:lining-nums;letter-spacing:-.01em}.t{font:700 13.5px MS,Montserrat,system-ui,sans-serif;fill:#fff}.h{font:500 12px MS,Montserrat,system-ui,sans-serif;fill:#fff;opacity:.86}
.k{animation:k 3s ease-in-out infinite}@keyframes k{50%{opacity:.35}}
.l{animation:l 30s steps(300) infinite alternate}@keyframes l{to{transform:translate(-70px,-46px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<defs><clipPath id="c">${lit.join('')}</clipPath>
<pattern id="g" width="112" height="112" patternUnits="userSpaceOnUse"><image width="112" height="112" href="data:image/png;base64,${b64('grain.png')}"/></pattern>
<linearGradient id="s" x2="0" y2="1"><stop stop-color="#06070c" stop-opacity=".34"/><stop offset=".34" stop-color="#06070c" stop-opacity=".12"/><stop offset="1" stop-color="#06070c" stop-opacity=".62"/></linearGradient></defs>
<g fill="${C.bg}" stroke="${C.line}">${dark.join('')}</g>
<g clip-path="url(#c)"><image class="l" width="${W + 80}" height="${H + 56}" preserveAspectRatio="none" href="data:image/webp;base64,${b64('year-light.webp')}"/>
<g fill="url(#s)">${lit.join('')}</g><rect width="${W}" height="${H}" fill="url(#g)" opacity=".3"/></g>
${ink.join('\n')}
</svg>
`;
}
