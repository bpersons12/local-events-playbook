import {NAMES, EXPIRES} from './config.js';

/* Shared picks sync for a static page. Only /api/* reaches this file (run_worker_first in wrangler.example.jsonc).
   GET /api/picks          everyone's picks
   PUT /api/picks/<Name>   {ids, base, baseAt, confirm}: save one person's list, then answer with everyone's picks
   KV: picks:v1:<Name> = {v, ids, updatedAt, from, snapAt}   one per person
       hist:v1:<Name>:<time> = the record as it was before a change
       ctl:mode = on (or absent) | readonly (saves refused) | off (everything refused). Works without a deploy.
   Open mode: with no SYNC_KEY secret, anyone who has the address can read and change these small lists.
   They can reach nothing else. A save that drops a pick first copies the old list to hist: for 14 days
   (scripts/restore-safe.sh puts it back). With the secret set, every call needs the key. See README.md, "Open mode". */
const PICK_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:@[0-9]{1,2})?$/; // same rule as the page
const MAX_IDS = 300, MAX_ID = 48, MAX_BODY = 32768;
const MIN_KEY = 12;             // a shorter secret is a mistake: refuse everything, never fall back to open
const PER_MINUTE = 60;          // per address and per running copy of this Worker, so approximate
const SAVES_PER_MINUTE = 60;    // everyone together, per running copy: the free plan allows 1,000 KV writes a day
const HIST_TTL = 14 * 86400;    // history copies last two weeks
const SNAP_EVERY = 600000;      // a save that only adds is copied at most once per person per 10 minutes
const SCHEMA = 1;
const MODE_KEY = 'ctl:mode';
const keyOf = name => 'picks:v1:' + name;

const reply = (status, body, extra) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...extra
  }
});
const fail = (status, error, extra) => reply(status, {ok: false, error}, extra);

/* counts only, never request data; cleared every minute so it cannot grow */
let windowAt = 0, hits = new Map(), savesAt = 0, saves = 0;
/* one IPv6 customer holds a whole /64, so those addresses count as one */
function addressOf(ip) {
  if (!ip.includes(':')) return ip;
  const [a, b] = ip.split('::').map(x => x.split(':').filter(Boolean));
  return (b ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b] : a).slice(0, 4).join(':');
}
function tooMany(ip, now) {
  if (now - windowAt >= 60000 || hits.size > 5000) { windowAt = now; hits = new Map(); }
  const n = (hits.get(ip) || 0) + 1;
  hits.set(ip, n);
  return n > PER_MINUTE;
}

function tooManySaves(now) {
  if (now - savesAt >= 60000) { savesAt = now; saves = 0; }
  return ++saves > SAVES_PER_MINUTE;
}

const sha = s => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
async function keyOk(request, secret) {
  const m = /^Bearer (\S{1,600})$/.exec(request.headers.get('Authorization') || '');
  if (!m) return false;
  const [a, b] = await Promise.all([sha(m[1]), sha(secret)]); // equal lengths, as timingSafeEqual needs
  return crypto.subtle.timingSafeEqual(a, b);
}

/* Browsers: only this page. Another site cannot add X-Picks without a CORS preflight, and OPTIONS gets a 405 with no
   CORS headers, so the browser never sends the real call. This stops other sites, not a person with a script. */
function sameOrigin(request, url) {
  const site = request.headers.get('Sec-Fetch-Site'), origin = request.headers.get('Origin');
  return (!site || site === 'same-origin') && (!origin || origin === url.origin);
}

/* the body as text, or null once it passes MAX_BODY bytes */
async function readBody(request) {
  if (Number(request.headers.get('Content-Length')) > MAX_BODY) return null;
  if (!request.body) return '';
  const reader = request.body.getReader(), dec = new TextDecoder();
  let size = 0, out = '';
  for (;;) {
    const {done, value} = await reader.read();
    if (done) return out + dec.decode();
    size += value.byteLength;
    if (size > MAX_BODY) { await reader.cancel(); return null; }
    out += dec.decode(value, {stream: true});
  }
}

const validIds = v => Array.isArray(v) && v.length <= MAX_IDS &&
  v.every(x => typeof x === 'string' && x.length <= MAX_ID && PICK_ID.test(x));
function validBody(b) {
  return !!b && typeof b === 'object' && !Array.isArray(b) &&
    Object.keys(b).every(k => k === 'ids' || k === 'base' || k === 'baseAt' || k === 'confirm') &&
    validIds(b.ids) && validIds(b.base) && Number.isSafeInteger(b.baseAt) && b.baseAt >= 0;
}

/* last write wins per pick: what is stored, plus what this device added, minus what it removed since `base` */
function mergePicks(stored, mine, base) {
  const m = new Set(mine), b = new Set(base);
  return [...new Set([...stored.filter(x => m.has(x) || !b.has(x)), ...mine.filter(x => !b.has(x))])];
}

