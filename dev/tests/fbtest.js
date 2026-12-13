const {chromium}=require('playwright');const FONTS=require('./fontcss.js');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route('**/gstatic.com/**',r=>r.fulfill({body:'',contentType:'text/javascript'}));await ctx.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:FONTS,contentType:'text/css'}));
const errs=[];const U='http://localhost:8771/index.html';const W=ms=>new Promise(r=>setTimeout(r,ms));
const mk=async h=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(h+': '+e.message));p.on('console',m=>{if(m.type()==='warning'||m.type()==='error')errs.push(h+' console: '+m.text())});await p.goto(U+'#'+h);return p};
const P=[];P[0]=await mk('t1');await P[0].fill('#nm','Jacob');await P[0].click('#start');await W(800);
const code=await P[0].evaluate(()=>__wa.S.code);console.log('code',code);
for(const [i,n] of [[1,'Wife'],[2,'Son'],[3,'Oops']]){P[i]=await mk('t'+(i+1));await P[i].fill('#nm',n);await P[i].fill('#cd',code);await P[i].click('#join')}
await W(1200);console.log('players:',await P[0].evaluate(()=>__wa.H.pl.map(p=>p.n)));
console.log('wife sees owner-only toggles:',await P[1].evaluate(()=>!!document.querySelector('#botp,#tv,#hoston,[data-rm]')));await P[0].click('summary');await P[0].click('[data-rm]:has-text("Oops")');await W(500);
console.log('after remove:',await P[0].evaluate(()=>__wa.H.pl.map(p=>p.n)),'| removed sees:',(await P[3].evaluate(()=>document.querySelector('#app').innerText)).includes('removed'));
await P[0].click('#botp');await W(400);await P[0].click('#tv');await W(400);await P[0].click('[data-e="5"]');await W(400);
const picks=[['Jelly','Devin','Carter','Kristin'],['Mike','Sharonda','Maggie','Ori'],['Eric','Thien An','Kilby','Lewis']];
for(let i=0;i<3;i++)for(const n of picks[i]){const el=await P[i].$(`[data-pk="${n}"]`);if(el){await el.click();await W(100)}}
await W(600);console.log('lobby:',JSON.stringify(await P[0].evaluate(()=>({ep:__wa.H.ep,tv:__wa.H.tv,pl:__wa.H.pl.map(p=>p.n+':'+p.pk.length)}))));
await P[0].click('#go');await W(800);console.log('phase',await P[2].evaluate(()=>__wa.H.ph));
for(let i=0;i<3;i++){await P[i].click(`[data-pr="${['Kristin','Mike','Ori'][i]}"]`);await W(200)}
// reward: puzzle
await P[0].click('[data-mo="R"]');await W(600);
await P[0].evaluate(()=>__wa.mutate(()=>{}));
await P[0].evaluate(()=>{const s=localStorage;const k=Object.keys(s).find(x=>x.startsWith('wadb.'));const g=JSON.parse(s.getItem(k));g.ch.type='puz';g.ch.ans='Jelly';g.ch.scr='LYJLE';g.ch.botAt=Date.now()+2000;s.setItem(k,JSON.stringify(g));new BroadcastChannel('wadb').postMessage(k.slice(5))});await W(800);
for(let i=0;i<3;i++){await P[i].fill('#puz','Jelly');await P[i].click('#puzgo');await W(250)}
await W(3500);console.log('reward:',JSON.stringify(await P[0].evaluate(()=>{const c=__wa.H.ch;return{done:c.done,win:__wa.H.pl.find(p=>p.id===c.win)?.n,bot:c.raw.bot}})));
// immunity: tap
await P[0].click('[data-mo="I"]');await W(600);
await P[0].evaluate(()=>{const s=localStorage;const k=Object.keys(s).find(x=>x.startsWith('wadb.'));const g=JSON.parse(s.getItem(k));g.ch.type='tap';g.ch.d=700;g.ch.botAt=Date.now()+1500;s.setItem(k,JSON.stringify(g));new BroadcastChannel('wadb').postMessage(k.slice(5))});await W(500);
for(let i=0;i<3;i++){await W(800);await P[i].click('#tapz')}
await W(3000);console.log('immunity:',JSON.stringify(await P[0].evaluate(()=>{const c=__wa.H.ch;return{done:c.done,win:__wa.H.pl.find(p=>p.id===c.win)?.n,raw:c.raw}})));
await P[0].click('[data-mo="T"]');await W(500);await P[0].click('[data-mo="V"]');await W(800);
for(let i=0;i<3;i++){const bs=await P[i].$$('[data-tv]');if(bs.length){await bs[0].click();await W(400)}}
await W(9500);for(let k=0;k<3;k++){const st=await P[0].evaluate(()=>__wa.H.trib.stage);if(st==='revote'){for(let i=0;i<3;i++){const bs=await P[i].$$('[data-tv]');if(bs.length){await bs[0].click();await W(400)}}await W(9000)}else if(st!=='done')await W(4000)}console.log('trib:',JSON.stringify(await P[0].evaluate(()=>({st:__wa.H.trib.stage,out:__wa.H.pl.find(p=>p.id===__wa.H.trib.res?.out)?.n}))));
await P[0].click('#reveal');await W(800);
console.log('reveal:',JSON.stringify(await P[0].evaluate(()=>({ph:__wa.H.ph,sea:Object.values(__wa.H.sea).map(x=>x.n+':'+x.t)}))));
await P[0].click('#nextep');await W(600);console.log('next:',await P[0].evaluate(()=>[__wa.H.ph,__wa.H.ep]));
// everyone closes; wife comes back later
for(const p of P)await p.close();
const R=await mk('t2');await W(800);const txt=await R.evaluate(()=>document.querySelector('#app').innerText.slice(0,120));console.log('wife reopen:',JSON.stringify(txt));
await R.click('#lv');await W(800);console.log('landing back button:',await R.isVisible('#back'));await R.click('#back');await W(800);
console.log('back in:',JSON.stringify(await R.evaluate(()=>({ep:__wa.H.ep,me:__wa.H.pl.find(p=>p.id===__wa.S.pid)?.n,score:__wa.H.sea[__wa.S.pid]?.t}))));
await R.screenshot({path:'fb_lobby.png'});
console.log('errors:',errs);await b.close()})();
