/* fame-a07 service worker — staging, ordre Steve 2026-12-12. Aucun cache API/auth. */
const CACHE='fame-a07-omega-ai-v5';
const SHELL=[
 './','./manifest.webmanifest','./service-worker.js','./assets/omega.css',
 './assets/a07-connect.js','./assets/fame-creator-direct.js','./assets/fame-core.js',
 './assets/fame-webauthn.js','./assets/fame-cache.js','./assets/fame-pin.js',
 './assets/fame-trusted-device.js','./assets/js/fame-privacy-lockdown.js',
 './assets/omega-access-gate.js','./assets/login-box-v5.js','./assets/omega-code.js',
 './assets/omega-creator.js','./assets/omega-command.js','./assets/omega-chat-simple.js',
 './assets/omega-assistant-menu.js','./assets/js/omega-agent.js','./assets/js/omega-autonomy-loop.js',
 './assets/js/fame-ultra-nano-store.js','./assets/js/fame-visitors.js','./assets/js/omega-visitors.js',
 './assets/js/omega-media.js','./assets/js/omega-compression.js','./assets/js/fame-hot-cold.js',
 './assets/js/omega-memory.js','./assets/js/omega-memory-endpoint.js',
 './assets/js/omega-memory-sync.js','./assets/js/omega-task-queue.js',
 './assets/js/omega-drive.js','./assets/js/fame-zip.js',
 './assets/js/fame-autogestion/routeur-v2.js','./assets/js/fame-autogestion/file-taches.js',
 './assets/js/fame-autogestion/omega-conducteur.js','./assets/js/fame-autogestion/assistants-gratuits.js',
 './assets/js/fame-autogestion/omega-ultra-nano.js','./assets/js/omega-auto-analyse.js',
 './assets/js/omega-self-improve.js','./assets/js/omega-autogestion-v3.js',
 './assets/js/omega-upload-pipeline.js','./assets/js/omega-messenger.js','./assets/js/omega-github.js',
 './assets/js/fame-version.js','./assets/js/fame-portails-applications.js',
 './assets/ecosystem-pulse.js','./assets/omega-infra.js','./assets/bunker-protocol.js',
 './assets/fame-session-stable.js',
 './assets/icon-192.png','./assets/icon-512.png'
];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(SHELL.map(u=>c.add(u)))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('fame-a07-omega-ai-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const r=e.request; if(r.method!=='GET')return;
 const u=new URL(r.url);
 if(u.origin!==location.origin||u.pathname.includes('/api/'))return; // fame-server/auth: reseau seulement
 if(r.mode==='navigate'){e.respondWith(fetch(r).then(res=>{const c=res.clone();caches.open(CACHE).then(x=>x.put('./',c));return res}).catch(()=>caches.match('./')));return}
 e.respondWith(caches.match(r).then(hit=>{const net=fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c))}return res}).catch(()=>hit);return hit||net}));
});
self.addEventListener('sync',e=>{if(e.tag==='fame-a07-sync')e.waitUntil(fetch('https://fame-server.thastevefame.workers.dev/api/health').catch(()=>null))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{for(const c of cs){if('focus'in c)return c.focus()}return clients.openWindow('./')}))});
