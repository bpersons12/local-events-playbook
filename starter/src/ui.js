/* UI: DOM code. Uses globals from data.js and logic.js. No modals: everything expands or renders in place. */
(function () {
  const $ = s => document.querySelector(s);
  const store = createStore(() => window.localStorage);
  store.probe();
  store.onFail(() => { renderNotice(); });

  let view = 'd22';          // d22 d23 d24 d25 d27 | mine | family
  let uid = 0;
  let choosing = false;      // 'Change' opened the five-name choice in place
  let asked = false;         // first-save prompt shown once per page load
  let pendingSend = false;   // tapped Send before choosing a name: the name tap finishes the job
  const gone = new Set();    // removed on Saved during this visit: the row stays as an Undo line
  const COMBINER = 'Alex';  // the one person who builds the combined list
  let combineOpen = null;    // null = default (closed, except for the combiner before the first import)
  let famMsg = '';           // result line after adding or removing a list
  let undoImp = null;        // last removed list, for Undo
  const WEEKDAY = {'22': 'Tuesday', '23': 'Wednesday', '24': 'Thursday', '25': 'Friday', '27': 'Sunday'};

  const todayView = () => { const d = new Date(); if (d.getFullYear() === 2026 && d.getMonth() === 11 && [22, 23, 24, 25, 27].includes(d.getDate())) return 'd' + d.getDate(); return d.getDate() === 26 && d.getMonth() === 11 && d.getFullYear() === 2026 ? 'd27' : 'd22'; };
  const dayOfView = v => v.slice(1);
  function parseHash() { const m = /^#(d22|d23|d24|d25|d27|mine|family)$/.exec(location.hash); view = m ? m[1] : (view || todayView()); }
  function setHash() { try { history.replaceState(history.state, '', '#' + view); } catch (e) { /* file:// in some browsers */ } }
  const dateStr = () => new Date().toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});
  const dayLong = k => (WEEKDAY[k] ? WEEKDAY[k] + ', Dec ' + k : dayInfo(k).n);

  /* ---------- rows ---------- */
  const HEART = '<svg class="hi" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M12 20.5s-7.5-4.6-9.2-9.2C1.6 8 3.4 4.8 6.6 4.8c2 0 3.5 1.1 5.4 3.1 1.9-2 3.4-3.1 5.4-3.1 3.2 0 5 3.2 3.8 6.5-1.7 4.6-9.2 9.2-9.2 9.2z" stroke-linejoin="round"/></svg>';
  const saveLabel = (on, lab) => (on ? 'Saved' : 'Save') + (lab ? ' ' + lab : '');
  const ariaSave = (on, t) => on ? 'Remove ' + t + ' from saved' : 'Save ' + t;
  /* txt: heart plus a plain status word (expanded detail); otherwise heart only with a screen-reader label */
  function saveBtn(key, lab, title, txt) {
    const on = store.has(key);
    return '<button type="button" class="hb' + (txt ? ' ht' : '') + '" data-save="' + esc(key) + '" data-lab="' + esc(lab || '') + '" data-title="' + esc(title || '') + '"' + (txt ? ' data-txt="1"' : ' aria-label="' + esc(ariaSave(on, title)) + '"') + ' aria-pressed="' + on + '">' + HEART + (txt ? '<span class="hl">' + esc(saveLabel(on, lab)) + '</span>' : '') + '</button>';
  }
  const venue = it => String(it.where || '').split(',')[0].trim() || townOf(it);
  function detailsHTML(it, key, noSave) {
    const ph = phones(it); const mp = mapsUrl(it); const chk = checkedText(it.ev);
    let h = '<dl class="dl">';
    if (it.w && it.w !== timeCol(it)) h += '<dt>Hours</dt><dd>' + esc(it.w) + '</dd>';
    if (it.where) h += '<dt>Where</dt><dd>' + esc(it.where) + (mp ? '<br><a href="' + esc(mp) + '" target="_blank" rel="noopener">Open in Maps</a>' : '') + '</dd>';
    if (ph.length) h += '<dt>Phone</dt><dd>' + ph.map(p => (p.label ? esc(p.label) + ' ' : '') + (p.href ? '<a href="' + p.href + '">' + esc(p.num) + '</a>' : esc(p.num))).join('<br>') + '</dd>';
    if (it.pr) h += '<dt>Price</dt><dd>' + esc(it.pr) + '</dd>';
    if (it.l) { let host = it.l; try { host = new URL(it.l).hostname.replace(/^www\./, ''); } catch (e) { /* keep url */ } h += '<dt>Source</dt><dd><a href="' + esc(it.l) + '" target="_blank" rel="noopener">' + esc(host) + '</a></dd>'; }
    else h += '<dt>Source</dt><dd>No link. Call.</dd>';
    if (it.l2) { let host2 = it.l2; try { host2 = new URL(it.l2).hostname.replace(/^www\./, ''); } catch (e) { /* keep url */ } h += '<dt>Source</dt><dd><a href="' + esc(it.l2) + '" target="_blank" rel="noopener">' + esc(host2) + '</a></dd>'; }
    if (chk) h += '<dt>Checked</dt><dd>' + esc(chk.replace(/^Checked /, '')) + '</dd>';
    h += '</dl>';
    if (it.fav) h += '<p class="nt">Favourite of the family.</p>';
    if (it.n) h += '<p class="nt">' + esc(it.n) + '</p>';
    if (it.cta) h += '<p class="nt">' + esc(it.cta) + '</p>';
    if (isAnyDaylight(it)) h += '<div class="days">' + DAYLIGHT_DAYS.map(k => saveBtn(it.id + '@' + k, dayInfo(k).ab + ' ' + dayInfo(k).num, it.t, true)).join('') + '</div>';
    else if (isMulti(it)) h += '<div class="days">' + explicitDays(it).map(k => saveBtn(it.id + '@' + k, dayInfo(k).ab + ' ' + dayInfo(k).num, it.t, true)).join('') + '</div>';
    else if (!noSave) h += '<div class="days">' + saveBtn(key, '', it.t, true) + '</div>';
    return h;
  }
  /* o: {day, overlaps, needsDay, key, top, mine, music}. music = show genre and end time; mine = a row on Saved: Remove instead of Save, no description */
  function rowHTML(it, o) {
    o = o || {};
    const day = o.day || 'any';
    const key = o.key || saveKey(it, day);
    const id = 'x' + (++uid);
    const tags = rowTags(it).concat(o.music && musicLate(it) ? ['Late'] : []);
    const ph = phones(it).find(p => p.href);
    const meta = [townOf(it)];
    if (it.dr) meta.push(it.dr + ' min');
    if (o.music) meta.push(...musicMeta(it));
    if (it.pr && it.pr.length <= 12 && tags.length < 2 && !/listed/i.test(it.pr)) meta.push(it.pr);
    const mhtml = esc(meta.join(' \u00b7 ')) + (tags.length ? ' \u00b7 <span class="tg">' + tags.map(esc).join(' \u00b7 ') + '</span>' : '');
    const ds = it.n && !o.mine ? '<span class="ds">' + esc(it.n) + '</span>' : '';
    const sv = o.mine ? '<button type="button" class="sv" data-rm="' + esc(key) + '" aria-label="Remove ' + esc(it.t) + '">Remove</button>' : saveBtn(key, '', it.t);
    return '<article class="row' + (o.top ? ' top' : '') + '" data-id="' + esc(it.id) + '"><div class="rh"><button type="button" class="rt" data-x aria-expanded="false" aria-controls="' + id + '">' +
      '<span class="tm' + (isAnyDaylight(it) ? ' tms' : '') + '">' + esc(isAnyDaylight(it) ? 'Daylight' : timeCol(it)) + '</span><span class="tx"><span class="ti">' + esc(it.t) + '</span><span class="pl">' + mhtml + '</span>' + ds + '</span></button>' + sv + '</div>' +
      (tags.includes('Call first') && ph ? '<p class="rp">Call <a href="' + ph.href + '">' + esc(ph.num) + '</a></p>' : '') +
      (o.overlaps && o.overlaps.length ? '<p class="rp mutx">Overlaps with ' + esc(o.overlaps.join(', ')) + '</p>' : '') +
      (o.needsDay ? '<p class="rp ovl">On several days. Open the row and choose one.</p>' : '') +
      '<div class="rx" id="' + id + '" hidden>' + detailsHTML(it, key, o.mine) + '</div></article>';
  }
  const rowsHTML = (list, day, o) => list.map(it => rowHTML(it, Object.assign({day}, o))).join('');
  function partsHTML(list, day, o) {
    return DAY_PARTS.map(p => { const l = list.filter(it => dayPart(it) === p[0]); return l.length ? '<h4 class="pt">' + p[1] + '</h4>' + rowsHTML(l, day, o) : ''; }).join('');
  }

  /* ---------- who is picking ---------- */
  const nameBtns = () => '<div class="wb">' + USERS.map(u => '<button type="button" class="wbtn" data-user="' + u + '" aria-pressed="' + (store.user() === u) + '">' + u + '</button>').join('') + '</div>';
  /* top of every view: the first step until a name is chosen, then one quiet line */
  function whoHTML() {
    const me = store.user();
    if (me && !choosing) return '<p class="wl">Picking as <strong>' + esc(me) + '</strong> \u00b7 <button type="button" class="lk" data-act="who">Change</button></p>';
    const line = me ? 'Tap a name. The picks saved here move to that name.' : pendingSend ? 'Tap your name to send your picks.' : 'Start here. Tap your name, then tap the heart on what you like.';
    return '<section class="who" aria-labelledby="whoq"><h2 class="wq" id="whoq">Who\u2019s picking?</h2><p class="ws">' + line + '</p>' + nameBtns() +
      (me ? '<button type="button" class="lk" data-act="whono">Keep ' + esc(me) + '</button>' : '') + '</section>';
  }
  const isDay = () => view !== 'mine' && view !== 'family';
  /* on day pages only the block changes, so open rows stay open and the page does not jump */
  function refreshWho() { $('#who').innerHTML = whoHTML(); }
  /* one chooser, in the header: scroll to it and move focus there */
  function showWho() { window.scrollTo(0, 0); const w = $('#who'); w.classList.remove('nudge'); void w.offsetWidth; w.classList.add('nudge'); const f = $('#who .wbtn') || $('#who [data-act=who]'); if (f) f.focus({preventScroll: true}); }
  function holdPlace(el, fn) {
    const y = el ? el.getBoundingClientRect().top : 0; fn();
    if (el && el.isConnected) window.scrollBy(0, el.getBoundingClientRect().top - y);
  }
  function chooseUser(u, btn) {
    const send = pendingSend;
    store.setUser(u); choosing = false; pendingSend = false; combineOpen = null;
    refreshWho(); if (view === 'family') render(true);
    toast('Picking as ' + u);
    if (send) { render(true); doShare($('[data-act=share]')); return; }
    const f = $('#who [data-act=who]'); if (f) f.focus({preventScroll: true});
  }

  /* ---------- header, tabs, notice ---------- */
  function renderHeader() {
    $('#hd').innerHTML = '<div class="heroin"><h1>Maple Harbor Weekend</h1><p class="sub">Tuesday, Dec 22 to Sunday, Dec 27, 2026. Dec 26 is a blocked day in this example.</p></div>';
  }
  function renderTabs() {
    const n = store.count(), fam = familyLists().length, sent = store.imports().length;
    const tab = (v, cls, a, b, lab) => '<button type="button" class="tab' + cls + (view === v ? ' on' : '') + '" data-view="' + v + '"' + (view === v ? ' aria-current="page"' : '') + (lab ? ' aria-label="' + lab + '"' : '') + '><span class="t1">' + a + '</span>' + b + '</button>';
    let h = DAYS.filter(d => d.k !== 'any').map(d => tab('d' + d.k, '', d.ab, '<span class="t2">' + d.num + '</span>')).join('');
    h += tab('mine', ' wide first', 'Saved', '<span class="t2" id="cnt">' + picksText(n) + '</span>');
    h += tab('family', ' wide', 'Family', '<span class="t2">' + (sent ? fam + ' of ' + USERS.length : 'All') + '</span>', 'Family, everyone\u2019s picks' + (sent ? ', ' + fam + ' of ' + USERS.length + ' in' : ''));
    $('#tabs').innerHTML = h;
    const on = $('#tabs .on'); if (on) { const t = $('#tabs'); t.scrollLeft = on.offsetLeft - (t.clientWidth - on.offsetWidth) / 2; }
  }
  function renderNotice() {
    const el = $('#notice'); if (!el) return;
    el.innerHTML = store.isOk() ? '' : '<p class="warn" role="status">This browser will not keep your picks. Send them from Saved before you close the page.</p>';
  }
  function updateCounts() { const c = $('#cnt'); if (c) c.textContent = picksText(store.count()); }

  /* ---------- day view ---------- */
  /* a block is always built closed; only a tap opens it, and nothing remembers it */
  const block = (name, n, body) => '<details class="blk"><summary><h3>' + esc(name) + ' <span>(' + n + ')</span></h3></summary>' + body + '</details>';
  function dayHTML(dk) {
    const day = dayInfo(dk);
    const dayItems = E.filter(e => e.d.includes(dk));
    const picks = picksFor(E, dk);
    let h = '<h2 class="dd">' + esc(dayLong(dk)) + (dayLabel(day) ? ' \u00b7 ' + esc(dayLabel(day)) : '') + '</h2>';
    if (day.note) h += '<p class="dn">' + esc(day.note) + '</p>';
    if (picks.length) h += '<h3 class="sec">Top picks</h3>' + rowsHTML(picks, dk, {top: true});
    const daylight = DAYLIGHT_DAYS.includes(dk);
    const anyAll = E.filter(e => e.d.includes('any') && e.d.length === 1);
    const anyDay = daylight ? anyAll.filter(isAnyDaylight) : [];
    const anytime = anyAll.filter(e => !isAnyDaylight(e)).sort(cmpTime);
    const anytimeBlock = anytime.length ? block('Anytime', anytime.length, rowsHTML(anytime, 'any')) : '';
    if (anytime.length <= 3) h += anytimeBlock;
    const more = moreFor(E, dk).concat(anyDay).sort(cmpTime);
    const rest = more.filter(e => e.y !== 'sports');
    AREAS.forEach(a => {
      const list = rest.filter(e => e.a === a.k);
      if (list.length) h += block(a.n, list.length, partsHTML(list, dk));
    });
    const mus = musicFor(E, dk); // cross-listed: these rows also stay in Top picks and their area
    if (mus.length) h += block('Live music', mus.length, rowsHTML(mus, dk, {music: true}));
    const sp = more.filter(e => e.y === 'sports');
    if (sp.length) h += block('On TV and in person', sp.length, rowsHTML(sp, dk));
    if (anytime.length > 3) h += anytimeBlock;
    h += tipsHTML();
    return h.replace('class="blk"', 'class="blk f"');
  }
  function tipsHTML() {
    if (typeof TIPS === 'undefined') return '';
    return block('Where to check', TIPS.places.length + TIPS.links.length, (TIPS.intro ? '<p>' + esc(TIPS.intro) + '</p>' : '') + '<ul class="plist">' +
      TIPS.places.map(p => '<li>' + esc(p[0]) + (p[1] ? ': <a href="' + telHref(p[1]) + '">' + esc(p[1]) + '</a>' : '') + '</li>').join('') + '</ul><ul class="plist">' +
      TIPS.links.map(l => '<li><a href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + '</a></li>').join('') + '</ul>' + (TIPS.hunch ? '<p>' + esc(TIPS.hunch) + '</p>' : ''));
  }

  /* ---------- Saved ---------- */
  /* removed rows keep their place as an Undo line until you leave the tab */
  function calHTML(keys) {
    const kept = calendarFor(keys, E);
    const clash = new Map(); kept.groups.forEach(g => g.entries.forEach(en => clash.set(en.key, en.overlaps)));
    return calendarFor(keys.concat([...gone]), E).groups.map(g => {
      const above = [];
      return '<h3 class="sec">' + esc(dayLong(g.day)) + '</h3>' + g.entries.map(en => {
        if (gone.has(en.key)) return '<p class="gone"><span>Removed ' + esc(en.item.t) + '</span><button type="button" class="lk" data-undo="' + esc(en.key) + '">Undo</button></p>';
        const ov = (clash.get(en.key) || []).filter(t => above.includes(t)); above.push(en.item.t); // say it once, on the later item
        return rowHTML(en.item, {day: g.day, key: en.key, overlaps: ov, needsDay: en.needsDay, mine: true});
      }).join('');
    }).join('');
  }
  function unknownHTML(unk) {
    if (!unk.length) return '';
    return '<p class="warn">Not on this version of the page: ' + esc(unk.map(u => typeof u === 'string' ? u : u.key + ' (' + u.names.join(', ') + ')').join('; ')) + '. Kept in your list.</p>';
  }
  const SHARE_ICON = '<svg class="ico" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"/></svg>';
  const sendHTML = () => '<div class="send"><button type="button" class="btn solid" data-act="share">' + SHARE_ICON + '<span>Send my picks</span></button><p class="smsg" role="status"></p></div>';
  function mineHTML() {
    const keys = store.keys(); const n = keys.length;
    let h = '<h2 class="dd">Saved</h2>';
    if (!n && !gone.size) return h + '<p class="dn">Nothing saved yet. Pick a day above and tap the heart on anything that looks good.</p>';
    h += '<p class="dn">' + picksText(n) + '. ' + (store.user() === COMBINER ? 'These are already counted in Family.' : 'When your list looks right, send it to the family text.') + '</p>';
    if (n && !store.user()) h += '<p class="dn"><button type="button" class="lk in" data-act="showwho">Choose your name at the top</button> before you send.</p>';
    if (n) h += sendHTML();
    h += calHTML(keys) + unknownHTML(calendarFor(keys, E).unknown);
    if (n > 4) h += '<div class="again">' + sendHTML() + '</div>';
    return h;
  }

  /* ---------- Family ---------- */
  function familyLists() {
    const by = new Map();
    const add = (name, keys) => { if (!by.has(name)) by.set(name, new Set()); keys.forEach(k => by.get(name).add(k)); };
    if (store.user() && store.count()) add(store.user(), store.keys());
    store.imports().forEach(l => { if (matchUser(l.name) && l.keys.length) add(l.name, l.keys); });
    return USERS.filter(u => by.has(u)).map(u => ({name: u, keys: [...by.get(u)]}));
  }
  function combineHTML(open) {
    const imps = store.imports().filter(l => matchUser(l.name));
    return '<details class="blk f combine" id="combine"' + (open ? ' open' : '') + '><summary><h3>Combine picks</h3></summary><label for="paste" class="lab">Paste a text from the family</label><p class="dn" id="phelp">One message or several at once. The name is read from the text.</p>' +
      '<textarea id="paste" rows="4" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="phelp perr"></textarea>' +
      '<p id="perr" class="err" role="alert"></p><button type="button" class="btn solid" data-act="import">Add picks</button>' +
      (imps.length ? '<ul class="added">' + imps.map(l => '<li><span>' + esc(l.name) + ', ' + picksText(l.keys.length) + '</span><button type="button" class="lk" data-rmimp="' + esc(l.name) + '" aria-label="Remove ' + esc(l.name) + '\u2019s picks">Remove</button></li>').join('') + '</ul>' : '') + '</details>';
  }
  function famRow(en, total, withDay) {
    const it = en.item; const n = en.names.length;
    return '<tr' + (n > 1 ? ' class="multi"' : '') + '><td data-l="Day" class="c-day">' + (withDay ? esc(dayInfo(en.day).ab + ' ' + dayInfo(en.day).num) : '') + '</td><td data-l="Time" class="c-tm">' + esc(timeCol(it)) + '</td><td data-l="Pick" class="c-ti">' + esc(it.t) + '</td><td data-l="Town" class="c-tn">' + esc(townOf(it)) + '</td><td data-l="Picked by" class="c-wh">' + esc(en.names.join(', ')) + (n > 1 ? ' (' + n + ' of ' + total + ')' : '') + '</td></tr>';
  }
  const famHead = '<thead><tr><th>Day</th><th>Time</th><th>Pick</th><th>Town</th><th>Picked by</th></tr></thead>';
  function familyHTML() {
    const lists = familyLists(), fam = mergeFamily(lists, E), me = store.user(), sent = store.imports().length > 0;
    const open = combineOpen === null ? me === COMBINER && !sent : combineOpen;
    let h = '<h2 class="dd">Family</h2><p class="dn">Everyone\u2019s picks, combined.</p>';
    if (famMsg) h += '<p class="fmsg" id="fmsg" tabindex="-1">' + esc(famMsg) + (undoImp ? ' <button type="button" class="lk" data-act="undoimp">Undo</button>' : '') + '</p>';
    if (sent || me === COMBINER) {
      if (lists.length) h += '<p class="fst"><strong>In:</strong> ' + esc(listText(lists)) + '</p>';
      h += '<p class="fst">' + (fam.waiting.length ? '<strong>Waiting on</strong> ' + esc(fam.waiting.join(', ')) : 'Everyone\u2019s picks are in.') + '</p>';
    } else h += '<p>' + COMBINER + ' puts the lists together. To add yours, open <button type="button" class="lk in" data-view="mine">Saved</button> and tap Send my picks.</p>';
    h += combineHTML(open);
    if (!sent) return h;
    if (fam.shared.length) h += '<h3 class="sec">Picked by more than one</h3><table class="ft">' + famHead + '<tbody>' + fam.shared.map(e => famRow(e, fam.total, true)).join('') + '</tbody></table>';
    if (fam.groups.length) h += '<h3 class="sec">All picks by day</h3><table class="ft">' + famHead + fam.groups.map(g => '<tbody><tr class="dayrow"><th colspan="5" scope="rowgroup">' + esc(dayLong(g.day)) + '</th></tr>' + g.entries.map(e => famRow(e, fam.total, false)).join('') + '</tbody>').join('') + '</table>';
    return h + unknownHTML(fam.unknown);
  }

  /* ---------- main render ---------- */
  function render(keepScroll) {
    renderTabs(); refreshWho();
    const main = $('#main');
    if (view === 'mine') main.innerHTML = mineHTML();
    else if (view === 'family') main.innerHTML = familyHTML();
    else main.innerHTML = dayHTML(dayOfView(view));
    renderNotice(); setHash();
    document.title = (view === 'mine' ? 'Saved' : view === 'family' ? 'Family' : dayInfo(dayOfView(view)).n) + ' \u00b7 Maple Harbor Weekend';
    if (!keepScroll) { const h = $('#hd').offsetHeight; if (window.scrollY > h) window.scrollTo(0, h); }
  }
  function refreshSaveButtons() {
    document.querySelectorAll('[data-save]').forEach(b => { const on = store.has(b.dataset.save); b.setAttribute('aria-pressed', on); if (b.dataset.txt) b.querySelector('.hl').textContent = saveLabel(on, b.dataset.lab); else b.setAttribute('aria-label', ariaSave(on, b.dataset.title)); });
    updateCounts();
  }
  function toggleSave(key, btn) {
    const on = store.toggle(key); const p = parseKey(key);
    if (on) { gone.delete(key); if (p.day && store.has(p.id)) store.remove(p.id); } // choosing a day replaces a save that had none
    else if (view === 'mine') gone.add(key);
    refreshSaveButtons();
    if (btn && btn.classList) { btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); setTimeout(() => btn.classList.remove('pop'), 200); }
    if (view === 'mine') render(true);
    toast(on ? 'Saved' : 'Removed');
    if (on && !store.user() && !asked) { asked = true; toast('Saved. Choose your name at the top.'); showWho(); }
  }
  function removePick(key) {
    store.remove(key); gone.add(key); render(true);
    const b = [...document.querySelectorAll('[data-undo]')].find(x => x.dataset.undo === key); if (b) b.focus({preventScroll: true});
  }
  function undoRemove(key) {
    gone.delete(key); if (!store.has(key)) store.toggle(key); render(true);
    const b = [...document.querySelectorAll('[data-rm]')].find(x => x.dataset.rm === key); if (b) b.focus({preventScroll: true});
  }

  /* ---------- share ---------- */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(() => true, () => false);
    return Promise.resolve(false);
  }
  function fallbackCopy(text) {
    const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* none */ } ta.remove(); return ok;
  }
  function doShare(btn) {
    if (!store.user()) {
      pendingSend = true; refreshWho(); showWho(); return;
    }
    const out = btn && btn.parentNode.querySelector('.smsg'); if (!out) return;
    const text = readableText(store.name(), store.keys(), E, dateStr());
    const done = ok => {
      if (ok) { out.textContent = 'Copied. Paste it into the family text.'; return; }
      out.innerHTML = 'Could not copy. Select all of this and copy it:<textarea class="man" rows="5" readonly aria-label="Your picks as text"></textarea>'; out.querySelector('textarea').value = text;
    };
    const copy = () => copyText(text).then(ok => done(ok || fallbackCopy(text)));
    if (navigator.share) navigator.share({text}).then(() => { out.textContent = 'Shared.'; }, err => { if (!err || err.name !== 'AbortError') copy(); });
    else copy();
  }
  function showFamMsg(m) { famMsg = m; render(true); const f = $('#fmsg'); if (f) { f.focus({preventScroll: true}); const y = f.getBoundingClientRect().top; if (y < 70 || y > window.innerHeight - 60) window.scrollBy(0, y - 90); } }
  function doImport() {
    const plan = importPlan($('#paste').value);
    if (!plan.added.length) { $('#perr').textContent = importLine(plan) || 'No picks found. Paste the whole message, including the last line that starts with CODE.'; return; }
    plan.added.forEach(p => store.addImport(p.name, p.keys));
    undoImp = null; showFamMsg(importLine(plan));
  }
  function removeList(name) {
    undoImp = store.imports().find(l => l.name === name) || null; store.removeImport(name); showFamMsg('Removed ' + name + '.');
  }
  function undoList() { const l = undoImp; undoImp = null; if (l) { store.addImport(l.name, l.keys); showFamMsg('Added ' + listText([l]) + '.'); } }

  /* ---------- print ---------- */
  function printWith(html) { $('#printarea').innerHTML = html; document.body.classList.add('printing'); setTimeout(() => { window.print(); }, 50); }
  function printAll() { return '<h1>Maple Harbor Weekend, Dec 22\u201327, 2026</h1><p>' + E.length + ' items. Dec 26 is a blocked day in this example. Check times and phone numbers before you go.</p>' + staticListHTML(E); }
  function fillPrintAll() { $('#printarea').innerHTML = printAll(); }
  window.addEventListener('beforeprint', () => { if (!document.body.classList.contains('printing')) { fillPrintAll(); document.body.classList.add('printing'); } });
  window.addEventListener('afterprint', () => { document.body.classList.remove('printing'); $('#printarea').innerHTML = ''; });

  /* ---------- toast ---------- */
  let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 1800); }

  /* ---------- events ---------- */
  function leave() { choosing = false; combineOpen = null; pendingSend = false; gone.clear(); famMsg = ''; undoImp = null; }
  document.addEventListener('click', ev => {
    const q = s => ev.target.closest(s);
    let el;
    if ((el = q('[data-save]'))) { toggleSave(el.dataset.save, el); return; }
    if ((el = q('[data-x]'))) { const open = el.getAttribute('aria-expanded') !== 'true'; el.setAttribute('aria-expanded', open); const x = document.getElementById(el.getAttribute('aria-controls')); if (x) x.hidden = !open; return; }
    if ((el = q('[data-user]'))) { chooseUser(el.dataset.user, el); return; }
    if ((el = q('[data-rmimp]'))) { removeList(el.dataset.rmimp); return; }
    if ((el = q('[data-rm]'))) { removePick(el.dataset.rm); return; }
    if ((el = q('[data-undo]'))) { undoRemove(el.dataset.undo); return; }
    if ((el = q('#combine summary'))) { combineOpen = !el.parentNode.open; return; }
    if ((el = q('[data-view]'))) { view = el.dataset.view; leave(); render(); return; }
    if ((el = q('[data-act]'))) {
      const a = el.dataset.act;
      if (a === 'share') doShare(el);
      else if (a === 'import') doImport();
      else if (a === 'undoimp') undoList();
      else if (a === 'who') { choosing = true; refreshWho(); const f = $('#who .wbtn[aria-pressed=true]'); if (f) f.focus({preventScroll: true}); }
      else if (a === 'showwho') showWho();
      else if (a === 'whono') { choosing = false; refreshWho(); const f = $('#who [data-act=who]'); if (f) f.focus({preventScroll: true}); }
      else if (a === 'printall') printWith(printAll());
    }
  });
  addEventListener('hashchange', () => { parseHash(); leave(); render(); });

  /* ---------- boot ---------- */
  parseHash(); if (!/^#/.test(location.hash)) view = todayView();
  renderHeader(); render(true);
  document.documentElement.classList.add('js');
  window.NHW = {store, E, render, setView: v => { view = v; render(); }, getView: () => view, printAllHTML: printAll};
})();
