/* The Worker in Node, with a fake KV. Run: node tests/test-worker.mjs */
import nodeCrypto from 'node:crypto'; import {pathToFileURL} from 'node:url';
if (!crypto.subtle.timingSafeEqual) crypto.subtle.timingSafeEqual = (a, b) => nodeCrypto.timingSafeEqual(new Uint8Array(a), new Uint8Array(b)); // built in on Workers
const {EXPIRES} = await import('../config.js');
const file = new URL('../worker.js', import.meta.url).pathname;
let copies = 0; const fresh = async () => (await import(pathToFileURL(file).href + '?copy=' + ++copies)).default; // its own rate-limit counters, like a new running copy
let worker = await fresh();
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', m); };
const KEY = 'localtestkey', sleep = ms => new Promise(r => setTimeout(r, ms));
let ipN = 0;
function kv(o = {}) {
  const m = new Map(), last = new Map(); let frozen = null;
  return {m, reads: 0, writes: 0, freeze() { frozen = new Map(m); }, thaw() { frozen = null; },
    async get(keys) { this.reads += keys.length; if (o.down) throw new Error('down'); return new Map(keys.map(k => [k, (frozen || m).get(k) || null])); },
    async put(k, v, opt) { if (o.perSecond && Date.now() - (last.get(k) || 0) < 1000) throw new Error('429'); last.set(k, Date.now()); this.writes++; this.opt = opt; m.set(k, v); }};
}
const call = (env, method, path, {key = KEY, body, headers = {}, ip = 'ip' + ++ipN} = {}) => worker.fetch(new Request('https://x.test' + path, {method, body, duplex: 'half',
  headers: {'X-Picks': '1', ...(key && {Authorization: 'Bearer ' + key}), 'CF-Connecting-IP': ip, ...(body && {'Content-Type': 'application/json'}), ...headers}}), env);
const pk = (ids, base = [], baseAt = 0) => JSON.stringify({ids, base, baseAt});

