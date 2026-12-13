const {chromium}=require('playwright');const FONTS=require('./fontcss.js');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.route(/gstatic\.com/,r=>r.fulfill({body:'',contentType:'text/javascript'}));await ctx.route('**/fonts.googleapis.com/**',r=>r.fulfill({body:FONTS,contentType:'text/css'}));
const errs=[];const W=ms=>new Promise(r=>setTimeout(r,ms));const mk=async h=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(h+e.message));p.on('console',m=>{if(m.type()==='warning')errs.push('warn '+m.text())});await p.goto('http://localhost:8771/index.html#'+h);return p};
async function scenario(label,names,withBot,imm,r1,r2){
 const P=[];P[0]=await mk('t'+Math.floor(Math.random()*1e6));await P[0].fill('#nm',names[0]);await P[0].click('#start');await W(700);const code=await P[0].evaluate(()=>__wa.S.code);
 for(let i=1;i<names.length;i++){P[i]=await mk('t'+Math.floor(Math.random()*1e6));await P[i].fill('#nm',names[i]);await P[i].fill('#cd',code);await P[i].click('#join');await W(700)}
 if(withBot){await P[0].click('#opts summary');await P[0].click('#botp');await W(300)}await P[0].click('#tv').catch(()=>{});await W(300);
 await P[0].click('#go');await W(700);
 const id=n=>P[0].evaluate(n=>__wa.H.pl.find(p=>p.n===n).id,n);
 const ids={};for(const n of names.concat(withBot?['Claude']:[]))ids[n]=await id(n);
 // set immunity and open our tribal with chosen round-1 votes
 await P[0].evaluate(({imm,ids,r1})=>__wa.dev(({H,readVotes})=>{H.done.T=1;H.done.V=1;H.imm=imm?ids[imm]:null;H.trib={v:{},stage:"vote",reads:[],res:null};for(const [a,b] of Object.entries(r1))H.trib.v[ids[a]]=ids[b];readVotes()}),{imm,ids,r1});
 await W(500);let t=await P[0].evaluate(()=>__wa.H.trib);const st1=t.stage+" next="+(t.res?.next||"-");
 // wait for reading to finish -> revote
 for(let i=0;i<30&&(await P[0].evaluate(()=>__wa.H.trib.stage))==="read";i++)await W(1000);
 t=await P[0].evaluate(()=>__wa.H.trib);const st2=t.stage;
 // cast revotes through the real buttons
 if(t.stage==="revote"){for(const [a,bn] of Object.entries(r2)){const i=names.indexOf(a);if(i<0)continue;await P[i].click(`[data-tv="${ids[bn]}"]`);await W(400)}}
 for(let i=0;i<30&&(await P[0].evaluate(()=>__wa.H.trib.stage))!=="done";i++)await W(1000);
 t=await P[0].evaluate(()=>__wa.H.trib);const out=Object.keys(ids).find(n=>ids[n]===t.res.out);
 const verdict=await P[1].evaluate(()=>document.querySelector('.verdict')?.textContent);
 console.log(label,'|',st1,'->',st2,'| out:',out,'| how:',t.res.how,'|',verdict);
 for(const p of P)await p.close()}
await scenario('A revote decides',['Jacob','Heather','Jr'],true,null,{Jacob:'Claude',Heather:'Claude',Jr:'Jacob',Claude:'Jacob'},{Heather:'Claude',Jr:'Claude'});
await scenario('B deadlock->coin',['Jacob','Heather','Jr'],true,'Heather',{Jacob:'Claude',Heather:'Claude',Jr:'Jacob',Claude:'Jacob'},{Heather:'Claude',Jr:'Jacob'});
await scenario('C 3-way deadlock->coin',['Jacob','Heather','Jr'],false,null,{Jacob:'Heather',Heather:'Jr',Jr:'Jacob'},{});
await scenario('D no tie',['Jacob','Heather','Jr'],false,null,{Jacob:'Heather',Heather:'Jr',Jr:'Heather'},{});
console.log('errors',errs);await b.close()})();
