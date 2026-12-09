const { chromium } = require('/opt/node-tools/node_modules/playwright');
const path=require('path');
(async()=>{
 const srv=require('child_process').spawn('npx',['http-server','/home/claude/tdist','-p','8765','-s','-c-1']);
 await new Promise(r=>setTimeout(r,1500));
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const pages=[];let DB='{}',ACC='{}';
 const newCtx=async()=>{const ctx=await b.newContext({viewport:{width:412,height:860},isMobile:true,hasTouch:true});
  await ctx.exposeBinding('__post',async(src,m)=>{for(const p of pages)if(p!==src.page)p.evaluate(x=>window.__recv&&window.__recv(x),m).catch(()=>{})});
  await ctx.exposeBinding('__dbset',async(src,d)=>{DB=d;for(const p of pages)p.evaluate(x=>window.__db&&window.__db(x),d).catch(()=>{})});
  await ctx.exposeBinding('__accset',async(src,d)=>{ACC=d;for(const p of pages)if(p!==src.page)p.evaluate(x=>window.__accload&&window.__accload(x),d).catch(()=>{})});
  await ctx.addInitScript(d=>{window.__initdb=d},'{}');return ctx};
 const errs=[];const mk=async()=>{const ctx=await newCtx();const p=await ctx.newPage();pages.push(p);p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});await p.goto('http://localhost:8765/');await p.evaluate(d=>window.__db(d),DB);await p.evaluate(d=>window.__accload(d),ACC);await p.waitForTimeout(800);if(await p.isVisible('#outB'))await p.click('#outB');return p};
 const A=await mk();
 await A.click('[data-tab=new]');await A.fill('#aUser','alice');await A.fill('#aPass','pass1');await A.fill('#aPass2','pass1');await A.click('#goBtn');
 await A.waitForSelector('#mkDone:visible',{timeout:8000});await A.click('#mkDone');await A.waitForSelector('#hostB:visible');
 await A.check('#pubChk');await A.click('#hostB');await A.waitForTimeout(3000);
 const toastA=await A.evaluate(()=>document.body.innerText.match(/server code is ([A-Z0-9]{4})/)?.[1]||null);
 console.log('A code toast:',toastA);
 await A.screenshot({path:path.join(__dirname,'A.png')});
 const B=await mk();
 await B.click('[data-tab=new]');await B.fill('#aUser','bob');await B.fill('#aPass','pass2');await B.fill('#aPass2','pass2');await B.click('#goBtn');
 await B.waitForSelector('#mkDone:visible');await B.click('#mkDone');await B.waitForSelector('#hostB:visible');await B.waitForTimeout(3500);
 const list=await B.textContent('#openList');console.log('B open list:',list.trim().slice(0,120));
 const code=toastA||(list.match(/Server ([A-Z0-9]{4})/)||[])[1];
 await B.fill('#codeIn',code);await B.click('#joinB');await B.waitForTimeout(3500);
 // A walks a bit so B sees movement
 for(const P of[A,B])if(await P.isVisible('[data-close]'))await P.click('[data-close]');
 await A.waitForTimeout(500);await A.mouse.click(300,430);await A.waitForTimeout(2500);
 console.log('A hud:',await A.textContent('#hSrv'),'| B hud:',await B.textContent('#hSrv'));
 await B.screenshot({path:path.join(__dirname,'B.png')});await A.screenshot({path:path.join(__dirname,'A2.png')});
 // login test in a fresh context-ish page: wrong then right password
 await A.evaluate(()=>localStorage.removeItem('sprout-hollow-acct'));
 const C=await mk();await C.evaluate(d=>window.__db(d),DB);
 await C.fill('#aUser','alice');await C.fill('#aPass','nope');await C.click('#goBtn');await C.waitForTimeout(1500);
 console.log('wrong pw:',await C.textContent('#aErr'));
 await C.fill('#aPass','pass1');await C.click('#goBtn');await C.waitForTimeout(2000);
 console.log('login ok, server screen visible:',await C.isVisible('#hostB'));
 
 console.log('sw:',await C.evaluate(async()=>{await new Promise(r=>setTimeout(r,1000));return !!(await navigator.serviceWorker.getRegistration())}));
 console.log('errors:',errs.filter(e=>!/fonts|ERR_|Failed to load/.test(e)));
 await b.close();srv.kill();process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
