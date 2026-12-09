// In-browser fake of the bits of supabase-js the shim uses. Pages in one browser context share it.
var supabase={createClient(){
 const bc={postMessage:m=>window.__post(JSON.stringify(m))};window.__recv=m=>bc.onmessage({data:JSON.parse(m)});const chans=new Set();
 let DB={};const all=()=>DB;window.__db=d=>{DB=JSON.parse(d)};
 function q(){const f={};let one=false;const p={select(){return p},eq(k,v){f[k]=v;return p},order(){return p},limit(){return p},
  maybeSingle(){one=true;return p},
  then(res,rej){const d=all();const rows=Object.values(d).filter(r=>Object.keys(f).every(k=>r[k]===f[k]));
   return Promise.resolve(one?{data:rows[0]||null,error:null}:{data:rows,error:null}).then(res,rej)},
  upsert(row){const d=all();d[row.col+'/'+row.id]=Object.assign({},row,{updated_at:new Date().toISOString()});window.__dbset(JSON.stringify(d));return Promise.resolve({error:null})}};return p}
 bc.onmessage=e=>{for(const c of chans)c._msg(e.data)};
 return{from(){return q()},removeChannel(c){chans.delete(c);c._leave();return Promise.resolve()},
  channel(name,cfg){const key=cfg.config.presence.key;const hs={sync:[],bc:{}};let st={};let mine=null;
   const c={_msg(m){if(m.ch!==name||m.key===key)return;
     if(m.t==='hello'){if(mine)bc.postMessage({ch:name,key,t:'track',p:mine})}
     if(m.t==='track'){st[m.key]=[Object.assign({presence_ref:'r'},m.p)];hs.sync.forEach(f=>f())}
     if(m.t==='leave'){delete st[m.key];hs.sync.forEach(f=>f())}
     if(m.t==='bc'){(hs.bc[m.ev]||[]).forEach(f=>f({payload:m.payload}))}},
    _leave(){bc.postMessage({ch:name,key,t:'leave'})},
    on(type,o,f){if(type==='presence')hs.sync.push(f);else (hs.bc[o.event]=hs.bc[o.event]||[]).push(f);return c},
    subscribe(cb){chans.add(c);setTimeout(()=>{bc.postMessage({ch:name,key,t:'hello'});cb('SUBSCRIBED')},50);return c},
    track(p){mine=p;st[key]=[Object.assign({presence_ref:'r'},p)];bc.postMessage({ch:name,key,t:'track',p});setTimeout(()=>hs.sync.forEach(f=>f()),0);return Promise.resolve('ok')},
    untrack(){mine=null;delete st[key];bc.postMessage({ch:name,key,t:'leave'});return Promise.resolve()},
    send(m){bc.postMessage({ch:name,key,t:'bc',ev:m.event,payload:m.payload});return Promise.resolve('ok')},
    presenceState(){return st}};
   return c}}}};
