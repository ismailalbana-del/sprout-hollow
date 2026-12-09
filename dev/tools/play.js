const { chromium } = require('/opt/node-tools/node_modules/playwright');
const path=require('path');
(async()=>{
 const root=path.join(__dirname,'..');
 const srv=require('child_process').spawn('npx',['http-server',root,'-p','8772','-c-1'],{stdio:'ignore'});
 await new Promise(r=>setTimeout(r,1500));
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const ctx=await b.newContext({viewport:{width:412,height:860},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push('PE '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))errs.push(m.text().slice(0,300))});
 const toasts=async()=>p.evaluate(()=>[...document.querySelectorAll('.toast')].map(t=>t.textContent));
 const start=async()=>{await p.goto('http://localhost:8772/index.html#dbg');await p.waitForTimeout(2500);await p.click(await p.isVisible('#guestB2')?'#guestB2':'#guestB');await p.waitForTimeout(1000);if(await p.isVisible('#mkDone')){await p.click('#mkDone');await p.waitForTimeout(500)}await p.click('#soloB');await p.waitForTimeout(1500);if(await p.isVisible('[data-close]'))await p.click('[data-close]');await p.waitForTimeout(500)};
 await start();
 // give seeds, plant by tapping a tile found through projection
 const tile=await p.evaluate(()=>{const g=window.__sg;g.S.seeds.carrot=3;g.S.sel='seed:carrot';g.ch();return 1});
 // find screen pos of tile 1 using a tap sweep: tap centre-ish of plot above player
 await p.touchscreen.tap(206,400);await p.waitForTimeout(3000);
 console.log('after tap plot:',await p.evaluate(()=>JSON.stringify(window.__sg.S.plot.filter(Boolean))),await toasts());
 await p.evaluate(()=>{const g=window.__sg;g.S.plot.forEach(t=>{if(t)t.p=1});});await p.waitForTimeout(400);
 await p.touchscreen.tap(206,400);await p.waitForTimeout(2000);
 console.log('after harvest:',await p.evaluate(()=>JSON.stringify([window.__sg.S.crops,window.__sg.S.book,window.__sg.S.xp])),await toasts());
 // fishing
 await p.evaluate(()=>{window.__sg.me.x=900;window.__sg.me.y=1120;window.__sg.cam(3.14,0.5,1);});await p.waitForTimeout(1200);
 await p.screenshot({path:path.join(root,'shots','play-pond.png')});
 await p.touchscreen.tap(206,330);await p.waitForTimeout(1500);console.log('cast:',await toasts());
 let got=false;for(let i=0;i<40&&!got;i++){await p.waitForTimeout(300);const tt=await toasts();if(tt.some(t=>/got away/.test(t))){console.log('missed');break}
  const st=await p.evaluate(()=>window.__sg.st().fish);if(st&&st.st==='bite'){await p.screenshot({path:path.join(root,'shots','play-bite.png')});await p.touchscreen.tap(206,330);got=true;await p.waitForTimeout(600)} }
 await p.screenshot({path:path.join(root,'shots','play-fish.png')});
 console.log('fish toasts:',await toasts());
 // drag rotates camera, pinch not tested
 await p.mouse.move(100,500);await p.mouse.down();await p.mouse.move(250,520,{steps:5});await p.mouse.up();await p.waitForTimeout(600);
 await p.screenshot({path:path.join(root,'shots','play-rot.png')});
 // classic 2D
 await p.evaluate(()=>localStorage.setItem('sprout-gfx','2d'));await p.goto('about:blank');await start();
 await p.evaluate(()=>{window.__sg.me.x=900;window.__sg.me.y=1150;window.__sg.fish()});await p.waitForTimeout(2500);
 await p.screenshot({path:path.join(root,'shots','play-2d.png')});
 let ok=false;for(let i=0;i<45;i++){await p.waitForTimeout(250);const st=await p.evaluate(()=>window.__sg.st().fish);if(st&&st.st==='bite'){await p.touchscreen.tap(206,720);ok=true;break}}
 await p.waitForTimeout(500);console.log('reel:',ok,await toasts(),await p.evaluate(()=>JSON.stringify([window.__sg.S.fishN,window.__sg.S.coins,window.__sg.S.xp])));
 console.log('errors:',errs.slice(0,6));
 await b.close();srv.kill();process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
