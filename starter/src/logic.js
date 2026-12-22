/* LOGIC: pure functions (no DOM). Unit-tested with node. Needs DAYS, TYPES, AREAS, ALIASES from data.js */
const STORE_KEY = 'trip.saved.v1';
const FAMILY_KEY = 'trip.family.v1';
const USER_KEY = 'trip.user.v1';
/* PLACEHOLDER: the fixed list of people who pick. Replace with your group's first names (unique, no punctuation). The LAST name is also the fallback if you want an "Other" entry. */
const USERS = ['Alex', 'Blake', 'Casey', 'Drew'];
/* optional nicknames that map to a USERS entry, lower-case letters only */
const NEAR = {alexander: 'Alex', lex: 'Alex'};
/* one of the five names (case-insensitive, a few obvious near matches) or null */
function matchUser(n) {
  const k = String(n == null ? '' : n).toLowerCase().replace(/[^a-z]/g, '');
  if (!k) return null;
  const u = USERS.find(x => x.toLowerCase() === k);
  return u || NEAR[k] || null;
}
/* daylight walks and sights listed for "any" day: shown inside each day's own area, saved per day as slug@day */
const DAYLIGHT_DAYS = ['22', '23', '24', '27'];
const isAnyDaylight = it => !!it.d && it.d.includes('any') && it.d.length === 1 && (it.part === 'am' || it.part === 'mid' || it.y === 'out' || /daylight/i.test(it.w || ''));
const LATE_AFTER = '21:30';

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toMin = t => { if (!t) return null; const m = /^(\d\d):(\d\d)$/.exec(t); return m ? (+m[1]) * 60 + (+m[2]) : null; };
const dayInfo = k => DAYS.find(d => d.k === k);
/* plain label beside the date; a day's own "s" text in data.js comes first */
const DAY_LABELS = {}; // optional plain label beside a date, e.g. {'23': 'Big dinner'}
const dayLabel = d => d.s || DAY_LABELS[d.k] || '';
const typeInfo = k => TYPES.find(t => t.k === k);
const areaInfo = k => AREAS.find(a => a.k === k);
const explicitDays = it => it.d.filter(x => x !== 'any');
const isMulti = it => explicitDays(it).length > 1;

function itemLate(it) {
  if (typeof it.late === 'boolean') return it.late;
  return !!(it.e && it.e > LATE_AFTER && !it.flex);
}
function itemEndsEarly(it) { return !itemLate(it) && !!it.e && it.e <= LATE_AFTER; }

function phones(it) {
  if (!it.ph) return [];
  if (typeof it.ph === 'string') return [{label: '', num: it.ph, href: telHref(it.ph)}];
  return it.ph.map(p => ({label: p[0], num: p[1], href: telHref(p[1])}));
}
function telHref(n) { const dg = String(n).replace(/\D/g, ''); return dg.length >= 10 ? 'tel:+1' + dg.slice(-10) : ''; }
function mapsUrl(it) { const q = it.addr || it.where; return q ? 'https://maps.apple.com/?q=' + encodeURIComponent(q) : ''; }

/* Tags: only what changes what the reader does. Priority order, max two. */
function rowTags(it) {
  const t = [];
  if (it.call || (it.c === 'l' && it.cta)) t.push('Call first');
  if (it.book) t.push('Book ahead');
  if (it.c === 'l') t.push('Unconfirmed');
  return t.slice(0, 2);
}
function badgeList(it) { return rowTags(it).map(t => ({cls: t === 'Call first' ? 'call' : t === 'Book ahead' ? 'book' : 'low', t})); }
/* part of day by start time: morning before 11:00, midday 11:00 to 15:59, evening 16:00 on */
function dayPart(it) {
  const m = toMin(it.s); if (m === null) return it.part === 'am' ? 'morning' : (it.part === 'mid' || isAnyDaylight(it)) ? 'midday' : 'none';
  return m < 660 ? 'morning' : m < 960 ? 'midday' : 'evening';
}
const DAY_PARTS = [['morning', 'Morning'], ['midday', 'Midday'], ['evening', 'Evening'], ['none', 'Time not listed']];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/* "Checked Dec 18, 2026" from the evidence string, or '' when it has no date */
function checkedText(ev) {
  const s = String(ev || '');
  let m = /(\d{4})-(\d\d)-(\d\d)/.exec(s);
  if (m) return 'Checked ' + MON[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1];
  m = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{1,2})\b/.exec(s);
  if (m) return 'Checked ' + m[1] + ' ' + (+m[2]) + ', 2026';
  return '';
}

