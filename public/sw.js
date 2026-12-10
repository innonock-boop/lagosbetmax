const CACHE_NAME="lb-v16";
const CORE_ASSETS=["/","/styles.css","/app.js","/manifest.webmanifest","/icon.svg"];
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{const cache=await caches.open(CACHE_NAME);await cache.addAll(CORE_ASSETS);await self.skipWaiting()})());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(key=>key!==CACHE_NAME).map(key=>caches.delete(key)));await self.clients.claim()})());
});
self.addEventListener("fetch",event=>{
 const request=event.request;
 if(request.method!=="GET")return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin||url.pathname.startsWith("/api/"))return;
 const freshFirst=request.mode==="navigate"||["/app.js","/styles.css","/manifest.webmanifest"].includes(url.pathname);
 if(freshFirst){
  event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);try{const response=await fetch(request,{cache:"no-store"});if(response.ok)await cache.put(request,response.clone());return response}catch(error){return (await cache.match(request))||(await cache.match("/"))||Response.error()}})());
 }else{
  event.respondWith((async()=>{const cached=await caches.match(request);if(cached)return cached;const response=await fetch(request);if(response.ok){const cache=await caches.open(CACHE_NAME);await cache.put(request,response.clone())}return response})());
 }
});
