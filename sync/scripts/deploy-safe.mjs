#!/usr/bin/env node
/* Deploy a new version without risking anyone's picks. Stops at the first problem.
     node scripts/deploy-safe.mjs <host>            test, back up KV, deploy, check the live site
     node scripts/deploy-safe.mjs <host> --paused   ctl:mode is off (see the runbook): 503 is the right answer
     node scripts/deploy-safe.mjs <host> --check    only check the live site; no deploy, no backup to compare with
   Open mode (normal): leave SYNC_KEY out of the environment. The API must answer without a key.
   Key mode: if the site has a SYNC_KEY secret, put the same key in the environment. It is sent to the site only and never printed.
   In both modes a call without the X-Picks header, or from another site, must be refused. */
import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {createInterface} from 'node:readline/promises';
import {fileURLToPath} from 'node:url';
import {NAMES, versions, checkDump} from './picks-data.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const backups = process.env.BACKUP_DIR || join(homedir(), 'Documents', 'picks-backups');
const args = process.argv.slice(2), has = n => args.includes('--' + n);
const host = (args.find(a => !a.startsWith('--')) || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
const base = (/^([\w-]+\.)*localhost(:|$)/.test(host) ? 'http://' : 'https://') + host;
const key = process.env.SYNC_KEY || '';
/* tests and wrangler never need the key */
const env = {...process.env}; delete env.SYNC_KEY;
const wrangler = process.env.WRANGLER_BIN ? [process.execPath, process.env.WRANGLER_BIN] : ['npx', 'wrangler'];
let deployed = false;

const step = m => console.log('\n== ' + m);
const run = (cmd, a, cwd) => { const r = spawnSync(cmd, a, {cwd, env, stdio: 'inherit'}); if (r.status !== 0) throw new Error(cmd.split('/').pop() + ' ' + a.slice(0, 3).join(' ') + ' failed'); };
const stop = m => { throw new Error(m); };
const count = d => Object.fromEntries(NAMES.map(n => { const v = versions(d, n).find(x => x.key.startsWith('picks:')); return [n, v ? v.rec.ids.length : 0]; }));
const total = c => Object.values(c).reduce((a, b) => a + b, 0);
const load = f => checkDump(JSON.parse(readFileSync(f, 'utf8')));

const dump = () => { // returns [file, counts]
  const out = execFileSync(process.execPath, [join(root, 'scripts/picks-data.mjs'), 'dump', '--remote', '--dir', backups], {cwd: root, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']});
  const file = out.split('\n')[0]; return [file, count(load(file))];
};
/* any list that got shorter, or went missing, stops the run */
function compare(before, now) {
  const line = NAMES.filter(n => now[n] < before[n]).map(n => n + ' ' + before[n] + ' to ' + now[n]);
  const a = NAMES.filter(n => before[n]).length, b = NAMES.filter(n => now[n]).length;
  console.log('Against the backup: people with picks ' + a + ' to ' + b + ', picks ' + total(before) + ' to ' + total(now));
  if (line.length) stop('PICKS ARE MISSING since the backup: ' + line.join(', ') + '. If that person just took a heart off, this is fine. If not, switch sync off and restore');
}
async function backup() {
  const before = existsSync(backups) ? readdirSync(backups).filter(f => /^picks-.*\.json$/.test(f)).sort() : [];
  const [file, now] = dump();
  console.log('Backup: ' + file + '\nPicks: ' + NAMES.map(n => n + ' ' + now[n]).join(', '));
  const last = before.length ? total(count(load(join(backups, before.at(-1))))) : 0;
  if (!total(now) && last) {
    console.log('This backup is empty, but the one before it had ' + last + ' picks. The namespace id in wrangler.jsonc may be wrong, or the picks are gone.');
    const rl = createInterface({input: process.stdin, output: process.stdout}), a = await rl.question('Type yes to deploy anyway: '); rl.close();
    if (a.trim() !== 'yes') stop('not deployed');
  }
  return now;
}

const get = (path, headers) => fetch(base + path, {headers, cache: 'no-store', signal: AbortSignal.timeout(15000)});
/* setting or deleting the secret takes about 45 seconds to reach every location, so a 401 or 503 right after may only mean "not yet".
   Retry every 5 seconds for up to 90 seconds, saying so once. PICKS_RETRY_EVERY_MS and PICKS_RETRY_FOR_MS exist for the test. */
const HDR = {'X-Picks': '1'}, AUTH = key ? {...HDR, Authorization: 'Bearer ' + key} : HDR;
async function picksAnswer() {
  const every = +process.env.PICKS_RETRY_EVERY_MS || 5000, until = Date.now() + (+process.env.PICKS_RETRY_FOR_MS || 90000);
  let r = await get('/api/picks', AUTH), said = false;
  while ((r.status === 401 || r.status === 503) && Date.now() < until) {
    if (r.status === 503 && has('paused')) break;
    if (!said) { console.log('Waiting for the ' + (key ? 'new key' : 'removed key') + ' to take effect (up to 90 seconds)'); said = true; }
    await new Promise(d => setTimeout(d, every)); r = await get('/api/picks', AUTH);
  }
  if (!key && r.status === 401) stop('the site still asks for a key. If that is not wanted, run `npx wrangler secret delete SYNC_KEY`, wait a minute and run --check again');
  if (said && (r.status === 401 || r.status === 503) && !has('paused')) stop(!key ? 'the site still answers ' + r.status + ' after 90 seconds. If ctl:mode is off, use --paused. If not, wait a minute and run --check again' : 'the site still answers ' + r.status + ' with the key after 90 seconds. The key may be wrong, or not live yet. Wait a minute and run --check again');
  return r;
}
async function check(before) {
  let r;
  const refused = async (what, headers, status, error) => {
    const x = await get('/api/picks', headers), e = await x.json().catch(() => ({}));
    if (x.status !== status || e.error !== error) stop('/api/picks ' + what + ' should answer ' + status + ' ' + error + ', not ' + x.status + ' ' + (e.error || ''));
  };
  await refused('without the X-Picks header', {}, 403, 'header');
  await refused('from another site', {...AUTH, Origin: 'https://other-site.example'}, 403, 'origin');
  if (key) await refused('without the key', HDR, 401, 'key');
  r = await picksAnswer();
  if (has('paused')) {
    const e = await r.json().catch(() => ({}));
    if (r.status !== 503 || e.error !== 'paused') stop('sync should be paused (503), but the API answered ' + r.status);
    console.log('API: paused, as expected'); if (before) compare(before, dump()[1]); return;
  }
  const j = r.status === 200 ? await r.json().catch(() => null) : null;
  if (!j || !j.ok || !NAMES.every(n => j.people && n in j.people)) stop('/api/picks answered ' + r.status + (r.status === 503 ? '. If ctl:mode is off, use --paused' : ''));
  const now = Object.fromEntries(NAMES.map(n => [n, j.people[n] ? j.people[n].ids.length : 0]));
  console.log('API: ' + (key ? 'key mode, 401 without the key and 200 with it' : 'open mode, 200 with no key') + '. Refused: no header, other sites. Picks: ' + NAMES.map(n => n + ' ' + now[n]).join(', '));
  if (before) compare(before, now);
}

try {
  if (!host) stop('give the host, for example <worker>.<subdomain>.workers.dev');
  if (has('check')) { await check(); console.log('\nAll good.'); process.exit(0); }
  if (readFileSync(join(root, 'wrangler.jsonc'), 'utf8').includes('<KV_NAMESPACE_ID>')) stop('paste the KV namespace id into wrangler.jsonc first');
  step('Tests');
  run(process.execPath, ['tests/test-worker.mjs'], root);
  step('Back up KV'); const before = await backup();
  step('Deploy');
  deployed = true; // from here on a failure may have left a new version live
  run(wrangler[0], [...wrangler.slice(1), 'deploy'], root);
  step('Check ' + base); await check(before);
  console.log('\nDeployed and checked.');
} catch (e) {
  console.error('\nStopped: ' + e.message);
  if (deployed) console.error('To go back to the version before: npx wrangler rollback\nTo freeze sync first: npx wrangler kv key put ctl:mode off --binding PICKS --remote\nRolling back never changes saved picks.');
  process.exit(1);
}