const fmt = t => { const m = toMin(t); if (m === null) return ''; const h = Math.floor(m / 60), mm = m % 60; return ((h + 11) % 12 + 1) + (mm ? ':' + String(mm).padStart(2, '0') : '') + (h < 12 ? ' am' : ' pm'); };
const timeCol = it => it.s ? fmt(it.s) + (itemLate(it) && it.e ? ' to ' + fmt(it.e) : '') : (it.w || 'Time not listed');

/* ---- save keys: "slug" for single-day or any-day items, "slug@23" for one chosen day of a multi-day item ---- */
function saveKey(it, day) { return ((isMulti(it) || isAnyDaylight(it)) && day && day !== 'any') ? it.id + '@' + day : it.id; }
function parseKey(key) { const i = String(key).indexOf('@'); return i < 0 ? {id: key, day: null} : {id: key.slice(0, i), day: key.slice(i + 1)}; }
function resolveKey(key, items) {
  const p = parseKey(key);
  let id = p.id;
  if (ALIASES[id]) id = ALIASES[id];
  const item = items.find(e => e.id === id);
  if (!item) return null;
  let day = p.day;
  const ex = explicitDays(item);
  if (day && !item.d.includes(day) && !(isAnyDaylight(item) && DAYLIGHT_DAYS.includes(day))) return null;
  if (!day) day = ex.length ? ex[0] : 'any';
  return {key, item, day, needsDay: !p.day && ex.length > 1};
}

/* ---- ordering ---- */
function cmpTime(a, b) {
  const x = toMin(a.s), y = toMin(b.s);
  if (x === null && y === null) return a.t.localeCompare(b.t);
  if (x === null) return 1; if (y === null) return -1;
  return x - y || a.t.localeCompare(b.t);
}
function picksFor(items, day) { return items.filter(e => e.rank && e.rank[day]).sort(cmpTime); }
function moreFor(items, day) { const pk = new Set(picksFor(items, day).map(e => e.id)); return items.filter(e => e.d.includes(day) && !pk.has(e.id)).sort(cmpTime); }

/* ---- live music: every item flagged mus in data.js for that day, any area, by time (nearer area first on a tie) ---- */
const areaRank = it => AREAS.findIndex(a => a.k === it.a);
function musicFor(items, day) {
  return items.filter(e => e.mus && e.d.includes(day)).sort((a, b) => { const x = toMin(a.s), y = toMin(b.s); return x === y ? areaRank(a) - areaRank(b) || cmpTime(a, b) : cmpTime(a, b); });
}
/* genre and end time for a music row. For a meal with music the listed end is the kitchen's, not the band's, so it is left out. */
function musicMeta(it) {
  const out = [];
  if (it.genre) out.push(it.genre[0].toUpperCase() + it.genre.slice(1));
  if (it.e && it.y !== 'food' && !musicLate(it)) out.push('ends ' + fmt(it.e));
  return out;
}
function musicLate(it) { return it.y !== 'food' && (it.late === true || (!!it.e && (it.e > LATE_AFTER || it.e < it.s))); }

/* ---- calendar for a list of save keys ---- */
/* A clash only matters between two things with a fixed start (a show, a game, a set).
   Dinner, lights, museums, arcades and long open-house music are drop-in, so they are never flagged. */
const FIXED_TYPES = ['trivia', 'music', 'shows', 'movies', 'sports'];
function isFixedTime(it) {
  const s = toMin(it.s), e = toMin(it.e);
  return s !== null && !it.flex && FIXED_TYPES.includes(it.y) && (e === null || e - s <= 210);
}
function overlapsOf(entries) {
  const iv = entries.map(en => {
    if (!isFixedTime(en.item)) return null;
    const s = toMin(en.item.s), e = toMin(en.item.e); return [s, e !== null ? e : s + 60];
  });
  entries.forEach((en, i) => {
    en.overlaps = [];
    if (!iv[i]) return;
    entries.forEach((o, j) => { if (i !== j && iv[j] && iv[i][0] < iv[j][1] && iv[j][0] < iv[i][1]) en.overlaps.push(o.item.t); });
  });
}
function calendarFor(keys, items) {
  const groups = DAYS.map(d => ({day: d.k, entries: []}));
  const unknown = [];
  const seen = new Set();
  keys.forEach(k => {
    if (seen.has(k)) return; seen.add(k);
    const r = resolveKey(k, items);
    if (!r) { unknown.push(k); return; }
    groups.find(g => g.day === r.day).entries.push({key: k, item: r.item, day: r.day, needsDay: r.needsDay});
  });
  groups.forEach(g => { g.entries.sort((a, b) => cmpTime(a.item, b.item)); overlapsOf(g.entries); });
  return {groups: groups.filter(g => g.entries.length), unknown};
}

