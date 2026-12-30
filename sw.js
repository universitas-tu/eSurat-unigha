self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(w => w.length ? w[0].focus() : self.clients.openWindow('/')));
});

// Tempelkan di bagian paling bawah file sw.js
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (w) {
    return w.length ? w[0].focus() : clients.openWindow('/');
  }));
});
