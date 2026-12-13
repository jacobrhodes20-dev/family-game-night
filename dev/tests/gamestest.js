const {chromium}=require('playwright');const FONTS=require('./fontcss.js');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:false});
await ctx.route(/gstatic\.com/,r=>r.fulfill({body:'',contentType:'text/javascript'}));await ctx.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:FONTS,contentType:'text/css'}));
const errs=[];const W=ms=>new Promise(r=>setTimeout(r,ms));const D='/tmp/claude-0/s/520893224807/scratchpad/g_';
const A=await ctx.newPage();A.on('pageerror',e=>errs.push(e.message));await A.goto('http://localhost:8771/index.html#t1');
await A.fill('#nm','Jacob');await A.click('#start');await W(700);await A.click('#opts summary');await A.click('#botp');await W(300);await A.click('#go');await W(3600);
await A.evaluate(()=>document.querySelector('.moment')?.remove());
const run=async(type,play)=>{await A.evaluate(t=>__wa.dev(({H})=>{H.bag=[t];H.done={};H.ch=null}),type);await W(400);
  await A.click('[data-mo="R"]');await W(700);await A.click('#gstart');await W(400);await A.screenshot({path:D+type+'.png'});
  await play();await W(2500);
  const r=await A.evaluate(()=>{const c=__wa.H.ch;return{type:c.type,me:c.raw[__wa.S.pid],res:c.res[__wa.S.pid],done:!!c.done,bot:c.raw.bot,win:__wa.H.pl.find(p=>p.id===c.win)?.n,log:__wa.H.log[0]}});console.log(JSON.stringify(r))};
// slide: give up path
await run('slide',async()=>{await A.click('#aquit')});
await run('hunt',async()=>{for(let n=1;n<=16;n++){await A.click(`[data-n="${n}"]`)}});
await run('clock',async()=>{await A.click('#cbtn');await W(7000);await A.click('#cbtn')});
await run('fire',async()=>{for(let i=0;i<40;i++)await A.dispatchEvent('#fbtn','pointerdown')});
await run('balance',async()=>{await A.click('#bbtn');await W(1500);const bx=await A.$('#bal');const bb=await bx.boundingBox();await A.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);await A.mouse.down();for(let i=0;i<40;i++){await A.mouse.move(bb.x+bb.width/2+(i%2?3:-3),bb.y+bb.height/2);await W(450)}await A.mouse.up()});
await run('toss',async()=>{for(let i=0;i<3;i++){await A.click('#tbtn');await W(900)}});
console.log('errors',errs);await b.close()})();
