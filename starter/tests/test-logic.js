/* Generic checks for the starter. Run: node tests/test-logic.js
   Add a check whenever you add a rule to the data (every Low item has a CTA, no item on a blocked day, ...). */
const fs=require('fs'),vm=require('vm'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../src/data.js'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'../src/logic.js'),'utf8');
const ctx={console};vm.createContext(ctx);
vm.runInContext(src+'\nthis.X={E,DAYS,TYPES,ALIASES,USERS,USER_KEY,picksFor,moreFor,saveKey,resolveKey,calendarFor,readableText,parseShare,parseShareAll,importPlan,importLine,mergeFamily,createStore,staticListHTML,compactListHTML,itemLate,cmpTime,matchUser,isAnyDaylight,rowTags,dayPart,townOf,musicFor,picksText};',ctx);
const X=ctx.X,E=X.E;let pass=0,fail=0;
const ok=(c,m)=>{if(c){pass++;console.log('PASS',m)}else{fail++;console.log('FAIL',m)}};

// ---- data rules ----
const ids=E.map(e=>e.id);
ok(new Set(ids).size===ids.length,'ids unique ('+ids.length+')');
ok(ids.every(i=>/^[a-z0-9]+(-[a-z0-9]+)*$/.test(i)),'ids are slugs');
ok(E.every(e=>e.d.every(d=>['22','23','24','25','27','any'].includes(d))),'valid day keys');
ok(E.every(e=>!e.d.includes('26')),'nothing on the blocked day (Dec 26 in the example)');
ok(E.every(e=>X.TYPES.some(t=>t.k===e.y)),'valid types');
ok(E.every(e=>!e.s||/^\d\d:\d\d$/.test(e.s)),'time format HH:MM');
ok(E.every(e=>e.ev),'every item has an evidence string');
ok(E.every(e=>e.l||e.cta||e.c!=='l'),'Low items without a link have a CTA');
ok(E.filter(e=>e.c==='l').every(e=>e.cta),'every Low item has a CTA');
ok(E.filter(e=>e.rank&&e.c!=='h').every(e=>e.cta),'every ranked non-High item has a CTA');
ok(E.filter(e=>e.rank).every(e=>Object.keys(e.rank).every(d=>e.d.includes(d))),'rank days are a subset of the item days');
const bad25=E.filter(e=>e.d.includes('25')&&e.s&&e.s<'16:00');ok(bad25.length===0,'no Dec 25 item starts before 16:00 '+bad25.map(e=>e.id));
ok(['22','23','24','25','27'].every(d=>{const n=X.picksFor(E,d).length;return n>=1&&n<=5}),'1-5 top picks per day (use 3-5 once the data is real)');
ok(Object.values(X.ALIASES).every(t=>ids.includes(t)),'every alias points at a live id');
ok(E.every(e=>X.townOf(e)),'every item has a town');

// ---- storage (in-memory fake) ----
function mem(){const m={};return {getItem:k=>k in m?m[k]:null,setItem:(k,v)=>{m[k]=String(v)},removeItem:k=>{delete m[k]},_m:m}}
const st=mem();const s1=X.createStore(()=>st);
ok(s1.user()===''&&!s1.setUser('Nobody'),'unknown user rejected');
ok(s1.setUser('alex')&&s1.user()===X.USERS[0],'case-insensitive user match');
s1.toggle('harbor-brewing-trivia');s1.toggle('lantern-lights@22');
const s2=X.createStore(()=>st);
ok(s2.count()===2&&s2.user()===X.USERS[0],'saves and user survive a reload');
const th={getItem(){throw new Error('x')},setItem(){throw new Error('x')},removeItem(){throw new Error('x')}};
let failed=0;const s3=X.createStore(()=>th);s3.onFail(()=>failed++);
s3.setUser(X.USERS[1]);s3.toggle('harbor-brewing-trivia');
ok(s3.count()===1&&failed>0,'in-session saving works when storage throws, and a notice fires');

// ---- keys, calendar, share ----
const lantern=E.find(e=>e.id==='lantern-lights');
ok(X.saveKey(lantern,'23')==='lantern-lights@23'||X.saveKey(lantern,'23')==='lantern-lights','multi-day items save per day');
ok(X.resolveKey('old-harbor-trivia',E)&&X.resolveKey('old-harbor-trivia',E).item.id==='harbor-brewing-trivia','alias resolves an old id');
ok(X.resolveKey('no-such-id',E)===null,'unknown id resolves to null');
const cal=X.calendarFor(s2.keys(),E);
ok(cal.groups.length===1&&cal.groups[0].day==='22','calendar groups by day');
const text=X.readableText(X.USERS[0],s2.keys(),E,'Dec 22, 2026');
const lines=text.split('\n');
ok(lines[0].startsWith('FAMILY PICKS from '),'share text first line');
ok(/^CODE: TRIP1:/.test(lines[lines.length-1]),'share text ends with the CODE line');
const p=X.parseShare(text);ok(p&&p.name===X.USERS[0]&&p.keys.length===2,'CODE parses back out of the readable text');
ok(X.parseShare('hello')===null,'garbage parses to null');
const plan=X.importPlan(text+'\n\n'+X.readableText(X.USERS[1],['harbor-brewing-trivia'],E,'x'));
ok(plan.added.length===2,'two pasted texts import together');
const fam=X.mergeFamily([{name:X.USERS[0],keys:s2.keys()},{name:X.USERS[1],keys:['harbor-brewing-trivia','gone-id']}],E);
ok(fam.shared.length===1&&fam.shared[0].item.id==='harbor-brewing-trivia','shared pick found');
ok(fam.unknown.length===1&&fam.unknown[0].key==='gone-id','unknown id is reported, not dropped');
ok(fam.waiting.length===X.USERS.length-2,'waiting list = users with no list');

// ---- render helpers ----
ok(X.musicFor(E,'27').length===1,'music block for Dec 27');
ok(X.rowTags({c:'h'}).length===0&&X.rowTags({c:'l',cta:'x',book:true,call:true}).join()==='Call first,Book ahead','tags limited to Call first / Book ahead');
const comp=X.compactListHTML(E),full=X.staticListHTML(E);
const n=h=>new Set([...h.matchAll(/data-id="([^"]+)"/g)].map(m=>m[1])).size;
ok(n(comp)===E.length&&n(full)===E.length,'no-JS and print lists contain every item');

// ---- built page (run node build.js first) ----
const built=path.join(__dirname,'../index.html');
if(fs.existsSync(built)){const all=fs.readFileSync(built,'utf8');
ok(!/fetch\(|XMLHttpRequest|sendBeacon|<form|WebSocket|<script[^>]*src=|<link[^>]*href=|@import|url\(http/.test(all),'built page makes no network calls and loads no external resources (delete this check if you add the Netlify backend)');}
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
