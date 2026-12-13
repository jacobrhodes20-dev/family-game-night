// Chef Night: play each new mini-game for real (taps), check a score comes back. Prints scores only.
const {chromium}=require('playwright');const FONTS=require('./fontcss.js');const D=process.env.SHOTS||'/tmp/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2});
await ctx.route(/gstatic\.com/,r=>r.fulfill({body:'',contentType:'text/javascript'}));await ctx.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:FONTS,contentType:'text/css'}));
const errs=[];const W=ms=>new Promise(r=>setTimeout(r,ms));
const A=await ctx.newPage();A.on('pageerror',e=>errs.push(e.message));await A.goto('http://localhost:8771/index.html#t'+Math.floor(Math.random()*1e6));
await A.fill('#nm','Jacob');await A.click('#start');await W(700);await A.click('#opts summary');await A.click('#botp');await W(300);await A.click('#go');await W(1200);
await A.evaluate(()=>document.querySelector('.moment')?.remove());
const run=async(type,play)=>{await A.evaluate(t=>__wa.dev(({H})=>{H.bag=[t];H.done={};H.ch=null}),type);await W(400);
  await A.click('[data-mo="R"]');await W(600);await A.click('#gstart');await W(500);await A.screenshot({path:D+'n_'+type+'-1.png'});
  await play();await W(400);await A.screenshot({path:D+'n_'+type+'-2.png'});await W(2200);
  const r=await A.evaluate(()=>{const c=__wa.H.ch;return{type:c.type,me:c.raw[__wa.S.pid],fmt:document.querySelector('.rrow')?null:null}});console.log(type,'raw:',r.me)};
await run('basket',async()=>{const bag=await A.evaluate(()=>[...document.querySelectorAll('.ing')].map(e=>e.textContent));await A.click('#bkgo');await W(300);
  const btns=await A.$$('.pick button');let wrong=0;for(const bt of btns){const t=await bt.textContent();if(bag.includes(t))await bt.dispatchEvent('pointerdown');else if(!wrong){wrong=1;await bt.dispatchEvent('pointerdown')}}});
await run('pots',async()=>{await A.dispatchEvent('#pgo','pointerdown');for(let i=0;i<220;i++){const hot=await A.$$('.pot.boil');for(const p of hot)await p.dispatchEvent('pointerdown');if(!(await A.$('.arena #pmsg')))break;await W(120)}});
await run('rush',async()=>{for(let i=0;i<12;i++){await W(250);const want=await A.evaluate(()=>document.querySelector('.ticket b')?.textContent);if(!want)break;await A.dispatchEvent(`.dishes [aria-label="${want}"]`,'pointerdown')}});
await run('chop',async()=>{await A.dispatchEvent('#chbtn','pointerdown');for(let i=0;i<4;i++){await W(500+i*170);await A.dispatchEvent('#chbtn','pointerdown')}});
console.log('errors',errs.length?errs:'none');await b.close()})();