/* ---- sharing ---- */
function cleanName(n) { return String(n || '').replace(/[:\n\r,]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24); }
function shareCode(name, keys) { return 'TRIP1:' + cleanName(name) + ':' + keys.join(','); }
/* name is one of the five (or null when the sender is not one of them); raw keeps what was written */
function parseShareAll(text) {
  const out = []; const re = /TRIP1:([^:\n\r]{0,40}):([A-Za-z0-9@,\-_.]*)/g; let m;
  while ((m = re.exec(String(text || '')))) out.push({name: matchUser(m[1]), raw: cleanName(m[1]) || 'Someone', keys: m[2].split(',').filter(Boolean)});
  return out;
}
const picksText = n => n + (n === 1 ? ' pick' : ' picks');
/* what a paste will do: one entry per person (their last message wins), plus what could not be used */
function importPlan(text) {
  const by = new Map(), unknown = [];
  parseShareAll(text).forEach(p => {
    if (!p.name) { if (!unknown.includes(p.raw)) unknown.push(p.raw); return; }
    by.delete(p.name); by.set(p.name, [...new Set(p.keys)]);
  });
  const all = [...by].map(([name, keys]) => ({name, keys}));
  return {added: all.filter(p => p.keys.length), empty: all.filter(p => !p.keys.length).map(p => p.name), unknown};
}
const listText = lists => lists.map(l => l.name + ' (' + picksText(l.keys.length) + ')').join(', ');
function importLine(plan) {
  const out = [];
  if (plan.added.length) out.push('Added ' + listText(plan.added) + '.');
  if (plan.empty.length) out.push('No picks in the text from ' + plan.empty.join(', ') + '.');
  if (plan.unknown.length) out.push('Skipped ' + plan.unknown.join(', ') + ': the name must be ' + USERS.slice(0, -1).join(', ') + ' or ' + USERS[USERS.length - 1] + '.');
  return out.join(' ');
}
function parseShare(text) { return parseShareAll(text)[0] || null; }
/* Text to paste straight into Claude. First line names the sender, one line per pick, last line is the code. */
function readableText(name, keys, items, dateStr) {
  const cal = calendarFor(keys, items);
  const who = cleanName(name) || 'me';
  const out = ['FAMILY PICKS from ' + who + (dateStr ? ', ' + dateStr : '')];
  cal.groups.forEach(g => {
    g.entries.forEach(en => {
      const it = en.item; const town = townOf(it); const v = String(it.where || '').split(',')[0].trim();
      const place = v && v !== town ? v + ', ' + town : town;
      out.push(dayInfo(g.day).n + ' | ' + timeCol(it) + ' | ' + it.t + ' | ' + place + ' | id:' + en.key);
    });
  });
  cal.unknown.forEach(k => out.push('not on this version | id:' + k));
  out.push('CODE: ' + shareCode(name, keys));
  return out.join('\n');
}

/* town for a row: last part of "where" when it looks like a town, else the area name */
function townOf(it) {
  const parts = String(it.where || '').split(',').map(x => x.trim()).filter(Boolean);
  let last = parts.length > 1 ? parts[parts.length - 1].replace(/\s+(RI|R\.I\.|MA|CT)$/i, '') : '';
  if (!last || /\d/.test(last) || /^(RI|MA|CT)$/i.test(last)) last = areaInfo(it.a).ab;
  return last;
}