/* ---- Worker ---- */
{ const PICKS = kv(), env = {PICKS, SYNC_KEY: KEY};
  let r = await call(env, 'GET', '/api/picks'), j = await r.json();
  ok(r.status === 200 && Object.keys(j.people).join() === 'Alex,Blake,Casey,Drew,Emery' && Object.values(j.people).every(x => x === null), 'GET: five names, all empty');
  ok(r.headers.get('Cache-Control') === 'no-store' && !r.headers.get('Access-Control-Allow-Origin'), 'no-store, and no cross-origin access');
  r = await call(env, 'PUT', '/api/picks/Emery', {body: pk(['a-b@23', 'c'])}); j = await r.json();
  const at = j.people.Emery.updatedAt;
  ok(r.status === 200 && j.people.Emery.ids.join() === 'a-b@23,c' && at > 0, 'PUT saves and answers with everyone');
  ok([...PICKS.m.keys()].join() === 'picks:v1:Emery' && Object.keys(JSON.parse(PICKS.m.get('picks:v1:Emery'))).join() === 'v,ids,updatedAt,from,snapAt' && PICKS.opt.expiration === EXPIRES, 'only ids and times are stored, under the first name, and they expire');
  j = await (await call(env, 'PUT', '/api/picks/Emery', {body: pk(['c'], ['a-b@23', 'c'], at)})).json();
  ok(j.people.Emery.ids.join() === 'c' && j.people.Emery.updatedAt > at, 'a removed pick is removed');
  const w = PICKS.writes; await call(env, 'PUT', '/api/picks/Emery', {body: pk(['c'], ['c'], j.people.Emery.updatedAt)});
  ok(PICKS.writes === w, 'saving the same list again costs no write');
  r = await call(env, 'PUT', '/api/picks/Emery', {body: pk([], ['c'], j.people.Emery.updatedAt)});
  ok((await r.json()).people.Emery.ids.join() === 'c', 'the last pick is not removed without confirm');
  r = await call(env, 'PUT', '/api/picks/Emery', {body: JSON.stringify({ids: [], base: ['c'], baseAt: j.people.Emery.updatedAt, confirm: true})});
  ok((await r.json()).people.Emery.ids.length === 0, 'the last pick can be tapped off');
  const st = async (...a) => { const x = await call(env, ...a), b = await x.json(); return x.status + ' ' + b.error + (x.headers.get('Allow') || ''); };
  const reads = PICKS.reads;
  ok(await st('GET', '/api/picks', {key: 'localwrongkey'}) === '401 key' && await st('GET', '/api/picks', {key: ''}) === '401 key', 'wrong or missing key: 401');
  ok(await st('PUT', '/api/picks/Sis', {key: 'localwrongkey', body: pk(['a'])}) === '401 key', 'names are not checked before the key');
  ok(await st('PUT', '/api/picks/Sis', {body: pk(['a'])}) === '400 name' && await st('PUT', '/api/picks/emery', {body: pk(['a'])}) === '400 name', 'unknown name: 400');
  ok(await st('PUT', '/api/picks/Emery', {body: '{"ids":['}) === '400 bad_json' && await st('PUT', '/api/picks/Emery', {body: 'null'}) === '400 bad_picks', 'malformed JSON: 400');
  for (const [b, m] of [['{"ids":"a","base":[],"baseAt":0}', 'ids not a list'], [pk(['A b']), 'bad id'], [pk(['x@123']), 'a day number that is too long'], [pk(['<img>']), 'markup'], [pk(['a'.repeat(49)]), 'long id'],
    [pk(Array.from({length: 301}, (_, i) => 'a' + i)), 'too many ids'], ['{"ids":[],"base":[],"baseAt":-1}', 'bad time'], ['{"ids":[],"base":[],"baseAt":0,"note":"hi"}', 'an extra field']]) ok(await st('PUT', '/api/picks/Emery', {body: b}) === '400 bad_picks', '400: ' + m);
  ok(await st('PUT', '/api/picks/Emery', {body: 'x'.repeat(40000)}) === '413 too_big', 'oversized body: 413');
  const big = new ReadableStream({start(c) { for (let i = 0; i < 40; i++) c.enqueue(new Uint8Array(1000)); c.close(); }});
  ok(await st('PUT', '/api/picks/Emery', {body: big}) === '413 too_big', 'oversized body with no length header: 413');
  ok(await st('PUT', '/api/picks/Emery', {body: pk([]), headers: {'Content-Type': 'text/plain'}}) === '415 type', 'not JSON: 415');
  ok(await st('POST', '/api/picks/Emery', {body: pk([])}) === '405 methodPUT' && await st('DELETE', '/api/picks/Emery') === '405 methodPUT' && await st('PUT', '/api/picks', {body: pk([])}) === '405 methodGET', 'other methods: 405 with Allow');
  ok(await st('GET', '/api/other') === '404 not_found' && await st('GET', '/api/picks/') === '404 not_found', 'other paths: 404');
  ok(await st('GET', '/api/picks', {headers: {'Sec-Fetch-Site': 'cross-site'}}) === '403 origin' && await st('GET', '/api/picks', {headers: {'Sec-Fetch-Site': 'same-site'}}) === '403 origin' && await st('GET', '/api/picks', {headers: {Origin: 'https://evil.test'}}) === '403 origin', 'other sites: 403');
  ok(PICKS.reads === reads, 'no refused request reaches KV');
  const codes = []; for (let i = 0; i < 65; i++) codes.push((await call(env, 'GET', '/api/picks', {ip: 'busy'})).status);
  ok(codes.slice(0, 60).every(c => c === 200) && codes.slice(60).every(c => c === 429) && (await call(env, 'GET', '/api/picks', {ip: 'calm'})).status === 200, 'more than 60 a minute from one address: 429, others unaffected');
  ok((await call({PICKS, SYNC_KEY: 'short'}, 'GET', '/api/picks', {key: 'short'})).status === 503 && (await call({PICKS, SYNC_KEY: 'short'}, 'GET', '/api/picks', {key: ''})).status === 503, 'a very short key is a mistake: 503, never open');
  const log = console.error; console.error = () => {}; ok((await call({PICKS: kv({down: true}), SYNC_KEY: KEY}, 'GET', '/api/picks')).status === 503, 'KV down: 503'); console.error = log; }
{ const PICKS = kv({perSecond: true}), env = {PICKS, SYNC_KEY: KEY};
  const [a, b] = [await call(env, 'PUT', '/api/picks/Drew', {body: pk(['a'])}), await call(env, 'PUT', '/api/picks/Drew', {body: pk(['a', 'b'], ['a'], 1)})];
  ok(a.status === 200 && b.status === 200 && JSON.parse(PICKS.m.get('picks:v1:Drew')).ids.join() === 'a,b', 'two quick saves: the second waits for KV\u2019s one write a second'); }
{ const PICKS = kv(), env = {PICKS, SYNC_KEY: KEY};
  let j = await (await call(env, 'PUT', '/api/picks/Drew', {body: pk(['a'])})).json(); PICKS.freeze(); PICKS.m.clear();
  PICKS.thaw(); PICKS.m.set('picks:v1:Drew', JSON.stringify({ids: ['old'], updatedAt: 5, from: 0}));
const at = j.people.Drew.updatedAt, late = confirm => call(env, 'PUT', '/api/picks/Drew', {body: JSON.stringify({ids: ['a', 'b'], base: ['a'], baseAt: at, confirm})}).then(r => r.json());
  j = await late(false); ok(j.people.Drew.ids.join() === 'old,a,b', 'KV answers with an old copy: nothing stored is dropped without confirm');
  PICKS.m.set('picks:v1:Drew', JSON.stringify({ids: ['old'], updatedAt: 5, from: 0})); j = await late(true);
  ok(j.people.Drew.ids.join() === 'a,b' && [...PICKS.m.keys()].some(k => k.startsWith('hist:v1:Drew')), 'with confirm it builds on what the device already saw, and the old copy is kept'); }

