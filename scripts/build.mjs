// Redraws everything that depends on live data. No dependencies.
//   node scripts/build.mjs            fetch from GitHub (needs GITHUB_TOKEN), then draw
//   node scripts/build.mjs --offline  draw from the data already in the repository
import fs from 'node:fs';
import { calendarSvg } from './lib/calendar.mjs';
import { rangeSvg } from './lib/range.mjs';
import { yearSvg } from './lib/year.mjs';
import { internshipSvg, languagesSvg, buttonSvg } from './lib/charts.mjs';

const ROOT = new URL('../', import.meta.url);
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, ROOT), 'utf8'));
const write = (f, s) => fs.writeFileSync(new URL(f, ROOT), typeof s === 'string' ? s : JSON.stringify(s) + '\n');
const USER = process.env.PROFILE_USER || process.env.GITHUB_REPOSITORY_OWNER || 'daksh-shhh';

async function fetchLive() {
  const query = `query($u:String!){user(login:$u){
    contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}}
    repositories(first:100,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC){nodes{name languages(first:20){edges{size node{name}}}}}}}`;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'content-type': 'application/json', 'user-agent': USER },
    body: JSON.stringify({ query, variables: { u: USER } }),
  });
  const json = await res.json();
  if (!json.data?.user) throw new Error('GitHub said: ' + JSON.stringify(json.errors || json));
  const cal = json.data.user.contributionsCollection.contributionCalendar;
  const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
  const days = cal.weeks.flatMap((w) => w.contributionDays).map((d) => [d.date, d.contributionCount, LEVEL[d.contributionLevel]]);
  write('docs/calendar.json', { user: USER, updated: days.at(-1)[0], total: cal.totalContributions, days });
  const langs = {};
  for (const r of json.data.user.repositories.nodes) {
    if (r.name === USER) continue; // this repository would mostly be counting itself
    for (const e of r.languages.edges) langs[e.node.name] = (langs[e.node.name] || 0) + e.size;
  }
  if (Object.keys(langs).length) write('data/languages.json', langs);
}

if (!process.argv.includes('--offline')) await fetchLive();

const cal = read('docs/calendar.json');
const days = cal.days.map(([date, count, level]) => ({ date, count, level }));
write('assets/calendar.svg', calendarSvg({ days, total: cal.total }));
// GitHub only hands over the last twelve months, so past days are kept here for the year poster.
const history = { ...(fs.existsSync(new URL('data/history.json', ROOT)) ? read('data/history.json') : {}), ...Object.fromEntries(days.filter((d) => d.count).map((d) => [d.date, d.count])) };
write('data/history.json', history);
write('assets/year.svg', yearSvg(read('data/year.json'), history));
write('assets/internship.svg', internshipSvg(read('data/internship.json')));
write('assets/languages.svg', languagesSvg(read('data/languages.json')));
for (const b of ['portfolio', 'linkedin', 'email', 'x', 'instagram']) write(`assets/link-${b}.svg`, buttonSvg(b));
write('assets/range.svg', rangeSvg({ days, total: cal.total }));
console.log(`Drawn for ${cal.user}: ${cal.total} contributions, up to ${cal.updated}`);
