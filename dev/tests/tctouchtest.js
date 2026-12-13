// Chef Night on a Pixel 7: Ticket rush and Pots on the stove with real touch events and a little finger drift (the Android tap bug).
const {chromium,devices}=require('playwright');const FONTS=require('./fontcss.js');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({...devices['Pixel 7']});
await ctx.route(/gstatic\.com/,r=>r.fulfill({body:'',contentType:'text/javascript'}));await ctx.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:FONTS,contentType:'text/css'}));
const errs=[];const W=ms=>new Promise(r=>setTimeout(r,ms));const A=await ctx.newPage();A.on('pageerror',e=>errs.push(e.message));await A.goto('http://localhost:8771/index.html#t'+Math.floor(Math.random()*1e6));
await A.fill('#nm','Heather');await A.tap('#start');await W(700);await A.tap('#go');await W(1500);await A.evaluate(()=>document.querySelector('.moment')?.remove());
const touch=async sel=>{const el=await A.$(sel);if(!el)return false;const bb=await el.boundingBox();const x=bb.x+bb.width/2,y=bb.y+bb.height/2;const cdp=await ctx.newCDPSession(A);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+6,y:y+5}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();return true};
const start=async t=>{await A.evaluate(t=>__wa.dev(({H})=>{H.bag=[t];H.done={};H.ch=null}),t);await W(400);await A.tap('[data-mo="R"]');await W(700);await A.tap('#gstart');await W(400)};
await start('rush');for(let i=0;i<12;i++){await W(200);const want=await A.evaluate(()=>document.querySelector('.ticket b')?.textContent);if(!want)break;await touch(`.dishes [aria-label="${want}"]`)}
await W(2200);const r1=await A.evaluate(()=>__wa.H.ch.raw[__wa.S.pid]);
await start('pots');await touch('#pgo');for(let i=0;i<200&&await A.$('.arena #pmsg');i++){await touch('.pot.boil');await W(100)}
await W(2200);const r2=await A.evaluate(()=>__wa.H.ch.raw[__wa.S.pid]);
console.log('touch ticket rush raw:',r1,'(under 12 x 3s means taps registered) | touch pots raw:',r2,'| errors',errs.length?errs:'none');await b.close()})();