/* most of a list, or all of it, in one save: a bug until the phone says each heart was tapped off (confirm) */
const bigDrop = (lost, had) => lost > 0 && lost === had || lost > 1 && lost * 2 > had;
/* one unreadable record must not take down the others */
function parseRecord(raw) {
  try {
    const r = JSON.parse(raw);
    if (!r || r.v > SCHEMA || !Array.isArray(r.ids) || !Number.isSafeInteger(r.updatedAt)) return null;
    return {...r, ids: r.ids.filter(x => validIds([x]))};
  } catch { return null; }
}
function isNewer(raw) { try { return JSON.parse(raw).v > SCHEMA; } catch { return false; } }

async function readAll(env) {
  const raw = await env.PICKS.get([MODE_KEY, ...NAMES.map(keyOf)], {cacheTtl: 30});
  const people = {};
  for (const n of NAMES) people[n] = parseRecord(raw.get(keyOf(n)) || null);
  return {people, raw, mode: (raw.get(MODE_KEY) || 'on').trim()};
}
const slowDown = () => fail(429, 'slow_down', {'Retry-After': '60'});
const paused = () => fail(503, 'paused', {'Retry-After': '60'});

/* KV takes one write a second per key; a second try covers two quick saves */
async function write(env, name, record) {
  const put = () => env.PICKS.put(keyOf(name), JSON.stringify(record), {expiration: EXPIRES});
  try { await put(); } catch {
    await new Promise(done => setTimeout(done, 1100));
    await put();
  }
}

async function savePicks(request, env, name) {
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get('Content-Type') || '')) return fail(415, 'type');
  const text = await readBody(request);
  if (text === null) return fail(413, 'too_big');
  let body;
  try { body = JSON.parse(text); } catch { return fail(400, 'bad_json'); }
  if (!validBody(body)) return fail(400, 'bad_picks');

  const {people, raw, mode} = await readAll(env), cur = people[name], old = raw.get(keyOf(name)), now = Date.now();
  if (mode !== 'on' || isNewer(old)) return paused(); // older code never overwrites a newer format
  const baseAt = Math.min(body.baseAt, now);
  // KV can answer with an old copy: if this device has already seen a newer one, build on that instead
  const fresh = !!cur && cur.updatedAt >= baseAt;
  const stored = fresh ? cur.ids : body.base;
  let ids = mergePicks(stored, body.ids, body.base);
  // judged against what KV holds, never only against what the phone says it held
  const had = cur ? cur.ids : [], lost = list => list.filter(x => !ids.includes(x)).length;
  // keep them: the answer then puts them back on the phone
  if (body.confirm !== true && (bigDrop(lost(had), had.length) || bigDrop(lost(stored), stored.length))) ids = [...new Set([...had, ...stored, ...ids])];
  if (ids.length > MAX_IDS) return fail(400, 'bad_picks');
  if (!fresh || ids.length !== cur.ids.length || !ids.every(x => cur.ids.includes(x))) {
    if (tooManySaves(now)) return slowDown(); // the phone keeps the pick and tries again
    const from = Math.max(cur ? cur.updatedAt : 0, baseAt); // the copy this one was built on
    // copy the old text aside before replacing it, every time a pick would go; if the copy fails, nothing is replaced
    const snap = !!old && (!cur || lost(had) > 0 || now - (cur.snapAt || 0) >= SNAP_EVERY);
    if (snap) await env.PICKS.put('hist:v1:' + name + ':' + new Date(now).toISOString(), old, {expirationTtl: HIST_TTL});
    people[name] = {v: SCHEMA, ids, updatedAt: Math.max(now, from + 1), from, snapAt: snap ? now : cur && cur.snapAt || 0};
    await write(env, name, people[name]);
  }
  return reply(200, {ok: true, people});
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const one = /^\/api\/picks\/([A-Za-z]{1,20})$/.exec(url.pathname);
    if (url.pathname !== '/api/picks' && !one) return fail(404, 'not_found');
    const allow = one ? 'PUT' : 'GET';
    if (request.method !== allow) return fail(405, 'method', {Allow: allow});
    if (!sameOrigin(request, url)) return fail(403, 'origin');
    if (request.headers.get('X-Picks') !== '1') return fail(403, 'header');
    if (tooMany(addressOf(request.headers.get('CF-Connecting-IP') || 'local'), Date.now())) return slowDown();
    const key = env.SYNC_KEY || ''; // empty: open mode
    if (!env.PICKS || key && key.length < MIN_KEY) return fail(503, 'not_set_up');
    try {
      if (key && !await keyOk(request, key)) return fail(401, 'key');
      if (!one) {
        const {people, mode} = await readAll(env);
        return mode === 'on' || mode === 'readonly' ? reply(200, {ok: true, people}) : paused();
      }
      if (!NAMES.includes(one[1])) return fail(400, 'name');
      return await savePicks(request, env, one[1]);
    } catch (e) {
      console.error(JSON.stringify({at: 'picks api', error: e && e.message})); // no names, picks or key
      return fail(503, 'unavailable', {'Retry-After': '60'}); // includes the KV daily limits
    }
  }
};
