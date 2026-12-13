const {chromium,devices}=require('playwright');const FONTS=require('./fontcss.js');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({...devices['Pixel 7']});
await ctx.route(/gstatic\.com/,r=>r.fulfill({body:'',contentType:'text/javascript'}));await ctx.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:FONTS,contentType:'text/css'}));
const errs=[];const W=ms=>new Promise(r=>setTimeout(r,ms));const A=await ctx.newPage();A.on('pageerror',e=>errs.push(e.message));await A.goto('http://localhost:8771/index.html#t1');
await A.fill('#nm','Heather');await A.tap('#start');await W(700);await A.tap('#go');await W(3600);await A.evaluate(()=>document.querySelector('.moment')?.remove());
await A.evaluate(()=>__wa.dev(({H})=>{H.bag=['hunt'];H.done={};H.ch=null}));await W(400);await A.tap('[data-mo="R"]');await W(700);await A.tap('#gstart');await W(400);
// fast taps with a little finger drift: press, move 6px, release
const t0=Date.now();for(let n=1;n<=16;n++){const bb=await (await A.$(`[data-n="${n}"]`)).boundingBox();const x=bb.x+bb.width/2,y=bb.y+bb.height/2;
  const cdp=await ctx.newCDPSession(A);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+6,y:y+5}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach()}
await W(2500);console.log('hunt with drifting touches:',JSON.stringify(await A.evaluate(()=>({res:__wa.H.ch.raw[__wa.S.pid]}))),'errors',errs);await b.close()})();
