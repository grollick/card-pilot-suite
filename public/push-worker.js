/* Messaging only; imported by the generated Workbox worker. Never registered separately. */
const PUSH_API = 'https://yxsnqhuilqdvqrmkjxzf.supabase.co/functions/v1/push-api';
function pushLink(value) {
  try { const u = new URL(value || '/', self.location.origin); return ['https://guzzl.pro','https://www.guzzl.pro',self.location.origin].includes(u.origin) ? self.location.origin + u.pathname + u.search + u.hash : self.location.origin + '/'; }
  catch { return self.location.origin + '/'; }
}
function reportPush(data, event) {
  if (!data?.id || !data?.receipt) return Promise.resolve();
  return fetch(PUSH_API, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({action:'receipt',id:data.id,token:data.receipt,event}) }).catch(() => {});
}
self.addEventListener('push', event => {
  let p = {}; try { p = event.data?.json() || {}; } catch { /* show a safe default */ }
  const data = { link: pushLink(p.link), id:p.id, receipt:p.receipt };
  event.waitUntil((async () => {
    await self.registration.showNotification(String(p.title || 'guzzl.pro').slice(0,80), {
      body:String(p.body || 'You have a new update.').slice(0,160), icon:'/pwa/icon-192.png',badge:'/pwa/icon-192.png',
      image:p.image && new URL(p.image,self.location.origin).origin === 'https://guzzl.pro' ? p.image : undefined,
      tag:p.tag || p.id || 'guzzl-update',data,
    });
    await reportPush(data,'delivered');
    const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    windows.forEach(w=>w.postMessage({type:'GUZZL_NOTIFICATION',title:String(p.title || 'guzzl.pro'),id:p.id}));
  })());
});
async function openPushNotification(data) {
  const link = pushLink(data.link);
  const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const current = windows.find(w=>new URL(w.url).origin === self.location.origin);
  if (current) { await current.navigate(link);
    try { await current.focus(); } catch { /* The page is open; some browsers refuse focus without a native tap. */ } }
  else await self.clients.openWindow(link);
  await reportPush(data,'clicked');
}
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(openPushNotification(event.notification.data || {}));
});

// Earlier versions kept card videos beside the photos. A kept video cannot be played back in parts,
// so anything that is not a picture is cleared out when this worker takes over.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    try {
      const store = await caches.open('public-photos');
      const kept = await store.keys();
      await Promise.all(kept
        .filter(request => !/\.(png|jpe?g|webp|gif|avif|svg)$/i.test(new URL(request.url).pathname))
        .map(request => store.delete(request)));
    } catch (_) { /* nothing kept, nothing to clear */ }
  })());
});