/* ---- family merge ---- */
function mergeFamily(lists, items) {
  const byKey = new Map(); const unknownMap = new Map();
  lists.forEach(L => {
    new Set(L.keys).forEach(k => {
      const r = resolveKey(k, items);
      if (!r) { if (!unknownMap.has(k)) unknownMap.set(k, []); unknownMap.get(k).push(L.name); return; }
      const canon = r.item.id + (r.needsDay ? '' : (parseKey(k).day ? '@' + parseKey(k).day : ''));
      if (!byKey.has(canon)) byKey.set(canon, {key: canon, item: r.item, day: r.day, names: [], needsDay: r.needsDay});
      const en = byKey.get(canon); if (!en.names.includes(L.name)) en.names.push(L.name);
    });
  });
  const groups = DAYS.map(d => ({day: d.k, entries: []}));
  byKey.forEach(en => groups.find(g => g.day === en.day).entries.push(en));
  groups.forEach(g => { g.entries.sort((a, b) => b.names.length - a.names.length || cmpTime(a.item, b.item)); });
  return {
    groups: groups.filter(g => g.entries.length), total: USERS.length,
    waiting: USERS.filter(u => !lists.some(l => l.name === u && l.keys.length)),
    unknown: [...unknownMap].map(([key, names]) => ({key, names})),
    shared: [...byKey.values()].filter(e => e.names.length > 1).sort((a, b) => b.names.length - a.names.length || cmpTime(a.item, b.item))
  };
}

/* ---- storage with in-memory fallback ---- */
function createStore(getStorage) {
  const mem = {};
  let ok = true; let onFail = null;
  function read(key) {
    try { const st = getStorage(); const v = st.getItem(key); if (v !== null) { mem[key] = v; return v; } } catch (e) { ok = false; }
    return mem[key] !== undefined ? mem[key] : null;
  }
  function write(key, val) {
    mem[key] = val;
    try { getStorage().setItem(key, val); } catch (e) { if (ok) { ok = false; } if (onFail) onFail(); }
  }
  function load(key, dflt) { try { const v = read(key); return v ? JSON.parse(v) : dflt; } catch (e) { return dflt; } }
  let me = load(STORE_KEY, {name: '', ids: [], updated: 0});
  if (!me || !Array.isArray(me.ids)) me = {name: '', ids: [], updated: 0};
  let user = matchUser(read(USER_KEY)) || matchUser(me.name);
  let fam = load(FAMILY_KEY, {lists: []});
  if (!fam || !Array.isArray(fam.lists)) fam = {lists: []};
  const saveMe = () => { me.updated = Date.now(); write(STORE_KEY, JSON.stringify(me)); };
  const saveFam = () => write(FAMILY_KEY, JSON.stringify(fam));
  return {
    isOk: () => ok, probe: () => { try { const st = getStorage(); st.setItem('trip.probe', '1'); st.removeItem('trip.probe'); } catch (e) { ok = false; } return ok; }, onFail: f => { onFail = f; },
    name: () => user || '', user: () => user || '', setUser: n => { const u = matchUser(n); if (!u) return false; user = u; write(USER_KEY, u); return true; },
    keys: () => me.ids.slice(), has: k => me.ids.includes(k), count: () => me.ids.length,
    toggle: k => { const i = me.ids.indexOf(k); if (i >= 0) me.ids.splice(i, 1); else me.ids.push(k); saveMe(); return i < 0; },
    remove: k => { me.ids = me.ids.filter(x => x !== k); saveMe(); },
    imports: () => fam.lists.map(l => ({name: l.name, keys: l.keys.slice(), updated: l.updated})),
    addImport: (name, keys) => {
      name = matchUser(name); if (!name) return null;
      const ex = fam.lists.find(l => l.name === name);
      if (ex) { ex.keys = keys; ex.updated = Date.now(); } else fam.lists.push({name, keys, updated: Date.now()});
      saveFam(); return name;
    },
    removeImport: name => { fam.lists = fam.lists.filter(l => l.name !== name); saveFam(); }
  };
}

