const version='qingban-pages-0c78fc697b3d', shell=['./','./checklist.html','./manifest.webmanifest','./logo.png','./large.png'];
const base=new URL('./',self.location).href, sizes={"engine.wasm": 11246032, "rec.bin": 10857958, "det.bin": 4745517, "engine.mjs": 24618};
const rootNames=new Set(shell.map(u=>new URL(u,base).href));
const work=new Map();
async function notify(value){
 for(let tab of await self.clients.matchAll({type:'window',includeUncontrolled:true}))tab.postMessage(value)
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version);
 const page=await fetch(new Request(base+'checklist.html',{cache:'reload'}));
 if(!page.ok)throw Error('offline shell');
 await cache.put(base,page.clone());await cache.put(base+'checklist.html',page);
 for(const id of await caches.keys())if(id.startsWith('qingban-pages-')&&id!==version){
  const old=await caches.open(id);
  for(const file of Object.keys(sizes)){
   let res=await old.match(base+file,{ignoreVary:true});
   if(res)try{await cache.put(base+file,res)}catch{}
  }
 }
 await Promise.allSettled(shell.slice(2).map(u=>cache.add(new URL(u,base).href)));
 await self.skipWaiting()
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim();
 for(const id of await caches.keys())if(id.startsWith('qingban-pages-')&&id!==version)await caches.delete(id);
})()));
async function asset(file){
 let cache=await caches.open(version),url=new URL(file,base).href,h=await cache.match(url,{ignoreVary:true});
 if(h)return h;
 if(!work.has(file)){
  const build=(async()=>{
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),100000);
   try{
    let r=await fetch(url,{signal:controller.signal,credentials:'omit'});
    if(!r.ok)throw Error('load');
    let bytes=await r.arrayBuffer();
    if(bytes.byteLength!==sizes[file])throw Error('incomplete');
    let resp=new Response(bytes,{headers:{'Content-Type':file==='engine.mjs'?'text/javascript; charset=utf-8':file==='engine.wasm'?'application/wasm':'application/octet-stream'}});
    try{await cache.put(url,resp.clone())}catch{}
    return resp
   }finally{clearTimeout(timer)}
  })();
  work.set(file,build);build.then(()=>work.delete(file),()=>work.delete(file))
 }
 return (await work.get(file)).clone()
}
let preparing;
async function prepare(){
 const c=await caches.open(version);
 let keys=(await c.keys()).map(r=>r.url);
 if(Object.keys(sizes).every(f=>keys.includes(base+f))){await notify('ready');return}
 let stage=0;
 for(const f of ['engine.mjs','engine.wasm','rec.bin','det.bin']){
  if(f!=='engine.mjs')await notify({stage:++stage});
  try{await asset(f)}catch{}
 }
 keys=(await c.keys()).map(r=>r.url);
 await notify(Object.keys(sizes).every(f=>keys.includes(base+f))?'ready':'partial')
}
self.addEventListener('message',e=>{
 if(e.data!=='prepare')return;
 if(!preparing)preparing=prepare().finally(()=>{preparing=null});
 e.waitUntil(preparing)
});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const u=new URL(e.request.url);u.hash='';
 if(!u.href.startsWith(base))return;
 let key=u.href.slice(base.length);
 if(Object.prototype.hasOwnProperty.call(sizes,key)){
  e.respondWith(asset(key).catch(()=>new Response('Offline',{status:503})));return
 }
 if(e.request.mode==='navigate'&&(u.pathname===new URL(base).pathname||u.pathname===new URL('index.html',base).pathname))key='';
 const url=base+key;
 if(rootNames.has(url))e.respondWith((async()=>{
  const c=await caches.open(version);
  let saved=await c.match(url,{ignoreVary:true});if(saved)return saved;
  let r=await fetch(e.request);if(r.ok)await c.put(url,r.clone());return r
 })())
});
