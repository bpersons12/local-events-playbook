const fs=require('fs'),vm=require('vm'),path=require('path');
const dir=path.join(__dirname,'src');
const rd=f=>fs.readFileSync(path.join(dir,f),'utf8');
const data=rd('data.js'),logic=rd('logic.js');
const ctx={};vm.createContext(ctx);
vm.runInContext(data+'\n'+logic+'\nthis.__out={E,staticListHTML,compactListHTML};',ctx);
const nos=ctx.__out.compactListHTML(ctx.__out.E);
let t=rd('template.html');
const esc=s=>s.replace(/\$/g,'$$$$');
// strip trailing module.exports lines for the browser
const strip=s=>s.replace(/if \(typeof module[^\n]*\n?/g,'');
t=t.replace('/*CSS*/',()=>rd('style.css')).replace('/*NOSCRIPT*/',()=>nos).replace('/*DATA*/',()=>strip(data)).replace('/*LOGIC*/',()=>strip(logic)).replace('/*UI*/',()=>rd('ui.js'));
fs.writeFileSync(path.join(__dirname,'index.html'),t);
console.log('bytes',Buffer.byteLength(t),'items',ctx.__out.E.length);
