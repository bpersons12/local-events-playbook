#!/usr/bin/env node
/* Back up, restore and migrate the shared picks. Run from the project folder (the one with wrangler.jsonc).
     node scripts/picks-data.mjs dump    --remote                         read-only; writes a JSON file
     node scripts/picks-data.mjs show    --file X.json                    versions in a dump, per person
     node scripts/picks-data.mjs restore --file X.json --remote [--names Emery,Drew] [--before 2030-01-05T18:00Z] [--exact] [--apply]
     node scripts/picks-data.mjs migrate --file X.json --remote [--apply]
   restore and migrate only print the plan until --apply is added. Use --local to rehearse against `wrangler dev` storage. */
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {homedir, tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

import {NAMES, EXPIRES} from '../config.js';
export {NAMES, EXPIRES};
const PICK_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:@[0-9]{1,2})?$/;
const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
export function parseV1(raw) {
  try {
    const r = JSON.parse(raw);
    return r && !(r.v > 1) && Array.isArray(r.ids) && Number.isSafeInteger(r.updatedAt) ? {...r, ids: r.ids.filter(x => typeof x === 'string' && PICK_ID.test(x))} : null; // like worker.js: a bad id is dropped, not the record
  } catch { return null; }
}

/* ---- pure steps: kv = {list() -> [{name, expiration}], getMany(names) -> {name: text|null}, putMany([{key, value, expiration}])} ---- */
export async function dump(kv, now = Date.now()) {
  const keys = await kv.list(), got = await kv.getMany(keys.map(k => k.name));
  const missing = keys.filter(k => typeof got[k.name] !== 'string').map(k => k.name);
  if (missing.length) throw new Error('listed but not readable, so this is not a full backup: ' + missing.join(', '));
  return {format: 1, takenAt: new Date(now).toISOString(), count: keys.length,
    pairs: keys.map(k => ({key: k.name, value: got[k.name], ...(k.expiration && {expiration: k.expiration})}))};
}
export function checkDump(d) {
  if (!d || d.format !== 1 || !Array.isArray(d.pairs) || d.pairs.length !== d.count) throw new Error('not a complete dump file');
  return d;
}
/* every readable version of one person's list, newest first */
export function versions(d, name) {
  return checkDump(d).pairs.filter(p => p.key === 'picks:v1:' + name || p.key.startsWith('hist:v1:' + name + ':'))
    .map(p => ({key: p.key, rec: parseV1(p.value)})).filter(x => x.rec).sort((a, b) => b.rec.updatedAt - a.rec.updatedAt);
}
/* updatedAt = now: phones ignore anything older than what they have seen.
   from = 0: phones add the restored list to their own and remove nothing. exact leaves it out, so junk the bug added can go too. */
export function planRestore(d, {names = NAMES, before = Infinity, exact = false, now = Date.now()} = {}) {
  for (const n of names) if (!NAMES.includes(n)) throw new Error('unknown name: ' + n);
  if (Number.isNaN(before)) throw new Error('--before is not a date');
  return names.map(name => {
    const v = versions(d, name).find(x => x.rec.updatedAt <= before);
    if (!v) return {name, source: null};
    return {name, source: v.key, ids: v.rec.ids, put: {key: 'picks:v1:' + name, expiration: EXPIRES,
      value: JSON.stringify({v: 1, ids: v.rec.ids, updatedAt: now, ...(!exact && {from: 0})})}};
  });
}
/* EXAMPLE v2 shape. Replace both functions with the real change; keep the pair, because idsOfV2 is what proves nothing was lost. */
export const toV2 = r => ({v: 2, picks: r.ids.map(k => { const [id, day] = k.split('@'); return day ? {id, day: +day} : {id}; }), updatedAt: r.updatedAt, from: r.from || 0});
export const idsOfV2 = r => r.picks.map(p => p.day ? p.id + '@' + p.day : p.id);
export function planMigrate(d) {
  return checkDump(d).pairs.filter(p => p.key.startsWith('picks:v1:')).map(p => {
    const r = parseV1(p.value);
    if (!r) throw new Error('unreadable record, restore it first: ' + p.key);
    const next = toV2(r);
    if (!same(idsOfV2(next), r.ids)) throw new Error('transform loses picks: ' + p.key);
    return {name: p.key.slice(9), source: p.key, ids: r.ids, put: {key: 'picks:v2:' + p.key.slice(9), expiration: EXPIRES, value: JSON.stringify(next)}};
  });
}
/* refuses while phones can still save; writes; reads back */
export async function apply(kv, plan) {
  const mode = ((await kv.getMany(['ctl:mode']))['ctl:mode'] || 'on').trim();
  if (mode === 'on') throw new Error('sync is still on: set ctl:mode to off first');
  const puts = plan.filter(p => p.put).map(p => p.put);
  if (!puts.length) throw new Error('nothing to write');
  await kv.putMany(puts);
  const back = await kv.getMany(puts.map(p => p.key)), bad = puts.filter(p => back[p.key] !== p.value).map(p => p.key);
  if (bad.length) throw new Error('read-back differs (can be KV delay: wait 2 minutes, dump and compare): ' + bad.join(', '));
  return puts.length;
}