/* ---- static HTML (used for the no-JS fallback and for printing everything) ---- */
function itemStaticHTML(it) {
  const ph = phones(it).map(p => (p.label ? esc(p.label) + ' ' : '') + (p.href ? '<a href="' + p.href + '">' + esc(p.num) + '</a>' : esc(p.num))).join(' \u00b7 ');
  const mp = mapsUrl(it);
  const bs = badgeList(it).map(b => '<span class="b ' + b.cls + '">' + esc(b.t) + '</span>').join(' ');
  return '<article class="pi" data-id="' + esc(it.id) + '"><h4>' + esc(it.t) + '</h4>' +
    '<p class="pm"><strong>' + esc(it.w || 'Time not listed') + '</strong> \u00b7 ' + esc(areaInfo(it.a).ab) + (it.dr ? ' \u00b7 ~' + it.dr + ' min drive' : '') + '</p>' +
    '<p>' + bs + '</p>' +
    '<p>' + esc(it.where || '') + (it.pr ? ' \u00b7 ' + esc(it.pr) : '') + '</p>' +
    (ph ? '<p>Phone: ' + ph + '</p>' : '<p>Phone: not listed</p>') +
    (mp ? '<p>Map: <a href="' + esc(mp) + '">' + esc(it.addr || it.where) + '</a></p>' : '') +
    (it.n ? '<p>' + esc(it.n) + '</p>' : '') +
    (it.cta ? '<p class="pc">' + esc(it.cta) + '</p>' : '') +
    (it.l ? '<p>Source: <a href="' + esc(it.l) + '">' + esc(it.l) + '</a></p>' : '<p>No source link. Call.</p>') +
    '<p class="pe">' + esc(checkedText(it.ev) || (it.ev ? 'Checked: ' + it.ev : '')) + '</p></article>';
}
function itemCompactHTML(it) {
  const ph = phones(it).map(p => (p.label ? esc(p.label) + ' ' : '') + (p.href ? '<a href="' + p.href + '">' + esc(p.num) + '</a>' : esc(p.num))).join(' \u00b7 ') || 'phone not listed';
  return '<li data-id="' + esc(it.id) + '"><strong>' + esc(it.t) + '</strong> \u2013 ' + esc(it.w || 'time not listed') + ' \u00b7 ' + esc(areaInfo(it.a).ab) + ' \u00b7 ' + ph +
    (it.l ? ' \u00b7 <a href="' + esc(it.l) + '">source</a>' : ' \u00b7 no link; call') + (it.cta ? '<br><em>' + esc(it.cta) + '</em>' : '') + '</li>';
}
function musicLineHTML(items, day) {
  const l = musicFor(items, day);
  return l.length ? '<p class="ml"><strong>Live music:</strong> ' + l.map(it => esc(it.t) + ' (' + esc([timeCol(it)].concat(musicMeta(it), musicLate(it) ? ['Late'] : []).join(', ')) + ')').join('; ') + '</p>' : '';
}
function compactListHTML(items) {
  let h = '';
  DAYS.forEach(d => {
    const list = items.filter(e => e.d.includes(d.k)).sort(cmpTime);
    if (!list.length) return;
    h += '<h3>' + esc(d.n) + (dayLabel(d) ? ' \u2013 ' + esc(dayLabel(d)) : '') + ' (' + list.length + ')</h3>' + musicLineHTML(items, d.k) + '<ul>' + list.map(itemCompactHTML).join('') + '</ul>';
  });
  return h;
}
function staticListHTML(items) {
  let h = '';
  DAYS.forEach(d => {
    const list = items.filter(e => e.d.includes(d.k)).sort(cmpTime);
    if (!list.length) return;
    h += '<section class="pd"><h3>' + esc(d.n) + (dayLabel(d) ? ' \u2013 ' + esc(dayLabel(d)) : '') + ' (' + list.length + ')</h3>' + (d.note ? '<p>' + esc(d.note) + '</p>' : '') + musicLineHTML(items, d.k) + list.map(itemStaticHTML).join('') + '</section>';
  });
  return h;
}

if (typeof module !== 'undefined') module.exports = {USERS, musicFor, musicMeta, musicLate, dayLabel, isFixedTime, picksText, importPlan, importLine, listText, USER_KEY, matchUser, isAnyDaylight, DAYLIGHT_DAYS, timeCol, parseShareAll, townOf, rowTags, dayPart, DAY_PARTS, checkedText, STORE_KEY, FAMILY_KEY, esc, toMin, itemLate, itemEndsEarly, phones, mapsUrl, badgeList, saveKey, parseKey, resolveKey, picksFor, moreFor, calendarFor, overlapsOf, shareCode, parseShare, readableText, mergeFamily, createStore, staticListHTML, itemStaticHTML, compactListHTML, cmpTime, cleanName, explicitDays, isMulti};
