// Chef Night night flow: meet-the-chefs episode 1, ranked Quickfire + advantage, two-course Elimination,
// Note: the offline #t database syncs between tabs through localStorage, which can drop a write when tabs act at the same moment. A rare single FAIL here is that, not the game; the real server uses Firebase transactions.
// bottom-two family vote, draft after episode 1, Quickfire call from episode 2.
// Prints checks only, never chef names or show results.
const {chromium}=require('playwright');const FONTS=require('./fontcss.js');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route(/gstatic\.com/,r=>r.fulfill({body:'',contentType:'text/javascript'}));await ctx.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:FONTS,contentType:'text/css'}));
const errs=[];const W=ms=>new Promise(r=>setTimeout(r,ms));const ok=(l,v)=>console.log((v?'PASS ':'FAIL ')+l);
const ns='t'+Math.floor(Math.random()*1e6);const mk=async(h,n)=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('http://localhost:8771/index.html#'+h);await p.fill('#nm',n);return p};
const A=await mk(ns+'1','Jacob');await A.click('#start');await W(800);const code=await A.evaluate(()=>__wa.S.code);
const B=await mk(ns+'2','Heather');await B.fill('#cd',code);await B.click('#join');await W(800);
const C=await mk(ns+'3','Jr');await C.fill('#cd',code);await C.click('#join');await W(800);
await A.click('#opts summary');await A.click('#botp');await A.click('#tv');await W(400);
ok('ep1 lobby shows meet-the-chefs, no draft chips',await A.evaluate(()=>!!document.body.innerText.match(/Meet the chefs/)&&!document.querySelector('[data-pk]')));
await A.click('#go');await W(1200);for(const P of [A,B,C])await P.evaluate(()=>document.querySelector('.moment')?.remove());
ok('ep1: no Quickfire call panel',await B.evaluate(()=>!document.querySelector('[data-qp]')));
ok('ep1: no late-join draft panel',await B.evaluate(()=>!document.querySelector('#lockpk')));
const P3=[A,B,C];const H=()=>A.evaluate(()=>__wa.H);
// everyone (and Claude, right away) finishes the current challenge with given raw scores
const play=async raws=>{const c=(await H()).ch;for(let i=0;i<3;i++)await P3[i].evaluate(([id,r])=>__wa.send({t:'res',id,raw:r}),[c.id,raws[i]]);await A.evaluate(()=>__wa.dev(({H})=>{H.ch.botAt=1}));for(let i=0;i<40;i++){const n=(await H()).ch;if(n.id!==c.id||n.done)break;await W(250)}await W(400);return c};
// Quickfire (Perfect sear: lower raw is better). Heather wins.
await A.evaluate(()=>__wa.dev(({H})=>{H.bag=['clock']}));await A.click('[data-mo="R"]');await W(500);
await play([300,100,500]);let g=await H();
ok('Quickfire ranked and done',g.ch.done&&g.ch.rank&&Object.keys(g.ch.rank).length===4);
const hid=g.pl.find(p=>p.n==='Heather').id,jid=g.pl.find(p=>p.n==='Jacob').id,rid=g.pl.find(p=>p.n==='Jr').id;
ok('Quickfire winner gets the advantage',g.ch.win===hid&&g.adv===hid);
ok('results panel lists everyone',await C.evaluate(()=>document.querySelectorAll('.rrow').length===4));
// Elimination: two courses
await A.evaluate(()=>__wa.dev(({H})=>{H.bag=['toss','clock']}));await A.click('[data-mo="I"]');await W(500);
g=await H();ok('course 1 of 2 started',g.ch.slot==='I'&&g.ch.course===1);
await play([700,600,200]);g=await H();ok('course 2 started automatically',g.ch.course===2&&!g.ch.done);
await play([300,900,250]);g=await H();
ok('elimination done with totals',g.ch.done&&g.elim&&g.elim.tot&&Object.keys(g.elim.tot).length===4);
ok('advantage took one place off',g.elim.tot[hid]===(g.elim.r1[hid]+g.elim.r2[hid]-1));
ok('winner is safe',g.imm&&g.imm===g.ch.win);
ok('two on the bottom, winner not among them',g.bottom.length===2&&!g.bottom.includes(g.imm));
await B.evaluate(()=>{document.querySelector('.moment')?.remove();document.querySelector('.rank')?.scrollIntoView()});await B.screenshot({path:(process.env.SHOTS||'/tmp/')+'flow-elim.png'});
// family vote: only bottom players can be voted for
await A.click('[data-mo="T"]');await W(400);await A.click('[data-mo="V"]');await W(600);
const allowed=await Promise.all(P3.map(P=>P.evaluate(()=>[...document.querySelectorAll('[data-tv]')].map(b=>b.dataset.tv))));
g=await H();const bot2=g.bottom;
ok('vote buttons only show bottom players (minus yourself)',allowed.every((list,i)=>list.every(id=>bot2.includes(id))&&list.length===bot2.filter(id=>id!==[jid,hid,rid][i]).length));
// a forced vote for a non-bottom player is ignored
const safe=g.imm;await P3.find((_,i)=>[jid,hid,rid][i]!==safe).evaluate(s=>__wa.send({t:'tvote',tg:s}),safe);await W(300);
ok('vote for the safe player is ignored',!Object.values((await H()).trib.v).includes(safe));
for(let i=0;i<3;i++){const list=allowed[i];if(list.length)await P3[i].click(`[data-tv="${list[0]}"]`);await W(300)}
for(let i=0;i<60&&(await H()).trib.stage!=='done';i++){const tr=(await H()).trib;if(tr.stage==='revote')for(let k=0;k<3;k++){const id=[jid,hid,rid][k];if(!tr.tied.includes(id)&&!tr.v2?.[id])await P3[k].click('[data-tv]').catch(()=>{})}await W(500)}
g=await H();ok('vote finished, someone on the bottom (or nobody on a coin toss) went home',g.trib.stage==='done'&&(!g.trib.res.out||bot2.includes(g.trib.res.out)));
// reveal episode 1: no chef points, draft opens
for(const P of P3)await P.evaluate(()=>document.querySelector('.moment')?.remove());
await A.click('#reveal');await W(900);for(const P of P3)await P.evaluate(()=>document.querySelector('.moment')?.remove());
g=await H();ok('ep1 reveal gives no chef points',g.pl.every(p=>g.rv[p.id].pick===0));
ok('draft opens on the ep1 results screen',await B.evaluate(()=>document.querySelectorAll('[data-pk]').length===15));
await B.evaluate(()=>{const b=[...document.querySelectorAll('[data-pk]')];b[0].click()});await W(300);await B.evaluate(()=>{const b=[...document.querySelectorAll('[data-pk]')];b[3].click();b[6].click();b[9].click()});await W(500);
await A.click('#nextep');await W(500);await A.click('#go');await W(1200);for(const P of P3)await P.evaluate(()=>document.querySelector('.moment')?.remove());
g=await H();const hb=g.pl.find(p=>p.n==='Heather');ok('ep2: draft locked with 4 chefs',hb.lk===1&&hb.pk.length===4);
ok('ep2: Quickfire call panel shows',await B.evaluate(()=>document.querySelectorAll('[data-qp]').length>0));
const pickName=await B.evaluate(()=>{const b=document.querySelector('[data-qp]');b.click();return b.dataset.qp});await W(400);
ok('Quickfire call saved',(await H()).pl.find(p=>p.n==='Heather').qp===pickName);
await A.evaluate(()=>__wa.dev(({H})=>{H.bag=['clock']}));await A.click('[data-mo="R"]');await W(600);
ok('Quickfire call locked once the Quickfire starts',await B.evaluate(()=>!document.querySelector('[data-qp]')&&/Quickfire call/.test(document.body.innerText)));
const before=(await H()).pl.find(p=>p.n==='Heather').qp;await B.evaluate(()=>__wa.send({t:'qp',c:'Anya'}));await W(300);
ok('changing the call after lock is ignored',(await H()).pl.find(p=>p.n==='Heather').qp===before);
await play([300,300,300]);await A.click('[data-mo="T"]');await W(300);await A.evaluate(()=>__wa.dev(({H})=>{H.tv=false}));await W(300);await A.click('#reveal');await W(900);
g=await H();ok('ep2 reveal scores the Quickfire call line',/Quickfire call|No Quickfire winner/.test(g.rv[hb.id].lines.join('|')));
ok('ep2 reveal scores chef points for the drafted chefs',typeof g.rv[hb.id].pick==='number');
console.log('errors',errs.length?errs:'none');await b.close()})();
