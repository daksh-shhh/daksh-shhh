// Shared look: near-black, bone, grey. Green is reserved for contributions.
import fs from 'node:fs';

export const C = {
  bg: '#0d1117', line: '#21262d', cell: '#161b22', dim: '#8b949e', ink: '#e2e2da',
  green: ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'],
};

const font = fs.readFileSync(new URL('../../docs/departure.woff2', import.meta.url)).toString('base64');

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const n = (x) => String(Math.round(x * 100) / 100);

// Images inside a README cannot load anything external, so the font travels with each file.
export function svg({ w, h, title, desc, css = '', body, frame = true }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}</title><desc id="d">${esc(desc)}</desc>
<style>@font-face{font-family:DM;src:url(data:font/woff2;base64,${font}) format("woff2")}
text{font:11px DM,ui-monospace,Menlo,Consolas,monospace;fill:${C.dim}}
.b{fill:${C.ink}}.u{font:13px -apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",Helvetica,Arial,sans-serif}
${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="6" fill="${C.bg}"${frame ? ` stroke="${C.line}"` : ''}/>
${body}
</svg>
`;
}

// One @keyframes block from [[time, css], ...], times in the same unit as total.
export function keyframes(name, frames, total) {
  const out = new Map();
  for (const [t, css] of frames) out.set(Math.min(100, Math.max(0, (t / total) * 100)).toFixed(3).replace(/\.?0+$/, ''), css);
  return `@keyframes ${name}{${[...out].map(([p, css]) => `${p}%{${css}}`).join('')}}`;
}

// 1-bit fills at four densities. Density carries the value, so no hue is needed.
export const dither = `
<pattern id="d1" width="4" height="4" patternUnits="userSpaceOnUse"><path fill="${C.ink}" d="M0 0h1.5v1.5h-1.5z"/></pattern>
<pattern id="d2" width="4" height="4" patternUnits="userSpaceOnUse"><path fill="${C.ink}" d="M0 0h1.6v1.6h-1.6zM2 2h1.6v1.6h-1.6z"/></pattern>
<pattern id="d3" width="4" height="4" patternUnits="userSpaceOnUse"><path fill="${C.ink}" d="M0 0h2v2h-2zM2 2h2v2h-2z"/></pattern>
<pattern id="d4" width="4" height="4" patternUnits="userSpaceOnUse"><path fill="${C.ink}" d="M0 0h4v4h-4z"/><path fill="${C.bg}" d="M1 1h1.6v1.6h-1.6z"/></pattern>`;
