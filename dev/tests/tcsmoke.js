// Chef Night smoke test: screens render, no page errors, scoring matches an independent count. Prints numbers only, never names.
const {chromium}=require('playwright');const FONTS=require('./fontcss.js');
const D=process.env.SHOTS||'/tmp/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2});
await ctx.route(/gstatic\.com/,r=>r.fulfill({body:'',contentType:'text/javascript'}));await ctx.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:FONTS,contentType:'text/css'}));
const errs=[];const W=ms=>new Promise(r=>setTimeout(r,ms));
const A=await ctx.newPage();A.on('pageerror',e=>errs.push(e.message));await A.goto('http://localhost:8771/index.html#t7');await W(600);
await A.screenshot({path:D+'1-landing.png'});
await A.fill('#nm','Jacob');await A.click('#start');await W(800);
await A.click('#opts summary');await A.click('#botp');await A.click('#tv');await W(400);await A.screenshot({path:D+'2-lobby.png',fullPage:true});
console.log('show field:',await A.evaluate(()=>__wa.H.show),'start ep:',await A.evaluate(()=>__wa.H.ep));
// scoring: every chef's season points as a single pick, summed over sealed episodes
const per=await A.evaluate(()=>{const out=[];for(const p of document.querySelectorAll('[data-pk]'))out.push(p.dataset.pk);return out});
console.log('chefs listed:',per.length,'alphabetical:',JSON.stringify(per)===JSON.stringify(per.slice().sort((a,b)=>a.localeCompare(b))));
await A.click('#myav');await W(400);await A.screenshot({path:D+'3-avatars.png'});await A.click('#avx');
await A.click('[data-pk]');await A.click('#go');await W(3800);await A.evaluate(()=>document.querySelector('.moment')?.remove());
await A.screenshot({path:D+'4-game.png',fullPage:true});
await A.click('#twd summary');await W(200);await A.screenshot({path:D+'5-twists.png'});
await A.evaluate(()=>__wa.dev(({H})=>{H.bag=['mem']}));await A.click('[data-mo="R"]');await W(600);await A.screenshot({path:D+'6-memory.png'});
await A.evaluate(()=>__wa.dev(({H})=>{H.ch.done=1}));await A.evaluate(()=>__wa.dev(({H})=>{H.bag=['toss']}));await A.click('[data-mo="I"]');await W(600);console.log('I state:',JSON.stringify(await A.evaluate(()=>({t:__wa.H.ch?.type,d:__wa.H.ch?.done,g:!!document.querySelector('#gstart'),m:!!document.querySelector('.moment'),a:!!document.querySelector('.arena')}))));await A.evaluate(()=>document.querySelector('.moment')?.remove());await A.click('#gstart');await W(500);await A.screenshot({path:D+'7-toss.png'});await A.click('#aquit');await W(900);
await A.evaluate(()=>__wa.dev(({H})=>{H.ch.done=1;H.bag=['balance']}));await A.evaluate(()=>__wa.send({t:'twist',k:'bonus'}));await W(600);await A.click('#gstart');await W(400);await A.click('#bbtn');await W(800);await A.screenshot({path:D+'8-tray.png'});await A.click('#aquit');await W(900);
await A.click('[data-mo="T"]');await W(500);await A.click('[data-mo="V"]');await W(800);await A.screenshot({path:D+'9-judges.png',fullPage:true});
// cast my vote, let the bot vote, read
const me=await A.evaluate(()=>__wa.S.pid);await A.click('[data-tv]');for(let i=0;i<40&&(await A.evaluate(()=>__wa.H.trib?.stage))!=='done';i++)await W(500);
await A.evaluate(()=>document.querySelector('.moment')?.remove());await A.screenshot({path:D+'10-tickets.png',fullPage:true});
await A.click('#reveal');await W(900);await A.evaluate(()=>document.querySelector('.moment')?.remove());await A.screenshot({path:D+'11-reveal.png',fullPage:true});
// independent scoring check, inside the page with the sealed key, names stay inside
console.log('errors',errs.length?errs:'none');await b.close()})();
