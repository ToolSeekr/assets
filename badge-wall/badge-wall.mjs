#!/usr/bin/env node
// Badge Wall by ToolSeekr, for coding agents. Makes the same scrolling wall as
// https://toolseekr.com/badge-wall, on your own machine. No account, no API.
//
// It downloads the Badge Wall page's own code and directory list from
// jsDelivr, so the wall it makes is the one people get from the page.
//
// Usage (Node 18 or newer):
//   node badge-wall.mjs --list
//       prints every directory: id, name, the domain a listing link must be on
//   node badge-wall.mjs [options] <id>=<listing link> [<id>=<listing link> ...] > wall.html
//       e.g. node badge-wall.mjs --theme light toolseekr=https://toolseekr.com/tool/my-tool fazier=https://fazier.com/launches/my-tool
//
// Options:
//   --theme light|dark|default   badge style: light for a light site, dark for a dark one (default: dark)
//   --bg <#hex|transparent>      wall background (default: #040128)
//   --speed 1-100                scroll speed (default: 75, same as the page)
//   --size <px>                  badge height (default: 45)
//
// Rules: include toolseekr=https://toolseekr.com/tool/<slug> if the tool is
// listed on ToolSeekr; keep the "Badge Wall by ToolSeekr" line in the output;
// put the output in the HTML the server sends (footer), not in a script.
// Full instructions: https://toolseekr.com/list-my-tool.txt
import vm from 'node:vm';

const BASE = process.env.BADGE_WALL_BASE || 'https://cdn.jsdelivr.net/gh/ToolSeekr/assets/badge-wall/';
const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i === -1 ? fallback : args[i + 1]; };
const fail = (msg) => { console.error(msg); process.exit(1); };

const get = async (file) => {
  const r = await fetch(BASE + file);
  if (!r.ok) fail(`Could not download ${BASE + file} (${r.status}).`);
  return r.text();
};
const [appJs, listJson] = await Promise.all([get('app.js'), get('directories.json')]);
const directories = JSON.parse(listJson);

if (args.includes('--list')) {
  for (const d of directories) console.log(`${d.id}\t${d.name}\t${d.domain}`);
  process.exit(0);
}

const pairs = args.filter((a, i) => /^[a-z0-9-]+=https?:\/\//i.test(a) && !String(args[i - 1] || '').startsWith('--'));
if (!pairs.length) fail('Give at least one <id>=<listing link>. Run with --list to see the ids.');

// The page's own controls, read through a stand-in document.
const values = { iconSize: opt('size', '45'), padding: '40', borderRadius: '15', spacing: '20', animationSpeed: opt('speed', '75') };
const noop = () => {};
const ctx = vm.createContext({
  console: { log: noop, warn: noop, error: noop }, setTimeout, clearTimeout, URL, URLSearchParams,
  document: { readyState: 'loading', addEventListener: noop, getElementById: (id) => (id in values ? { value: values[id] } : null), querySelectorAll: () => [], querySelector: () => null },
  window: { addEventListener: noop, matchMedia: () => ({ matches: false }) }, navigator: {}, localStorage: { getItem: () => null, setItem: noop },
  fetch: async () => ({ ok: false }),
});
vm.runInContext(appJs, ctx);

const ids = [];
const inputs = {};
for (const p of pairs) {
  const at = p.indexOf('=');
  const id = p.slice(0, at).toLowerCase();
  const link = p.slice(at + 1);
  const d = directories.find((x) => x.id === id);
  if (!d) fail(`Unknown directory id "${id}". Run with --list to see the ids.`);
  ctx.__check = [link, d.domain];
  const v = vm.runInContext('validateDirectoryURL(__check[0], __check[1])', ctx);
  if (v && v.valid === false) fail(`${id}: ${v.warning || 'link is not on ' + d.domain}`);
  ids.push(id);
  inputs[id] = link;
}

ctx.__state = { directories, ids, inputs, theme: opt('theme', 'dark'), bg: opt('bg', '#040128') };
const html = vm.runInContext(`
  directories = __state.directories;
  selectedDirectories = new Set(__state.ids);
  allDirectoryInputs = __state.inputs;
  currentTheme = __state.theme;
  currentBg = __state.bg;
  generateBadgeWallHTML();
`, ctx);
process.stdout.write(html.trim() + '\n');