/* ---- open mode: no SYNC_KEY secret ---- */
for (const [label, extra] of [['no secret', {}], ['empty secret', {SYNC_KEY: ''}]]) {
  worker = await fresh(); const PICKS = kv(), env = {PICKS, ...extra}, o = {key: ''}, st = async (m, u, x) => { const r = await call(env, m, u, {...o, ...x}), b = await r.json(); return r.status + ' ' + (b.error || 'ok'); };
  ok(await st('GET', '/api/picks') === '200 ok' && await st('PUT', '/api/picks/Drew', {body: pk(['a'])}) === '200 ok' && await st('GET', '/api/picks', {key: 'an-old-link-key'}) === '200 ok', label + ': reads and saves need no key, and an old key is ignored');
  const reads = PICKS.reads, writes = PICKS.writes, body = pk(['b']);
  ok(await st('GET', '/api/picks', {headers: {'X-Picks': ''}}) === '403 header' && await st('PUT', '/api/picks/Drew', {body, headers: {'X-Picks': '0'}}) === '403 header', label + ': no X-Picks header, 403');
  for (const h of [{Origin: 'https://evil.test'}, {Origin: 'null'}, {Origin: 'http://x.test'}, {'Sec-Fetch-Site': 'cross-site'}, {'Sec-Fetch-Site': 'same-site'}, {'Sec-Fetch-Site': 'none'}, {'Sec-Fetch-Site': 'same-origin', Origin: 'https://evil.test'}, {'Sec-Fetch-Site': 'cross-site', Origin: 'https://x.test'}])
    ok(await st('GET', '/api/picks', {headers: h}) === '403 origin' && await st('PUT', '/api/picks/Drew', {body, headers: h}) === '403 origin', label + ': refused ' + JSON.stringify(h));
  ok(await st('PUT', '/api/picks/Drew', {body, headers: {'Sec-Fetch-Site': 'same-origin', Origin: 'https://x.test'}}) === '200 ok', label + ': the page itself is accepted');
  const pre = await call(env, 'OPTIONS', '/api/picks/Drew', {key: '', headers: {'X-Picks': '', Origin: 'https://evil.test', 'Access-Control-Request-Method': 'PUT', 'Access-Control-Request-Headers': 'x-picks,content-type'}});
  ok(pre.status === 405 && ![...pre.headers.keys()].some(k => k.startsWith('access-control')), label + ': a CORS preflight gets 405 and no CORS headers');
  ok(await st('PUT', '/api/picks/Sis', {body}) === '400 name' && await st('PUT', '/api/picks/Drew', {body: '{'}) === '400 bad_json' && await st('PUT', '/api/picks/Drew', {body: pk(['<b>'])}) === '400 bad_picks' && await st('PUT', '/api/picks/Drew', {body: 'x'.repeat(40000)}) === '413 too_big', label + ': names, ids, JSON and size are still checked');
  ok(PICKS.reads === reads + 6 && PICKS.writes >= writes, label + ': no refused call reached KV');
}
{ worker = await fresh(); const PICKS = kv(), env = {PICKS}, codes = [];
  for (let i = 0; i < 65; i++) codes.push((await call(env, 'GET', '/api/picks', {key: '', ip: '2001:db8:1:2::' + i.toString(16)})).status);
  ok(codes.filter(c => c === 200).length === 60 && (await call(env, 'GET', '/api/picks', {key: '', ip: '2001:db8:1:3::1'})).status === 200, 'open: one IPv6 /64 counts as one address');
  worker = await fresh(); const puts = [];
  for (let i = 0; i < 70; i++) puts.push((await call(env, 'PUT', '/api/picks/' + ['Alex', 'Blake', 'Casey', 'Drew', 'Emery'][i % 5], {key: '', body: pk(['n' + i])})).status);
  ok(puts.slice(0, 60).every(c => c === 200) && puts.slice(60).every(c => c === 429) && (await call(env, 'GET', '/api/picks', {key: ''})).status === 200, 'open: after 60 saves a minute from many addresses, saves get 429 and reads still work'); }
{ worker = await fresh(); const PICKS = kv(), env = {PICKS}, ids = ['a', 'b', 'c', 'd'], put = b => call(env, 'PUT', '/api/picks/Emery', {key: '', body: JSON.stringify(b)}).then(r => r.json());
  await put({ids, base: [], baseAt: 0}); let j = await put({ids: [], base: ids, baseAt: Date.now() + 9e9});
  ok(j.people.Emery.ids.length === 4 && JSON.parse(PICKS.m.get('picks:v1:Emery')).ids.length === 4, 'open: a wipe without confirm, with a forged time, removes nothing');
  j = await put({ids: [], base: ids, baseAt: 0, confirm: true}); const h = [...PICKS.m.keys()].filter(k => k.startsWith('hist:v1:Emery:'));
  ok(j.people.Emery.ids.length === 0 && h.length === 1 && JSON.parse(PICKS.m.get(h[0])).ids.join() === 'a,b,c,d', 'open: a wipe WITH confirm goes through (a person with a script can do this), and the old list is in history first');
  PICKS.m.set('ctl:mode', 'off'); ok((await call(env, 'GET', '/api/picks', {key: ''})).status === 503 && (await call(env, 'PUT', '/api/picks/Emery', {key: '', body: pk(['a'])})).status === 503, 'open: the off switch still stops everything'); }
worker = await fresh();

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