/* ---- wrangler as the kv adapter ---- */
export function wranglerKV(where, binding = 'PICKS') {
  const cmd = process.env.WRANGLER_BIN ? ['node', process.env.WRANGLER_BIN] : ['npx', 'wrangler'];
  const run = (...a) => execFileSync(cmd[0], [...cmd.slice(1), 'kv', ...a, '--binding', binding, where],
    {encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'inherit'], env: {...process.env, WRANGLER_HIDE_BANNER: 'true'}});
  const json = out => JSON.parse(out.slice(out.search(/^[[{]/m)));
  const viaFile = (data, fn) => { // private temp folder, removed afterwards
    const dir = mkdtempSync(join(tmpdir(), 'picks-')), f = join(dir, 'data.json');
    try { writeFileSync(f, JSON.stringify(data), {mode: 0o600}); return fn(f); } finally { rmSync(dir, {recursive: true}); }
  };
  return {
    list: async () => json(run('key', 'list')),
    getMany: async names => {
      const out = {};
      for (let i = 0; i < names.length; i += 100) {
        const got = viaFile(names.slice(i, i + 100), f => json(run('bulk', 'get', f)));
        for (const k in got) out[k] = got[k] && typeof got[k] === 'object' ? got[k].value : got[k];
      }
      return out;
    },
    putMany: async pairs => { viaFile(pairs, f => run('bulk', 'put', f)); }
  };
}

async function main([cmd, ...rest]) {
  const opt = n => { const i = rest.indexOf('--' + n); return i < 0 ? null : rest[i + 1]; }, has = n => rest.includes('--' + n);
  const kv = () => { if (has('remote') === has('local')) throw new Error('say --remote or --local'); return wranglerKV(has('remote') ? '--remote' : '--local'); };
  const file = () => checkDump(JSON.parse(readFileSync(opt('file'), 'utf8')));
  if (cmd === 'dump') {
    const d = await dump(kv()), dir = opt('dir') || join(homedir(), 'Documents', 'picks-backups');
    mkdirSync(dir, {recursive: true});
    const f = join(dir, (has('local') ? 'local-' : 'picks-') + d.takenAt.replace(/[:.]/g, '-') + '.json');
    writeFileSync(f, JSON.stringify(d, null, 1), {mode: 0o600, flag: 'wx'});
    checkDump(JSON.parse(readFileSync(f, 'utf8')));
    console.log(f + '\n' + d.count + ' keys. ' + NAMES.map(n => { const v = versions(d, n); return n + ': ' + (v[0] ? v[0].rec.ids.length + ' picks, ' + v.length + ' versions' : 'none'); }).join('; '));
  } else if (cmd === 'show') {
    for (const n of NAMES) for (const v of versions(file(), n)) console.log(n.padEnd(7), new Date(v.rec.updatedAt).toISOString(), String(v.rec.ids.length).padStart(3), 'picks ', v.key);
  } else if (cmd === 'restore' || cmd === 'migrate') {
    const plan = cmd === 'migrate' ? planMigrate(file()) : planRestore(file(), {names: opt('names') ? opt('names').split(',') : NAMES,
      before: opt('before') ? Date.parse(opt('before')) : Infinity, exact: has('exact')});
    for (const p of plan) console.log(p.name.padEnd(7), p.source ? p.ids.length + ' picks from ' + p.source + ' -> ' + p.put.key : 'no version found, left alone');
    if (!has('apply')) return console.log('Plan only. Add --apply to write.');
    console.log('Wrote and checked ' + await apply(kv(), plan) + ' records.');
  } else throw new Error('use dump, show, restore or migrate');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).catch(e => { console.error('Stopped: ' + e.message); process.exit(1); });
