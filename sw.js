self.addEventListener('install', (e) => {
  console.log('Wallet PWA Instalado');
});

self.addEventListener('fetch', (e) => {
  e.respondWith(fetch(e.request));
});