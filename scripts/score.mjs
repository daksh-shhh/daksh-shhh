// Turns an issue titled "score: 1230" into a line on the profile.
// Anyone can open an issue, so the title is only ever read as data: it has to match one
// pattern exactly or nothing happens. Scores are on the honour system. It is a cat game.
import fs from 'node:fs';

const ROOT = new URL('../', import.meta.url);
const SCORES = new URL('data/scores.json', ROOT), README = new URL('README.md', ROOT);
const MAX = 20000, KEEP = 5;

export function parse(event) {
  const m = /^score: ([1-9]\d{0,4})$/.exec(event.issue?.title ?? '');
  const user = event.issue?.user?.login ?? '';
  if (!m || +m[1] > MAX || +m[1] % 5 !== 0 || !/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(user)) return null;
  return { user, score: +m[1] };
}

export function add(scores, { user, score }, date) {
  const old = scores.find((s) => s.user.toLowerCase() === user.toLowerCase());
  if (old && old.score >= score) return { scores, best: old.score };
  const next = scores.filter((s) => s !== old).concat({ user, score, date }).sort((a, b) => b.score - a.score || a.date.localeCompare(b.date));
  return { scores: next.slice(0, 50), best: score };
}

export function table(scores) {
  if (!scores.length) return 'Nobody is on the board yet. The first score goes here.';
  return ['| | Player | Score | |', '|--:|:--|--:|:--|',
    ...scores.slice(0, KEEP).map((s, i) => `| ${i + 1} | [${s.user}](https://github.com/${s.user}) | ${s.score} | ${s.date} |`)].join('\n');
}

export function place(readme, scores) {
  return readme.replace(/(<!-- scores:start -->)[\s\S]*?(<!-- scores:end -->)/, `$1\n\n${table(scores)}\n\n$2`);
}

if (process.argv[1] && import.meta.url.endsWith('/' + process.argv[1].split(/[\\/]/).pop())) {
  const entry = parse(JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')));
  let reply = 'That title is not a score. The game fills it in for you when a round ends.';
  if (entry) {
    const res = add(JSON.parse(fs.readFileSync(SCORES, 'utf8')), entry, new Date().toISOString().slice(0, 10));
    fs.writeFileSync(SCORES, JSON.stringify(res.scores, null, 2) + '\n');
    fs.writeFileSync(README, place(fs.readFileSync(README, 'utf8'), res.scores));
    const rank = res.scores.findIndex((s) => s.user === entry.user) + 1;
    reply = res.best > entry.score ? `Good round, but your best is still ${res.best}.`
      : rank && rank <= KEEP ? `${entry.score}. You are number ${rank}, and your name is on the profile.`
      : `${entry.score}. Not in the top ${KEEP} yet. The cat believes in you.`;
  }
  if (process.env.REPLY_FILE) fs.writeFileSync(process.env.REPLY_FILE, reply);
  console.log(reply);
}
