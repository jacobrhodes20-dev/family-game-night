const {chromium}=require('playwright');const FONTS=require('./fontcss.js');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route(/gstatic\.com/,r=>r.fulfill({body:'',contentType:'text/javascript'}));await ctx.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:FONTS,contentType:'text/css'}));
const errs=[];const W=ms=>new Promise(r=>setTimeout(r,ms));const mk=async h=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(h+e.message));await p.goto('http://localhost:8771/index.html#'+h);return p};
const A=await mk('t1');await A.fill('#nm','Jacob Sr');await A.click('#start');await W(800);const code=await A.evaluate(()=>__wa.S.code);
const H1=await mk('t2');await H1.fill('#nm','Heather');await H1.fill('#cd',code);await H1.click('#join');await W(900);
console.log('heather sees start btn:',await H1.isVisible('#go'));
await A.click('#go');await W(800);
console.log('heather moments disabled:',await H1.evaluate(()=>[...document.querySelectorAll('[data-mo]')].every(b=>b.disabled)),'twists hidden:',await H1.evaluate(()=>document.querySelector('#twd')?.hidden));
// forced action from non-owner is ignored
await H1.evaluate(()=>__wa.send({t:'moment',m:'R'}));await W(500);console.log('heather forced moment ignored:',await A.evaluate(()=>!__wa.H.done.R));
// duplicate: Heather on a second device
const H2=await mk('t3');await H2.fill('#nm','heather');await H2.fill('#cd',code);await H2.click('#join');await W(1200);
console.log('dup prompt:',await H2.isVisible('#claim'),'players:',await A.evaluate(()=>__wa.H.pl.map(p=>p.n)));
await H2.click('#claim');await W(1000);
console.log('after claim players:',await A.evaluate(()=>__wa.H.pl.map(p=>p.n)),'H2 in:',await H2.evaluate(()=>!!__wa.H.pl.find(p=>p.id===__wa.S.pid)),'H1 now:',await H1.evaluate(()=>!!document.querySelector('#claim')));
console.log('errors',errs);await b.close()})();
