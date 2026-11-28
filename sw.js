// غيّر رقم الإصدار عند تعديل أي ملف غير thqafa.csv و images.json و assets/q/*
const VERSION="thqafa12-v1", DATA="thqafa12-data", CSV="thqafa.csv", LIST="images.json";
const FILES=["fonts/AppArabic-400.woff", "fonts/AppLatin-400.woff", "fonts/AppLatin-700.woff", "./", "index.html", "manifest.webmanifest", "assets/thqafa.png", "assets/thqcover.jpg", "assets/pass.png", "assets/fail.png", "assets/passlogo.png", "assets/timeless.png", "assets/click.mp3", "assets/pass.mp3", "assets/fail.mp3", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png"];
const text=b=>new TextDecoder().decode(b);
// ملفات البيانات: من الخادم أولاً، ومن النسخة المحفوظة عند انقطاع الاتصال أو بطئه
const KINDS=new Map([
 [CSV,{type:"text/csv; charset=utf-8",ok:b=>/Ch[^;,]*[;,]\s*Lrn/.test(text(b.slice(0,200)))}],
 [LIST,{type:"application/json; charset=utf-8",ok:b=>{try{return Array.isArray(JSON.parse(text(b)))}catch(e){return false}}}]]);
const fresh=url=>fetch(url,{cache:"reload"}).then(r=>{if(!r.ok)throw new Error(url);return r});
const okName=f=>typeof f=="string"&&/^[\w.\-]+$/.test(f);
self.addEventListener("install",e=>e.waitUntil((async()=>{
 const shell=await caches.open(VERSION);
 await Promise.all(FILES.map(async f=>shell.put(f,await fresh(f))));
 const data=await caches.open(DATA);
 await data.put(CSV,await fresh(CSV));
 // صور الأسئلة: محاولة اختيارية، فشلها لا يمنع التثبيت
 try{const res=await fresh(LIST),list=await res.clone().json();await data.put(LIST,res);
  await Promise.all(list.filter(okName).map(async f=>{try{await data.put("assets/q/"+f,await fresh("assets/q/"+encodeURIComponent(f)))}catch(e){}}))}catch(e){}
 await self.skipWaiting()})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith("thqafa12-")&&k!==VERSION&&k!==DATA)await caches.delete(k);
 await self.clients.claim()})()));
async function data(request,name){const cache=await caches.open(DATA),kind=KINDS.get(name);
 try{const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),4000);
  const res=await fetch(request.url,{cache:"no-store",signal:ctl.signal}),body=await res.arrayBuffer();clearTimeout(timer);
  if(!res.ok||!kind.ok(body))throw new Error("bad data");
  const make=()=>new Response(body,{headers:{"Content-Type":kind.type}});
  await cache.put(name,make());return make()}
 catch(e){return(await cache.match(name))||Response.error()}}
// صور الأسئلة: من النسخة المحفوظة أولاً، وإن لم توجد تُجلب وتُحفظ للمرات القادمة
async function pic(request){const cache=await caches.open(DATA);
 const hit=await cache.match(request,{ignoreSearch:true});if(hit)return hit;
 try{const res=await fetch(request);if(res.ok){const u=new URL(request.url);u.search="";await cache.put(u.href,res.clone())}return res}
 catch(e){return Response.error()}}
// باقي الملفات: من النسخة المحفوظة (مع دعم طلبات الصوت المجزأة في Safari)
async function asset(request){const cache=await caches.open(VERSION);
 const hit=await cache.match(request,{ignoreSearch:true});if(!hit)return fetch(request);
 const m=/bytes=(\d+)-(\d*)/.exec(request.headers.get("range")||"");if(!m)return hit;
 const buf=await hit.arrayBuffer(),start=+m[1],end=m[2]?Math.min(+m[2],buf.byteLength-1):buf.byteLength-1;
 return new Response(buf.slice(start,end+1),{status:206,headers:{"Content-Type":hit.headers.get("Content-Type")||"audio/mpeg","Content-Range":`bytes ${start}-${end}/${buf.byteLength}`,"Content-Length":String(end-start+1)}})}
self.addEventListener("fetch",e=>{const url=new URL(e.request.url);
 if(e.request.method!=="GET")return;
 if(url.origin!==location.origin)return;
 const name=url.pathname.split("/").pop();
 if(KINDS.has(name)){if(!url.searchParams.has("fresh"))e.respondWith(data(e.request,name));return}
 if(url.pathname.includes("/assets/q/")){if(!url.searchParams.has("fresh"))e.respondWith(pic(e.request));return}
 e.respondWith(asset(e.request))});
