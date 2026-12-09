const { chromium } = require('/opt/node-tools/node_modules/playwright');
const path=require('path');
(async()=>{
 const root=path.join(__dirname,'..');
 const srv=require('child_process').spawn('npx',['http-server',root,'-p','8771','-c-1'],{stdio:'ignore'});
 await new Promise(r=>setTimeout(r,1500));
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const mode=process.argv[2]||'phone';
 const ctx=await b.newContext(mode==='phone'?{viewport:{width:412,height:860},isMobile:true,hasTouch:true,deviceScaleFactor:1}:{viewport:{width:1280,height:800}});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push('PE '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,300))});
 await p.goto('http://localhost:8771/index.html#dbg');await p.waitForTimeout(3500);
 await p.screenshot({path:path.join(root,'shots',mode+'-title.png')});
 const btn=await p.isVisible('#guestB2')?'#guestB2':'#guestB';await p.click(btn);await p.waitForTimeout(1500);
 await p.screenshot({path:path.join(root,'shots',mode+'-make.png')});
 await p.click('#mkDone');await p.waitForTimeout(600);await p.click('#soloB');await p.waitForTimeout(2500);
 if(await p.isVisible('[data-close]'))await p.click('[data-close]');
 await p.waitForTimeout(1500);
 await p.screenshot({path:path.join(root,'shots',mode+'-play.png')});
 const f=process.argv[3];if(f){const steps=require(path.resolve(f));for(const[js,wait,name]of steps){if(js.startsWith('click:'))await p.click(js.slice(6));else if(js.startsWith('tap:')){const[a,b]=js.slice(4).split(',').map(Number);await p.mouse.click(a,b)}else await p.evaluate(js);await p.waitForTimeout(wait);if(name)await p.screenshot({path:path.join(root,'shots',mode+'-'+name+'.png')})}}
 console.log('errors:',errs.slice(0,8));
 await b.close();srv.kill();process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
